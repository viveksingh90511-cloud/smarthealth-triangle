from __future__ import annotations

from typing import Any, Dict, List, Optional, Union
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


class OcrTestItem(BaseModel):
    canonical_name: Optional[str] = None
    test_name: str
    panel: Optional[str] = "OTHER"
    value: Optional[Union[int, float, str]] = None
    unit: Optional[str] = None
    reference_range: Optional[str] = None
    ref_low: Optional[float] = None
    ref_high: Optional[float] = None
    status: str = "needs_reference_range"
    ocr_confidence: Optional[float] = None
    flags: List[str] = Field(default_factory=list)
    source_line: Optional[str] = None


class OcrImageQuality(BaseModel):
    width: int
    height: int
    blur_variance: float
    contrast_std: float
    brightness_mean: float
    quality_score: float
    is_blurry: bool
    is_low_resolution: bool
    is_low_contrast: bool
    is_too_dark: bool
    is_washed_out: bool
    is_low_quality: bool
    warnings: List[str] = Field(default_factory=list)


class OcrValidationSummary(BaseModel):
    total_extracted_tests: int = 0
    needs_reference_range_count: int = 0
    duplicate_tests: List[str] = Field(default_factory=list)
    malformed_number_count: int = 0
    unit_issue_count: int = 0
    implausible_value_count: int = 0
    unreadable_value_count: int = 0
    unreadable_text_detected: bool = False
    low_confidence_threshold: float = 0.75
    low_confidence_warning: bool = False


class OcrExtractResponse(BaseModel):
    ocr_engine: str
    ocr_available: bool
    document_type: str
    panel_type: str = "OTHER"
    report_date: Optional[str] = None
    patient_name: Optional[str] = None
    patient_info: Dict[str, Optional[str]] = Field(default_factory=dict)
    lab_info: Dict[str, Optional[str]] = Field(default_factory=dict)
    raw_text: str
    average_confidence: Optional[float] = None
    low_confidence_warning: bool = False
    image_quality: Optional[OcrImageQuality] = None
    preprocessing_steps: List[str] = Field(default_factory=list)
    tests: List[OcrTestItem] = Field(default_factory=list)
    structured_fields: List[OcrStructuredField] = Field(default_factory=list)
    validation_summary: Optional[OcrValidationSummary] = None
    analysis: Dict[str, Any] = Field(default_factory=dict)
    warnings: List[str] = Field(default_factory=list)
    safety_disclaimer: str


class OcrAnalyzeRequest(BaseModel):
    tests: List[OcrTestItem] = Field(default_factory=list)
    is_verified: bool = Field(
        default=False,
        description="Must be true before verified values are converted into ML pipeline features.",
    )
    ocr_confidence: Optional[float] = None
    symptoms: Optional[List[str]] = None
    top_k: int = Field(default=5, ge=1, le=15)


class OcrConfirmRequest(BaseModel):
    report_id: Optional[str] = None
    verified_text: Optional[str] = None
    tests: List[OcrTestItem] = Field(default_factory=list)
    ocr_confidence: Optional[float] = None
    symptoms: Optional[List[str]] = None
    top_k: int = Field(default=5, ge=1, le=15)


class OcrAnalyzeResponse(BaseModel):
    is_verified: bool
    analysis: Dict[str, Any]
    ml_integration: Dict[str, Any]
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
