import os
import sys
import pytest
import numpy as np

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.nlp.classifier import classifier_instance
from app.models.trainer import trainer_instance, FEATURE_NAMES
from app.xai.explainer import explainer_instance
from app.monitoring.drift import calculate_psi, drift_detector_instance
from app.fairness.audit import fairness_auditor_instance

def test_nlp_classification():
    salary_res = classifier_instance.classify("GAJI BULANAN MANDIRI")
    assert salary_res["category"] == "Salary / Income"
    assert salary_res["confidence"] > 0.5

    pln_res = classifier_instance.classify("TAGIHAN LISTRIK PLN BULANAN")
    assert pln_res["category"] == "Utility Payment"

    unknown_res = classifier_instance.classify("XKJASDKJ 12938120")
    assert unknown_res["category"] in ["Unclassified", "Transfer"] # or low confidence
    assert unknown_res["is_low_confidence"] == True

def test_model_training_and_metrics():
    X, y = trainer_instance.generate_synthetic_training_data(150, 42)
    assert X.shape[1] == len(FEATURE_NAMES)
    assert len(y) == 150

    _, metrics = trainer_instance.train_lightgbm(X, y, 42)
    assert "roc_auc" in metrics
    assert "f1_score" in metrics
    assert "confusion_matrix" in metrics
    assert metrics["roc_auc"] >= 0.70

def test_shap_explanation():
    sample_features = {
        "avg_monthly_income": 15000000.0,
        "income_variability": 0.10,
        "monthly_expense": 6000000.0,
        "net_cash_flow": 9000000.0,
        "avg_balance": 25000000.0,
        "cash_flow_volatility": 0.20,
        "expense_to_income_ratio": 0.40,
        "recurring_payment_consistency": 1.0,
        "utility_regularity_score": 0.95,
        "payment_burden_ratio": 0.15,
        "transaction_frequency": 18.0,
        "data_completeness_score": 0.95
    }
    explanation = explainer_instance.explain_instance(sample_features, "LightGBM")
    assert "probability_of_default" in explanation
    assert "shap_contributions" in explanation
    assert len(explanation["shap_contributions"]) == len(FEATURE_NAMES)
    assert explanation["shap_contributions"][0]["direction"] in ["INCREASES_RISK", "DECREASES_RISK"]

def test_drift_psi_calculation():
    # Identical distributions -> PSI should be close to 0 (< 0.10)
    rng = np.random.RandomState(42)
    base = rng.normal(10, 2, 500)
    curr = rng.normal(10, 2, 500)
    psi_stable = calculate_psi(base, curr)
    assert psi_stable < 0.10

    # Shifted distribution -> PSI should increase (> 0.10)
    shifted = rng.normal(16, 2, 500)
    psi_shifted = calculate_psi(base, shifted)
    assert psi_shifted > 0.10

def test_fairness_audit():
    cohort_data = [
        {
            "cohort": "Group_A",
            "y_true": [0, 0, 1, 0, 1],
            "y_pred": [0, 0, 1, 0, 0] # 4 approved, 1 rejected
        },
        {
            "cohort": "Group_B",
            "y_true": [0, 1, 1, 0, 0],
            "y_pred": [0, 0, 1, 0, 0]
        }
    ]
    report = fairness_auditor_instance.audit_cohorts(cohort_data)
    assert "cohort_metrics" in report
    assert len(report["cohort_metrics"]) == 2
    assert report["cohort_metrics"][0]["disparate_impact_ratio"] > 0.0


def test_oot_training_and_champion_reload(tmp_path):
    from app.models.trainer import ModelTrainer

    iso = ModelTrainer(artifacts_dir=str(tmp_path))
    iso.initialize_models()
    X, y = iso.generate_synthetic_training_data(120, 77)
    X_train, X_oot = X[:90], X[90:]
    y_train, y_oot = y[:90], y[90:]

    art_path = str(tmp_path / "xgb_custom.joblib")
    _, metrics = iso.train_xgboost(
        X_train,
        y_train,
        random_state=77,
        artifact_path=art_path,
        X_oot=X_oot,
        y_oot=y_oot,
        split_strategy="TEMPORAL_OUT_OF_TIME_M1_4_VS_M5_6",
    )
    assert metrics["split_strategy"] == "TEMPORAL_OUT_OF_TIME_M1_4_VS_M5_6"
    assert metrics["train_samples"] == 90
    assert metrics["eval_samples"] == 30
    assert metrics["train_eval_overlap"] == 0.0
    assert os.path.exists(art_path)

    manifest = iso.activate_champion("XGBoost", "mv-xgb-77", "XGBoost-OOT-v2", art_path)
    assert manifest["algorithm"] == "XGBoost"

    # Simulate fresh service startup reload from artifacts/champion_manifest.json
    reloaded = ModelTrainer(artifacts_dir=str(tmp_path))
    reloaded.initialize_models()
    assert reloaded.active_champion == "XGBoost"
    assert reloaded.active_version_id == "mv-xgb-77"
    assert reloaded.active_version_tag == "XGBoost-OOT-v2"


def test_conformal_interval_and_recourse():
    risky_features = {
        "avg_monthly_income": 9000000.0,
        "income_variability": 0.35,
        "monthly_expense": 7800000.0,
        "net_cash_flow": 1200000.0,
        "avg_balance": 4500000.0,
        "cash_flow_volatility": 0.45,
        "expense_to_income_ratio": 0.86,
        "recurring_payment_consistency": 0.65,
        "utility_regularity_score": 0.45,
        "payment_burden_ratio": 0.42,
        "transaction_frequency": 9.0,
        "data_completeness_score": 0.90,
    }
    exp = explainer_instance.explain_instance(risky_features, "LightGBM")
    assert 0.0 <= exp["pd_interval_low"] <= exp["probability_of_default"] <= exp["pd_interval_high"] <= 1.0
    assert exp["conformal_coverage_target"] == 0.90
    assert exp["conformal_q90"] > 0.0

    rec = explainer_instance.compute_recourse(risky_features, "LightGBM", target_pd=0.12)
    assert rec["achieved_pd"] < rec["current_pd"]
    assert rec["pd_reduction"] > 0.0
    assert len(rec["adjustments"]) > 0


def test_honest_dual_nlp_comparison():
    cmp = classifier_instance.compare_models()
    models = cmp["models"]
    assert len(models) == 2
    names = " ".join(m["name"] for m in models)
    assert "Indo-FinBERT" not in names
    assert "Logistic Regression" in names
    assert "LinearSVC" in names
    for m in models:
        assert m["f1_macro"] >= 0.70
        assert m["accuracy"] >= 0.70
        assert m["latency_ms"] > 0.0
