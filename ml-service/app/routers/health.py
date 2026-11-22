from fastapi import APIRouter

from app.schemas.prediction import HealthResponse
from app.services.model_registry import model_registry
from ocr.extractor import get_ocr_status

router = APIRouter(tags=["Health"])


def _build_health() -> HealthResponse:
    ocr_info = get_ocr_status()
    phase_status = (
        f"ML Service Active ({len(model_registry.classes)} diseases, "
        f"{len(model_registry.feature_names)} canonical symptoms)"
        if model_registry.is_loaded
        else "Model artifact not loaded"
    )
    return HealthResponse(
        status="ok",
        service="smart-health-triage-ml",
        phase_status=phase_status,
        model_loaded=model_registry.is_loaded,
        model_name=model_registry.model_name,
        model_version=model_registry.model_version,
        ocr_ready=bool(ocr_info["ocr_ready"]),
        ocr_engine=ocr_info["ocr_engine"],
    )


@router.get("/health", response_model=HealthResponse)
@router.get("/api/v1/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    return _build_health()
