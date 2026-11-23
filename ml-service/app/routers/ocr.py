from fastapi import APIRouter, File, HTTPException, UploadFile, status

from app.schemas.prediction import (
    OcrAnalyzeRequest,
    OcrAnalyzeResponse,
    OcrConfirmRequest,
    OcrExtractResponse,
)
from ocr.analyzer import analyze_medical_parameters
from ocr.extractor import OCR_SAFETY_DISCLAIMER, extract_medical_document
from ocr.ml_bridge import integrate_verified_ocr_with_ml
from ocr.parser import parse_medical_report

router = APIRouter(tags=["OCR"])

ALLOWED_MIME_TYPES = {"application/pdf", "image/png", "image/jpeg", "image/jpg"}
ALLOWED_EXTENSIONS = {".pdf", ".png", ".jpg", ".jpeg"}
MAX_FILE_BYTES = 5 * 1024 * 1024


@router.post("/ocr/extract", response_model=OcrExtractResponse)
@router.post("/api/v1/ocr/extract", response_model=OcrExtractResponse)
@router.post("/api/ocr/upload", response_model=OcrExtractResponse)
async def extract_ocr_text(file: UploadFile = File(...)) -> OcrExtractResponse:
    filename = file.filename or "upload"
    lower_name = filename.lower()
    content_type = (file.content_type or "").lower()

    has_valid_ext = any(lower_name.endswith(ext) for ext in ALLOWED_EXTENSIONS)
    if content_type not in ALLOWED_MIME_TYPES and not has_valid_ext:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file type. Upload PDF, PNG, or JPEG files only.",
        )

    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )
    if len(raw_bytes) > MAX_FILE_BYTES:
        raise HTTPException(
            status_code=413,
            detail="File size exceeds the 5 MB limit.",
        )

    try:
        result = extract_medical_document(raw_bytes, filename=filename, content_type=content_type)
    except ValueError as err:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(err)) from err

    return OcrExtractResponse(**result)


@router.post("/api/ocr/analyze", response_model=OcrAnalyzeResponse)
@router.post("/api/v1/ocr/analyze", response_model=OcrAnalyzeResponse)
def analyze_ocr_report(payload: OcrAnalyzeRequest) -> OcrAnalyzeResponse:
    tests_dicts = [t.model_dump() for t in payload.tests]
    analysis = analyze_medical_parameters(tests_dicts)
    ml_integration = integrate_verified_ocr_with_ml(
        tests=analysis["analyzed_tests"],
        is_verified=payload.is_verified,
        ocr_confidence=payload.ocr_confidence,
        symptoms=payload.symptoms,
        top_k=payload.top_k,
    )
    return OcrAnalyzeResponse(
        is_verified=payload.is_verified,
        analysis=analysis,
        ml_integration=ml_integration,
        safety_disclaimer=OCR_SAFETY_DISCLAIMER,
    )


@router.post("/api/ocr/confirm", response_model=OcrAnalyzeResponse)
@router.post("/api/v1/ocr/confirm", response_model=OcrAnalyzeResponse)
def confirm_ocr_report(payload: OcrConfirmRequest) -> OcrAnalyzeResponse:
    tests_dicts = [t.model_dump() for t in payload.tests]
    if not tests_dicts and payload.verified_text:
        parsed_from_text = parse_medical_report(payload.verified_text)
        tests_dicts = parsed_from_text["tests"]

    if not tests_dicts and not (payload.verified_text and payload.verified_text.strip()):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Verified parameters or verified report text cannot be empty.",
        )

    analysis = analyze_medical_parameters(tests_dicts)
    ml_integration = integrate_verified_ocr_with_ml(
        tests=analysis["analyzed_tests"],
        is_verified=True,
        ocr_confidence=payload.ocr_confidence,
        symptoms=payload.symptoms,
        top_k=payload.top_k,
    )
    return OcrAnalyzeResponse(
        is_verified=True,
        analysis=analysis,
        ml_integration=ml_integration,
        safety_disclaimer=OCR_SAFETY_DISCLAIMER,
    )
