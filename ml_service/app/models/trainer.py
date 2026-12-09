import json
import numpy as np
import pandas as pd
from datetime import datetime, timezone
from typing import Dict, Any, Tuple, Optional, List
import lightgbm as lgb
import xgboost as xgb
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import Pipeline
from sklearn.model_selection import train_test_split
from sklearn.metrics import (
    roc_auc_score,
    average_precision_score,
    f1_score,
    precision_score,
    recall_score,
    brier_score_loss,
    log_loss,
    confusion_matrix,
    roc_curve,
)
from sklearn.calibration import calibration_curve
import joblib
import os

FEATURE_NAMES = [
    "avg_monthly_income",
    "income_variability",
    "monthly_expense",
    "net_cash_flow",
    "avg_balance",
    "cash_flow_volatility",
    "expense_to_income_ratio",
    "recurring_payment_consistency",
    "utility_regularity_score",
    "payment_burden_ratio",
    "transaction_frequency",
    "data_completeness_score",
]


def to_feature_df(X: Any) -> pd.DataFrame:
    if isinstance(X, pd.DataFrame):
        return X[FEATURE_NAMES].astype(float)
    arr = np.asarray(X, dtype=float)
    if arr.ndim == 1:
        arr = arr.reshape(1, -1)
    return pd.DataFrame(arr, columns=FEATURE_NAMES)


