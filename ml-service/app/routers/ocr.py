from fastapi import APIRouter, File, HTTPException, UploadFile, status

from app.schemas.prediction import OcrExtractResponse
from ocr.extractor import extract_medical_document

router = APIRouter(tags=["OCR"])

ALLOWED_MIME_TYPES = {"application/pdf", "image/png", "image/jpeg"}
ALLOWED_EXTENSIONS = {".pdf", ".png", ".jpg", ".jpeg"}
MAX_FILE_BYTES = 5 * 1024 * 1024


@router.post("/ocr/extract", response_model=OcrExtractResponse)
@router.post("/api/v1/ocr/extract", response_model=OcrExtractResponse)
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
            status_code=status.HTTP_413_CONTENT_ENTITY_TOO_LARGE,
            detail="File size exceeds the 5 MB limit.",
        )

    try:
        result = extract_medical_document(raw_bytes, filename=filename, content_type=content_type)
    except ValueError as err:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(err)) from err

    return OcrExtractResponse(**result)
