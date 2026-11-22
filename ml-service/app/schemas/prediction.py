from __future__ import annotations

from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class PredictRequest(BaseModel):
    symptoms: List[str] = Field(
        ...,
        min_length=1,
        description="Symptom strings (canonical snake_case, frontend lexicon keys, or plain English phrases).",
    )
    top_k: int = Field(default=5, ge=1, le=15, description="Number of ranked candidate conditions to return.")


class PredictedCondition(BaseModel):
    condition: str
    score: float = Field(..., ge=0.0, le=1.0, description="Calibrated posterior model score — NOT a clinical diagnosis.")
    rank: int
    recommended_specialization: str


class FeatureContribution(BaseModel):
    symptom: str
    contribution_score: float = Field(
        ...,
        description="Log-odds contribution to the predicted condition vs. class baseline (associational, not causal).",
    )
    direction: str = Field(..., description="'supports' or 'opposes'")
    note: str


class UncertaintyInfo(BaseModel):
    entropy_bits: float
    normalized_entropy: float = Field(..., ge=0.0, le=1.0)
    top1_top2_margin: float = Field(..., ge=0.0, le=1.0)
    confidence_tier: str = Field(..., description="'HIGH', 'MODERATE', or 'LOW'")


class PredictResponse(BaseModel):
    predictions: List[PredictedCondition]
    model_name: str
    model_version: str
    calibrated_probabilities: bool
    calibration_method: str
    uncertainty: UncertaintyInfo
    insufficient_information: bool
    insufficient_information_reason: Optional[str] = None
    ood_detected: bool
    ood_reasons: List[str] = Field(default_factory=list)
    contributing_features: List[FeatureContribution] = Field(default_factory=list)
    matched_symptoms: List[str]
    unmatched_symptoms: List[str]
    recommended_specialization: str
    alternative_specialization: str
    prediction_entropy_bits: float
    limitations: str
    safety_disclaimer: str


class ExplainRequest(BaseModel):
    symptoms: List[str] = Field(..., min_length=1)
    top_k: int = Field(default=3, ge=1, le=10)


class ConditionExplanation(BaseModel):
    condition: str
    score: float
    recommended_specialization: str
    local_symptom_contributions: List[FeatureContribution]


class ExplainResponse(BaseModel):
    model_name: str
    model_version: str
    matched_symptoms: List[str]
    unmatched_symptoms: List[str]
    joint_log_likelihood: float
    ood_detected: bool
    ood_reasons: List[str]
    insufficient_information: bool
    condition_explanations: List[ConditionExplanation]
    global_top_features: List[Dict[str, Any]]
    causation_disclaimer: str


class ModelInfoResponse(BaseModel):
    model_loaded: bool
    model_name: Optional[str] = None
    model_version: Optional[str] = None
    num_classes: int
    num_features: int
    classes: List[str] = Field(default_factory=list)
    specializations: List[str] = Field(default_factory=list)
    calibrated_probabilities: bool = False
    calibration_summary: Dict[str, Any] = Field(default_factory=dict)
    ood_thresholds: Dict[str, Any] = Field(default_factory=dict)
    backup_models: Dict[str, Any] = Field(default_factory=dict)
    dataset_summary: Dict[str, Any] = Field(default_factory=dict)


class MetricsResponse(BaseModel):
    champion_model_name: str
    champion_model_version: str
    champion_independent_test_metrics: Dict[str, Any]
    specialization_recommendation_metrics: Dict[str, Any]
    model_comparison_summary: Dict[str, Any]
    hyperparameter_tuning_trials: List[Dict[str, Any]]
    global_top_features: List[Dict[str, Any]] = Field(default_factory=list)


class OcrStructuredField(BaseModel):
    test_name: str
    value: str
    unit: Optional[str] = None
    reference_range: Optional[str] = None


class OcrExtractResponse(BaseModel):
    ocr_engine: str
    ocr_available: bool
    document_type: str
    report_date: Optional[str] = None
    raw_text: str
    average_confidence: Optional[float] = None
    structured_fields: List[OcrStructuredField] = Field(default_factory=list)
    warnings: List[str] = Field(default_factory=list)
    safety_disclaimer: str


class HealthResponse(BaseModel):
    status: str
    service: str
    phase_status: str
    model_loaded: bool
    model_name: Optional[str] = None
    model_version: Optional[str] = None
    ocr_ready: bool
    ocr_engine: Optional[str] = None
