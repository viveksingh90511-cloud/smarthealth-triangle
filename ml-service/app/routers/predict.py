from fastapi import APIRouter, HTTPException, status

from app.schemas.prediction import (
    ExplainRequest,
    ExplainResponse,
    MetricsResponse,
    ModelInfoResponse,
    PredictRequest,
    PredictResponse,
)
from app.services.model_registry import model_registry

router = APIRouter(tags=["Prediction & Explainability"])


def _require_loaded_model() -> None:
    if not model_registry.is_loaded:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "No dataset-trained ML model artifact is loaded yet. "
                "Place the trained bundle in ml-service/model_artifacts/triage_classifier.joblib."
            ),
        )


@router.get("/model-info", response_model=ModelInfoResponse)
@router.get("/api/v1/model-info", response_model=ModelInfoResponse)
def get_model_info() -> ModelInfoResponse:
    return ModelInfoResponse(**model_registry.get_model_info())


@router.get("/metrics", response_model=MetricsResponse)
@router.get("/api/v1/metrics", response_model=MetricsResponse)
def get_model_metrics() -> MetricsResponse:
    _require_loaded_model()
    return MetricsResponse(**model_registry.get_metrics())


@router.post("/predict", response_model=PredictResponse)
@router.post("/api/v1/predict", response_model=PredictResponse)
def predict_conditions(payload: PredictRequest) -> PredictResponse:
    _require_loaded_model()
    result = model_registry.predict_top_k(raw_symptoms=payload.symptoms, top_k=payload.top_k)
    return PredictResponse(**result)


@router.post("/explain", response_model=ExplainResponse)
@router.post("/api/v1/explain", response_model=ExplainResponse)
def explain_conditions(payload: ExplainRequest) -> ExplainResponse:
    _require_loaded_model()
    result = model_registry.explain_prediction(raw_symptoms=payload.symptoms, top_k=payload.top_k)
    return ExplainResponse(**result)
