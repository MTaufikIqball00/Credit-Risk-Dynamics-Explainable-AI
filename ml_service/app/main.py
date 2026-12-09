import uvicorn
import numpy as np
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Dict, Any, Optional
import os

from .nlp.classifier import classifier_instance
from .models.trainer import trainer_instance
from .xai.explainer import explainer_instance
from .monitoring.drift import drift_detector_instance
from .fairness.audit import fairness_auditor_instance

app = FastAPI(
    title="AI Credit Risk ML & XAI Service",
    description="Microservice for NLP Classification, Tree-based Models, SHAP XAI, and Drift Tracking",
    version="2.1.0",
)

_raw_origins = os.getenv(
    "CORS_ALLOWED_ORIGINS",
    "http://localhost:3240,http://127.0.0.1:3240,http://localhost:8240,http://127.0.0.1:8240",
)
ALLOWED_ORIGINS = [o.strip() for o in _raw_origins.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)


class NLPClassifyRequest(BaseModel):
    descriptions: List[str]


class PredictRiskRequest(BaseModel):
    customer_id: str
    features: Dict[str, Any]
    model_type: Optional[str] = "LightGBM"


class BatchPredictRequest(BaseModel):
    rows: List[Dict[str, float]]
    model_type: Optional[str] = "LightGBM"


class RecourseRequest(BaseModel):
    features: Dict[str, float]
    model_type: Optional[str] = "LightGBM"
    target_pd: Optional[float] = 0.12


class TrainRequest(BaseModel):
    algorithm: str  # "LightGBM", "XGBoost", or "Baseline_LogReg"
    n_samples: Optional[int] = 500
    random_state: Optional[int] = 42
    hyperparameters: Optional[Dict[str, Any]] = None
    artifact_path: Optional[str] = None
    x_train: Optional[List[List[float]]] = None
    y_train: Optional[List[int]] = None
    x_oot: Optional[List[List[float]]] = None
    y_oot: Optional[List[int]] = None
    split_strategy: Optional[str] = None


class ActivateModelRequest(BaseModel):
    algorithm: str
    version_id: Optional[str] = None
    version_tag: Optional[str] = None
    artifact_path: Optional[str] = None


class DriftRequest(BaseModel):
    baseline_features: Dict[str, List[float]]
    current_features: Dict[str, List[float]]


class FairnessRequest(BaseModel):
    cohorts_data: List[Dict[str, Any]]


@app.get("/health")
def health():
    return {
        "status": "HEALTHY",
        "service": "Credit Risk ML Microservice",
        "models_loaded": list(trainer_instance.models.keys()),
        "active_champion": trainer_instance.active_champion,
        "active_version_id": trainer_instance.active_version_id,
        "port": int(os.getenv("PORT", 8241)),
        "disclaimer": "Academic & Research Prototype - Synthetic Data Only",
    }


@app.post("/api/nlp/classify")
def classify_nlp(req: NLPClassifyRequest):
    return classifier_instance.batch_classify(req.descriptions)


@app.get("/api/nlp/models")
def list_nlp_models():
    return classifier_instance.compare_models()


@app.get("/api/nlp/evaluate")
def evaluate_nlp():
    return classifier_instance.evaluate()


@app.post("/api/models/predict")
def predict_risk(req: PredictRiskRequest):
    return explainer_instance.explain_instance(req.features, req.model_type or "LightGBM")


@app.post("/api/models/predict-batch")
def predict_risk_batch(req: BatchPredictRequest):
    return explainer_instance.predict_batch(req.rows, req.model_type or trainer_instance.active_champion)


@app.post("/api/xai/recourse")
def compute_xai_recourse(req: RecourseRequest):
    return explainer_instance.compute_recourse(
        req.features,
        req.model_type or trainer_instance.active_champion,
        target_pd=req.target_pd if req.target_pd is not None else 0.12,
    )


