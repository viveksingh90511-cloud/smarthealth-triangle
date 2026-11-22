from fastapi import APIRouter

from app.schemas.prediction import HealthResponse
from app.services.model_registry import model_registry

router = APIRouter(prefix="/api/v1", tags=["Health"])


@router.get("/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    phase_status = (
        f"Phase 5–7 Trained ML Pipeline Active ({len(model_registry.classes)} diseases, "
        f"{len(model_registry.feature_names)} canonical symptoms)"
        if model_registry.is_loaded
        else "Phase 1 Skeleton — Dataset training scheduled for Phase 5; OCR scheduled for Phase 9"
    )
    return HealthResponse(
        status="ok",
        service="smart-health-triage-ml",
        phase_status=phase_status,
        model_loaded=model_registry.is_loaded,
        model_version=model_registry.model_version,
        ocr_ready=False,
    )