class ModelTrainer:
    def __init__(self, artifacts_dir: str = "artifacts"):
        self.artifacts_dir = artifacts_dir
        os.makedirs(artifacts_dir, exist_ok=True)
        self.models: Dict[str, Any] = {}
        self.background_X: Dict[str, np.ndarray] = {}
        self.latest_metrics: Dict[str, Dict[str, Any]] = {}
        self.conformal_q90: Dict[str, float] = {}
        self.active_champion: str = "LightGBM"
        self.active_version_id: str = "LightGBM-Research-v2.0"
        self.active_version_tag: str = "LightGBM-Research-v2.0"
        self.champion_manifest_path = os.path.join(self.artifacts_dir, "champion_manifest.json")
        self.conformal_path = os.path.join(self.artifacts_dir, "conformal_calibration.json")

    def _has_matching_feature_names(self, model: Any) -> bool:
        names = getattr(model, "feature_names_in_", None)
        if names is not None and list(names) == FEATURE_NAMES:
            return True
        booster = getattr(model, "booster_", None)
        if booster is not None:
            try:
                return list(booster.feature_name()) == FEATURE_NAMES
            except Exception:
                return False
        return False

    def _try_load_artifact(self, path: str, X_probe: np.ndarray) -> Optional[Any]:
        if not path or not os.path.exists(path):
            return None
        try:
            loaded = joblib.load(path)
            if not hasattr(loaded, "predict_proba"):
                return None
            if not self._has_matching_feature_names(loaded):
                return None
            _ = loaded.predict_proba(to_feature_df(X_probe[:3]))
            return loaded
        except Exception:
            return None

    def _persist_conformal(self):
        try:
            with open(self.conformal_path, "w", encoding="utf-8") as f:
                json.dump(self.conformal_q90, f, indent=2)
        except Exception:
            pass

    def initialize_models(self, force_default_retrain: bool = False):
        if os.path.exists(self.conformal_path):
            try:
                with open(self.conformal_path, "r", encoding="utf-8") as f:
                    loaded_conf = json.load(f)
                if isinstance(loaded_conf, dict):
                    self.conformal_q90 = {str(k): float(v) for k, v in loaded_conf.items()}
            except Exception:
                pass

        X_bg, y_bg = self.generate_synthetic_training_data(500, 42)
        X_train_bg, X_eval_bg, y_train_bg, y_eval_bg = self._split_train_eval(X_bg, y_bg, 42)

        default_files = {
            "LightGBM": ("lightgbm_latest.joblib", self.train_lightgbm),
            "XGBoost": ("xgboost_latest.joblib", self.train_xgboost),
            "Baseline_LogReg": ("baseline_logreg_latest.joblib", self.train_logistic_regression),
        }

        for algo, (fname, train_fn) in default_files.items():
            full_path = os.path.join(self.artifacts_dir, fname)
            loaded = None if force_default_retrain else self._try_load_artifact(full_path, X_eval_bg)
            if loaded is not None:
                self.models[algo] = loaded
                self.background_X[algo] = X_train_bg
                m = self._evaluate(loaded, X_eval_bg, y_eval_bg, len(X_train_bg))
                m["artifact_path"] = full_path
                self.latest_metrics[algo] = m
                self.conformal_q90[algo] = float(m.get("conformal_q90", self.conformal_q90.get(algo, 0.15)))
            else:
                train_fn(X_bg, y_bg, 42)

        # Restore persisted champion selection & artifact if available
        if os.path.exists(self.champion_manifest_path):
            try:
                with open(self.champion_manifest_path, "r", encoding="utf-8") as f:
                    manifest = json.load(f)
                champ_algo = str(manifest.get("algorithm", "LightGBM"))
                champ_path = manifest.get("artifact_path")
                if champ_algo in default_files:
                    self.active_champion = champ_algo
                    self.active_version_id = str(manifest.get("version_id") or f"{champ_algo}-Research-v2.0")
                    self.active_version_tag = str(manifest.get("version_tag") or f"{champ_algo}-Research-v2.0")
                    if champ_path:
                        reloaded = self._try_load_artifact(str(champ_path), X_eval_bg)
                        if reloaded is not None:
                            self.models[champ_algo] = reloaded
                            self.latest_metrics[champ_algo]["artifact_path"] = str(champ_path)
            except Exception:
                pass

    def activate_champion(
        self,
        algorithm: str,
        version_id: Optional[str] = None,
        version_tag: Optional[str] = None,
        artifact_path: Optional[str] = None,
    ) -> Dict[str, Any]:
        algo_norm = algorithm.strip().lower()
        if "xgb" in algo_norm:
            canonical = "XGBoost"
        elif "logreg" in algo_norm or "logistic" in algo_norm or "baseline" in algo_norm:
            canonical = "Baseline_LogReg"
        else:
            canonical = "LightGBM"

        if artifact_path and os.path.exists(artifact_path):
            bg = self.background_X.get(canonical)
            if bg is None:
                bg, _ = self.generate_synthetic_training_data(50, 42)
            loaded = self._try_load_artifact(artifact_path, bg)
            if loaded is not None:
                self.models[canonical] = loaded
                if canonical in self.latest_metrics:
                    self.latest_metrics[canonical]["artifact_path"] = artifact_path

        self.active_champion = canonical
        self.active_version_id = version_id or f"{canonical}-Research-v2.0"
        self.active_version_tag = version_tag or f"{canonical}-Research-v2.0"
        manifest = {
            "algorithm": canonical,
            "version_id": self.active_version_id,
            "version_tag": self.active_version_tag,
            "artifact_path": artifact_path or os.path.join(self.artifacts_dir, f"{canonical.lower()}_latest.joblib"),
            "activated_at": datetime.now(timezone.utc).isoformat(),
        }
        try:
            with open(self.champion_manifest_path, "w", encoding="utf-8") as f:
                json.dump(manifest, f, indent=2)
        except Exception:
            pass
        return manifest

    def generate_synthetic_training_data(
        self, n_samples: int = 500, random_state: int = 42
    ) -> Tuple[np.ndarray, np.ndarray]:
        rng = np.random.RandomState(random_state)

        # Generate realistic synthetic distribution matching backend generator
        avg_monthly_income = rng.uniform(5_000_000, 30_000_000, n_samples)
        income_variability = rng.uniform(0.05, 0.60, n_samples)
        expense_ratio = rng.uniform(0.30, 0.90, n_samples)
        monthly_expense = avg_monthly_income * expense_ratio
        net_cash_flow = avg_monthly_income - monthly_expense
        avg_balance = avg_monthly_income * rng.uniform(0.5, 3.0, n_samples)
        cash_flow_volatility = rng.uniform(0.10, 0.80, n_samples)
        recurring_consistency = rng.uniform(0.40, 1.0, n_samples)
        utility_regularity = rng.uniform(0.30, 1.0, n_samples)
        payment_burden = rng.uniform(0.0, 0.50, n_samples)
        tx_freq = rng.uniform(4, 30, n_samples)
        completeness = rng.uniform(0.70, 1.0, n_samples)

        X = np.column_stack(
            [
                avg_monthly_income,
                income_variability,
                monthly_expense,
                net_cash_flow,
                avg_balance,
                cash_flow_volatility,
                expense_ratio,
                recurring_consistency,
                utility_regularity,
                payment_burden,
                tx_freq,
                completeness,
            ]
        )

        # Default criterion aligned with backend ground-truth distress model:
        # Combines debt/expense burden, cash-flow liquidity, and chronic utility delinquency.
        chronic_delinquency_boost = np.where(utility_regularity < 0.68, 2.4, 0.0)
        distress_logit = (
            -0.35
            + (payment_burden * 3.4)
            + (expense_ratio * 2.6)
            - (utility_regularity * 3.8)
            - (recurring_consistency * 1.8)
            - (np.clip(net_cash_flow / 10_000_000, -1.5, 2.0) * 1.1)
            + (income_variability * 1.2)
            + chronic_delinquency_boost
        )
        default_prob = 1.0 / (1.0 + np.exp(-distress_logit))
        y = (rng.uniform(0.0, 1.0, n_samples) < default_prob).astype(int)

        return X, y

    def _split_train_eval(
        self, X: np.ndarray, y: np.ndarray, random_state: int
    ) -> Tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
        """Stratified 75/25 holdout split to prevent in-sample evaluation leakage."""
        stratify_arg = y if (len(np.unique(y)) > 1 and np.min(np.bincount(y)) >= 2) else None
        return train_test_split(
            X, y, test_size=0.25, stratify=stratify_arg, random_state=random_state
        )

    def _save_artifact(self, model: Any, default_filename: str, artifact_path: Optional[str]) -> str:
        default_full = os.path.join(self.artifacts_dir, default_filename)
        joblib.dump(model, default_full)
        if artifact_path:
            parent = os.path.dirname(artifact_path)
            if parent:
                os.makedirs(parent, exist_ok=True)
            joblib.dump(model, artifact_path)
            return artifact_path
        return default_full

    def _prepare_train_eval(
        self,
        X: np.ndarray,
        y: np.ndarray,
        random_state: int,
        X_oot: Optional[np.ndarray] = None,
        y_oot: Optional[np.ndarray] = None,
        split_strategy: Optional[str] = None,
    ) -> Tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray, str]:
        if X_oot is not None and y_oot is not None and len(X_oot) >= 4:
            return (
                np.asarray(X, dtype=float),
                np.asarray(X_oot, dtype=float),
                np.asarray(y, dtype=int),
                np.asarray(y_oot, dtype=int),
                split_strategy or "TEMPORAL_OUT_OF_TIME_M1_4_VS_M5_6",
            )
        X_tr, X_te, y_tr, y_te = self._split_train_eval(X, y, random_state)
        return X_tr, X_te, y_tr, y_te, split_strategy or "STRATIFIED_HOLDOUT_75_25"

    def train_lightgbm(
        self,
        X: np.ndarray,
        y: np.ndarray,
        random_state: int = 42,
        hyperparameters: Optional[Dict[str, Any]] = None,
        artifact_path: Optional[str] = None,
        X_oot: Optional[np.ndarray] = None,
        y_oot: Optional[np.ndarray] = None,
        split_strategy: Optional[str] = None,
    ) -> Tuple[Any, Dict[str, Any]]:
        hp = hyperparameters or {}
        X_train, X_test, y_train, y_test, used_split = self._prepare_train_eval(
            X, y, random_state, X_oot, y_oot, split_strategy
        )
        X_train_df = to_feature_df(X_train)
        X_test_df = to_feature_df(X_test)

        adaptive_min_child = max(2, min(15, max(2, len(X_train_df) // 6)))
        clf = lgb.LGBMClassifier(
            learning_rate=float(hp.get("learning_rate", 0.05)),
            n_estimators=int(hp.get("n_estimators", 100)),
            max_depth=int(hp.get("max_depth", 4)),
            num_leaves=int(hp.get("num_leaves", 20)),
            min_child_samples=int(hp.get("min_child_samples", adaptive_min_child)),
            random_state=random_state,
            verbose=-1,
        )
        clf.fit(X_train_df, y_train)
        metrics = self._evaluate(clf, X_test_df, y_test, len(X_train_df), used_split)
        saved_path = self._save_artifact(clf, "lightgbm_latest.joblib", artifact_path)
        metrics["artifact_path"] = saved_path

        self.models["LightGBM"] = clf
        self.background_X["LightGBM"] = X_train
        self.latest_metrics["LightGBM"] = metrics
        self.conformal_q90["LightGBM"] = float(metrics.get("conformal_q90", 0.15))
        self._persist_conformal()
        return clf, metrics

    def train_xgboost(
        self,
        X: np.ndarray,
        y: np.ndarray,
        random_state: int = 42,
        hyperparameters: Optional[Dict[str, Any]] = None,
        artifact_path: Optional[str] = None,
        X_oot: Optional[np.ndarray] = None,
        y_oot: Optional[np.ndarray] = None,
        split_strategy: Optional[str] = None,
    ) -> Tuple[Any, Dict[str, Any]]:
        hp = hyperparameters or {}
        X_train, X_test, y_train, y_test, used_split = self._prepare_train_eval(
            X, y, random_state, X_oot, y_oot, split_strategy
        )
        X_train_df = to_feature_df(X_train)
        X_test_df = to_feature_df(X_test)

        clf = xgb.XGBClassifier(
            learning_rate=float(hp.get("learning_rate", 0.05)),
            n_estimators=int(hp.get("n_estimators", 100)),
            max_depth=int(hp.get("max_depth", 4)),
            subsample=float(hp.get("subsample", 0.85)),
            random_state=random_state,
            eval_metric="logloss",
        )
        clf.fit(X_train_df, y_train)
        metrics = self._evaluate(clf, X_test_df, y_test, len(X_train_df), used_split)
        saved_path = self._save_artifact(clf, "xgboost_latest.joblib", artifact_path)
        metrics["artifact_path"] = saved_path

        self.models["XGBoost"] = clf
        self.background_X["XGBoost"] = X_train
        self.latest_metrics["XGBoost"] = metrics
        self.conformal_q90["XGBoost"] = float(metrics.get("conformal_q90", 0.15))
        self._persist_conformal()
        return clf, metrics

    def train_logistic_regression(
        self,
        X: np.ndarray,
        y: np.ndarray,
        random_state: int = 42,
        hyperparameters: Optional[Dict[str, Any]] = None,
        artifact_path: Optional[str] = None,
        X_oot: Optional[np.ndarray] = None,
        y_oot: Optional[np.ndarray] = None,
        split_strategy: Optional[str] = None,
    ) -> Tuple[Any, Dict[str, Any]]:
        hp = hyperparameters or {}
        X_train, X_test, y_train, y_test, used_split = self._prepare_train_eval(
            X, y, random_state, X_oot, y_oot, split_strategy
        )
        X_train_df = to_feature_df(X_train)
        X_test_df = to_feature_df(X_test)

        clf = Pipeline(
            [
                ("scaler", StandardScaler()),
                (
                    "clf",
                    LogisticRegression(
                        C=float(hp.get("C", 1.0)),
                        max_iter=int(hp.get("max_iter", 500)),
                        random_state=random_state,
                    ),
                ),
            ]
        )
        clf.fit(X_train_df, y_train)
        metrics = self._evaluate(clf, X_test_df, y_test, len(X_train_df), used_split)
        saved_path = self._save_artifact(clf, "baseline_logreg_latest.joblib", artifact_path)
        metrics["artifact_path"] = saved_path

        self.models["Baseline_LogReg"] = clf
        self.background_X["Baseline_LogReg"] = X_train
        self.latest_metrics["Baseline_LogReg"] = metrics
        self.conformal_q90["Baseline_LogReg"] = float(metrics.get("conformal_q90", 0.18))
        self._persist_conformal()
        return clf, metrics

    def _evaluate(
        self,
        model: Any,
        X_eval: Any,
        y_eval: np.ndarray,
        train_samples: int,
        split_strategy: str = "STRATIFIED_HOLDOUT_75_25",
    ) -> Dict[str, Any]:
        X_eval_df = to_feature_df(X_eval)
        probs = model.predict_proba(X_eval_df)[:, 1]
        preds = (probs >= 0.35).astype(int)

        roc = roc_auc_score(y_eval, probs) if len(np.unique(y_eval)) > 1 else 0.5
        pr = average_precision_score(y_eval, probs) if len(np.unique(y_eval)) > 1 else 0.0
        f1 = f1_score(y_eval, preds, zero_division=0)
        prec = precision_score(y_eval, preds, zero_division=0)
        rec = recall_score(y_eval, preds, zero_division=0)
        brier = brier_score_loss(y_eval, probs)
        loss = log_loss(y_eval, probs, labels=[0, 1])

        prob_true, prob_pred = calibration_curve(y_eval, probs, n_bins=5, strategy="uniform")
        cal_bins = [
            {"pred_prob": round(float(p), 4), "actual_rate": round(float(t), 4)}
            for t, p in zip(prob_true, prob_pred)
        ]

        if len(np.unique(y_eval)) > 1:
            fpr_arr, tpr_arr, _ = roc_curve(y_eval, probs)
            step = max(1, len(fpr_arr) // 12)
            roc_pts = [
                {"fpr": round(float(f), 4), "tpr": round(float(t), 4)}
                for f, t in zip(fpr_arr[::step], tpr_arr[::step])
            ]
            if roc_pts[-1]["fpr"] != 1.0 or roc_pts[-1]["tpr"] != 1.0:
                roc_pts.append({"fpr": 1.0, "tpr": 1.0})
        else:
            roc_pts = [{"fpr": 0.0, "tpr": 0.0}, {"fpr": 1.0, "tpr": 1.0}]

        cm_arr = confusion_matrix(y_eval, preds, labels=[0, 1])
        tn, fp, fn, tp = cm_arr.ravel()

        # Finite-sample Split Conformal nonconformity quantile at alpha=0.10 (90% coverage)
        n_cal = len(y_eval)
        if n_cal > 0:
            residuals = np.abs(np.asarray(y_eval, dtype=float) - probs)
            q_level = min(1.0, float(np.ceil((n_cal + 1) * 0.90) / n_cal))
            conformal_q90 = round(float(np.quantile(residuals, q_level)), 4)
        else:
            conformal_q90 = 0.15

        return {
            "roc_auc": round(float(roc), 4),
            "pr_auc": round(float(pr), 4),
            "f1_score": round(float(f1), 4),
            "precision": round(float(prec), 4),
            "recall": round(float(rec), 4),
            "brier_score": round(float(brier), 4),
            "log_loss": round(float(loss), 4),
            "conformal_q90": conformal_q90,
            "split_strategy": split_strategy,
            "train_samples": int(train_samples),
            "eval_samples": int(len(y_eval)),
            "train_eval_overlap": 0.0,
            "calibration_curve": cal_bins,
            "roc_curve": roc_pts,
            "confusion_matrix": {
                "true_negative": int(tn),
                "false_positive": int(fp),
                "false_negative": int(fn),
                "true_positive": int(tp),
            },
        }


trainer_instance = ModelTrainer()
trainer_instance.initialize_models()
