from typing import List, Optional
from pydantic import BaseModel, Field


class PredictRequest(BaseModel):
    symptoms: List[str] = Field(
        ...,
        min_length=1,
        description="Validated canonical symptom names extracted from the triage conversation.",
    )
    top_k: int = Field(default=3, ge=1, le=10, description="Number of ranked candidate conditions to return.")


class PredictedCondition(BaseModel):
    condition: str
    score: float = Field(..., ge=0.0, le=1.0, description="Calibrated model score — NOT a definitive medical diagnosis.")
    rank: int
    recommended_specialization: Optional[str] = Field(
        default=None,
        description="Mapped medical specialization for this candidate condition.",
    )


class PredictResponse(BaseModel):
    predictions: List[PredictedCondition]
    model_name: str
    model_version: str
    matched_symptoms: List[str]
    unmatched_symptoms: List[str]
    recommended_specialization: Optional[str] = Field(
        default=None,
        description="Top recommended specialist based on the highest-ranked predicted condition.",
    )
    prediction_entropy_bits: Optional[float] = Field(
        default=None,
        description="Shannon entropy (in bits) measuring prediction uncertainty across the 60 disease classes.",
    )
    limitations: str


class HealthResponse(BaseModel):
    status: str
    service: str
    phase_status: str
    model_loaded: bool
    model_version: Optional[str] = None
    ocr_ready: bool