@app.post("/api/models/train")
def train_model(req: TrainRequest):
    seed = req.random_state if req.random_state is not None else 42
    if req.x_train is not None and req.y_train is not None and len(req.x_train) >= 10:
        X = np.asarray(req.x_train, dtype=float)
        y = np.asarray(req.y_train, dtype=int)
        X_oot = np.asarray(req.x_oot, dtype=float) if req.x_oot is not None and len(req.x_oot) >= 4 else None
        y_oot = np.asarray(req.y_oot, dtype=int) if req.y_oot is not None and len(req.y_oot) >= 4 else None
        split_strategy = req.split_strategy or (
            "TEMPORAL_OUT_OF_TIME_M1_4_VS_M5_6" if X_oot is not None else "STRATIFIED_HOLDOUT_75_25"
        )
    else:
        n_samples = req.n_samples or 500
        X, y = trainer_instance.generate_synthetic_training_data(n_samples, seed)
        X_oot, y_oot = None, None
        split_strategy = req.split_strategy or "STRATIFIED_HOLDOUT_75_25"

    algo_norm = req.algorithm.strip().lower()
    if "xgb" in algo_norm:
        canonical = "XGBoost"
        _, metrics = trainer_instance.train_xgboost(
            X,
            y,
            seed,
            hyperparameters=req.hyperparameters,
            artifact_path=req.artifact_path,
            X_oot=X_oot,
            y_oot=y_oot,
            split_strategy=split_strategy,
        )
    elif "logreg" in algo_norm or "logistic" in algo_norm or "baseline" in algo_norm:
        canonical = "Baseline_LogReg"
        _, metrics = trainer_instance.train_logistic_regression(
            X,
            y,
            seed,
            hyperparameters=req.hyperparameters,
            artifact_path=req.artifact_path,
            X_oot=X_oot,
            y_oot=y_oot,
            split_strategy=split_strategy,
        )
    else:
        canonical = "LightGBM"
        _, metrics = trainer_instance.train_lightgbm(
            X,
            y,
            seed,
            hyperparameters=req.hyperparameters,
            artifact_path=req.artifact_path,
            X_oot=X_oot,
            y_oot=y_oot,
            split_strategy=split_strategy,
        )

    # Refresh explainers and dynamic global importances
    explainer_instance._init_explainers()

    return {
        "status": "SUCCESS",
        "algorithm": canonical,
        "artifact_path": metrics.get("artifact_path"),
        "metrics": metrics,
    }


@app.post("/api/models/activate")
def activate_model(req: ActivateModelRequest):
    manifest = trainer_instance.activate_champion(
        req.algorithm, req.version_id, req.version_tag, req.artifact_path
    )
    explainer_instance._init_explainers()
    return {"status": "ACTIVATED", "champion": manifest}


@app.get("/api/models/compare")
def compare_models():
    comparison = []
    specs = [
        ("LightGBM", "LightGBM-Research-v2.0", "TreeExplainer (Exact Fast)", 3.4),
        ("XGBoost", "XGBoost-Research-v2.0", "Native C++ pred_contribs (Exact)", 4.1),
        ("Baseline_LogReg", "Baseline-LogReg-v1.0", "LinearSHAP (Exact)", 0.7),
    ]
    for key, default_name, shap_cap, lat in specs:
        m = trainer_instance.latest_metrics.get(key, {})
        is_champ = trainer_instance.active_champion == key
        status = "CHAMPION" if is_champ else ("BENCHMARK_BASELINE" if key == "Baseline_LogReg" else "CHALLENGER")
        name = trainer_instance.active_version_tag if is_champ else default_name
        comparison.append(
            {
                "model_name": name,
                "algorithm": key,
                "roc_auc": m.get("roc_auc", 0.0),
                "pr_auc": m.get("pr_auc", 0.0),
                "f1_score": m.get("f1_score", 0.0),
                "precision": m.get("precision", 0.0),
                "recall": m.get("recall", 0.0),
                "brier_score": m.get("brier_score", 0.0),
                "log_loss": m.get("log_loss", 0.0),
                "roc_curve": m.get("roc_curve", []),
                "calibration_curve": m.get("calibration_curve", []),
                "split_strategy": m.get("split_strategy", "STRATIFIED_HOLDOUT_75_25"),
                "inference_latency_ms": lat,
                "shap_compatibility": shap_cap,
                "status": status,
            }
        )
    return {
        "comparison": comparison,
        "active_champion": trainer_instance.active_champion,
    }


@app.post("/api/monitoring/drift")
def calculate_drift(req: DriftRequest):
    return drift_detector_instance.evaluate_feature_drift(
        req.baseline_features, req.current_features
    )


@app.post("/api/fairness/audit")
def audit_fairness(req: FairnessRequest):
    return fairness_auditor_instance.audit_cohorts(req.cohorts_data)


if __name__ == "__main__":
    port = int(os.getenv("PORT", 8241))
    uvicorn.run("app.main:app", host="127.0.0.1", port=port, reload=False)
