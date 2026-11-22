from fastapi import APIRouter, HTTPException, status

from app.schemas.prediction import PredictedCondition, PredictRequest, PredictResponse
from app.services.model_registry import model_registry

router = APIRouter(prefix="/api/v1", tags=["Prediction"])

CLINICAL_LIMITATIONS_DISCLAIMER = (
    "Educational research decision-support output trained on the deduplicated 60-disease, "
    "179-symptom Disease-Symptom-Extensive-Clean cohort (56,762 unique records). "
    "Scores represent symptom-pattern similarity, NOT a definitive clinical diagnosis, "
    "and never override emergency red-flag safety rules."
)


@router.post("/predict", response_model=PredictResponse)
def predict_conditions(payload: PredictRequest) -> PredictResponse:
    if not model_registry.is_loaded:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "No dataset-trained ML model artifact is loaded yet. "
                "Place the real research dataset in ml-service/data/raw/ and complete Phase 5 training."
            ),
        )

    result = model_registry.predict_top_k(raw_symptoms=payload.symptoms, top_k=payload.top_k)
    return PredictResponse(
        predictions=[PredictedCondition(**item) for item in result["predictions"]],
        model_name=result["model_name"],
        model_version=result["model_version"],
        matched_symptoms=result["matched_symptoms"],
        unmatched_symptoms=result["unmatched_symptoms"],
        recommended_specialization=result["recommended_specialization"],
        prediction_entropy_bits=result["prediction_entropy_bits"],
        limitations=CLINICAL_LIMITATIONS_DISCLAIMER,
    )
