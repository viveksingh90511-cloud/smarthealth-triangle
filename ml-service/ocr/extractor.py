"""Medical Report OCR Extraction Pipeline (OpenCV + EasyOCR + PDF Text).

Performs:
1. Image preprocessing with OpenCV (grayscale conversion, denoising, CLAHE contrast
   normalization, adaptive thresholding).
2. Text extraction via EasyOCR for PNG/JPEG images (and pypdf for digital PDFs).
3. Structured medical test parsing (test name, value, unit, reference range, report date,
   and document type classification).

Safety Policy:
- OCR output is NEVER interpreted as a diagnosis and is NEVER automatically trusted.
- Patient review and verification are mandatory before extracted fields inform medical history.
"""

from __future__ import annotations

import io
import re
from typing import Any, Dict, List, Optional, Tuple

import cv2
import numpy as np
from pypdf import PdfReader

OCR_SAFETY_DISCLAIMER = (
    "Automated OCR extraction is NOT a medical diagnosis and is never automatically trusted. "
    "You must verify and correct all extracted text and values before sharing with a doctor."
)

_READER_INSTANCE: Any = None
_EASYOCR_IMPORT_ERROR: Optional[str] = None

try:
    import easyocr  # type: ignore

    EASYOCR_AVAILABLE = True
except Exception as exc:  # pragma: no cover - environment-specific DLL/WDAC guard
    easyocr = None
    EASYOCR_AVAILABLE = False
    _EASYOCR_IMPORT_ERROR = f"{type(exc).__name__}: {exc}"


def get_ocr_status() -> Dict[str, Any]:
    """Report actual runtime OCR engine availability honestly."""
    return {
        "ocr_ready": EASYOCR_AVAILABLE,
        "ocr_engine": "easyocr+opencv+pypdf" if EASYOCR_AVAILABLE else f"opencv+pypdf (easyocr unavailable: {_EASYOCR_IMPORT_ERROR})",
    }


def _get_easyocr_reader() -> Any:
    global _READER_INSTANCE
    if not EASYOCR_AVAILABLE or easyocr is None:
        return None
    if _READER_INSTANCE is None:
        _READER_INSTANCE = easyocr.Reader(["en"], gpu=False, verbose=False)
    return _READER_INSTANCE


def preprocess_image_bytes(image_bytes: bytes) -> Tuple[np.ndarray, np.ndarray]:
    """Decode raw image bytes and apply OpenCV preprocessing for cleaner OCR."""
    arr = np.frombuffer(image_bytes, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("Unable to decode image file. Ensure it is a valid PNG or JPEG image.")

    # Upscale small images (< 1000px width) to improve character recognition accuracy
    height, width = img.shape[:2]
    if width < 1000:
        scale = min(2.0, 1200.0 / max(width, 1))
        img = cv2.resize(img, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)

    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    denoised = cv2.GaussianBlur(gray, (3, 3), 0)
    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
    enhanced = clahe.apply(denoised)
    thresh = cv2.adaptiveThreshold(
        enhanced, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY, 31, 11
    )
    return enhanced, thresh


def classify_document_type(text: str) -> str:
    lower = text.lower()
    if any(k in lower for k in ["rx", "prescription", "tablet", "tab.", "capsule", "dosage", "twice daily", "bd", "od"]):
        return "PRESCRIPTION"
    if any(k in lower for k in ["complete blood count", "cbc", "hemoglobin", "wbc", "platelets", "hba1c", "glucose", "lipid", "reference", "creatinine", "tsh"]):
        return "LAB_REPORT"
    if any(k in lower for k in ["discharge summary", "admitted on", "discharge advice", "hospital course"]):
        return "DISCHARGE_SUMMARY"
    if any(k in lower for k in ["x-ray", "ct scan", "mri", "ultrasound", "radiology", "impression"]):
        return "IMAGING_REPORT"
    return "OTHER"


def extract_report_date(text: str) -> Optional[str]:
    patterns = [
        r"\b(\d{4}-\d{2}-\d{2})\b",
        r"\b(\d{1,2}[/-]\d{1,2}[/-]\d{2,4})\b",
        r"\b(\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4})\b",
    ]
    for pat in patterns:
        m = re.search(pat, text, flags=re.IGNORECASE)
        if m:
            return m.group(1)
    return None


LAB_TEST_PATTERNS = [
    ("Hemoglobin", r"(?:hemoglobin|haemoglobin|hb)\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*(g/dL|g/dl|gm/dl|g%)?", "12.0–17.5 g/dL"),
    ("WBC Count", r"(?:wbc(?:\s+count)?|total\s+leukocyte\s+count|tlc)\s*[:\-]?\s*([\d,]+(?:\.\d+)?)\s*(/uL|/mm3|cells/uL|10\^3/uL)?", "4,000–11,000 /uL"),
    ("Platelets", r"(?:platelets?|platelet\s+count|plt)\s*[:\-]?\s*([\d,]+(?:\.\d+)?)\s*(/uL|/mm3|lakh/uL|10\^3/uL)?", "150,000–450,000 /uL"),
    ("RBC Count", r"(?:rbc(?:\s+count)?)\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*(million/uL|M/uL)?", "4.2–5.9 million/uL"),
    ("Fasting Blood Glucose", r"(?:fasting\s+(?:blood\s+)?(?:glucose|sugar)|fbs|glucose)\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*(mg/dL|mg/dl|mmol/L)?", "70–99 mg/dL"),
    ("HbA1c", r"(?:hba1c|glycated\s+hemoglobin)\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*(%)?", "< 5.7 %"),
    ("Total Cholesterol", r"(?:total\s+cholesterol|cholesterol)\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*(mg/dL|mg/dl)?", "< 200 mg/dL"),
    ("Serum Creatinine", r"(?:creatinine)\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*(mg/dL|mg/dl)?", "0.6–1.3 mg/dL"),
    ("TSH", r"(?:tsh|thyroid\s+stimulating\s+hormone)\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*(uIU/mL|mIU/L)?", "0.4–4.0 mIU/L"),
    ("Blood Pressure", r"(?:blood\s+pressure|bp)\s*[:\-]?\s*(\d{2,3}/\d{2,3})\s*(mmHg)?", "120/80 mmHg"),
    ("SpO2", r"(?:spo2|oxygen\s+saturation)\s*[:\-]?\s*(\d{2,3})\s*(%)?", "95–100 %"),
    ("FEV1", r"(?:fev1)\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*(%|L)?", ">= 80 % predicted"),
    ("FVC", r"(?:fvc)\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*(%|L)?", ">= 80 % predicted"),
]


def parse_structured_medical_fields(raw_text: str) -> List[Dict[str, Optional[str]]]:
    """Parse common lab test metrics, values, units, and reference ranges from extracted text."""
    fields: List[Dict[str, Optional[str]]] = []
    seen = set()

    for label, pattern, default_ref in LAB_TEST_PATTERNS:
        m = re.search(pattern, raw_text, flags=re.IGNORECASE)
        if not m:
            continue
        if label in seen:
            continue
        seen.add(label)
        val = m.group(1)
        unit = m.group(2) if m.lastindex and m.lastindex >= 2 else None

        # Check if an explicit "(Ref: ...)" range appears on the same line
        line_start = raw_text.rfind("\n", 0, m.start()) + 1
        line_end = raw_text.find("\n", m.end())
        line = raw_text[line_start : line_end if line_end != -1 else len(raw_text)]
        ref_match = re.search(r"\((?:ref(?:erence)?[:\s]*)?([^)]+)\)", line, flags=re.IGNORECASE)
        ref_range = ref_match.group(1).strip() if ref_match else default_ref

        fields.append(
            {
                "test_name": label,
                "value": val,
                "unit": unit,
                "reference_range": ref_range,
            }
        )

    return fields


def extract_medical_document(file_bytes: bytes, filename: str, content_type: str) -> Dict[str, Any]:
    """Run PDF text extraction or OpenCV+EasyOCR extraction on uploaded medical document."""
    warnings: List[str] = []
    raw_text = ""
    avg_conf: Optional[float] = None
    engine_used = "unknown"

    is_pdf = content_type == "application/pdf" or filename.lower().endswith(".pdf")

    if is_pdf:
        engine_used = "pypdf"
        reader = PdfReader(io.BytesIO(file_bytes))
        pages_text = [(page.extract_text() or "").strip() for page in reader.pages]
        raw_text = "\n\n".join(t for t in pages_text if t).strip()
        if not raw_text:
            warnings.append(
                "No embedded digital text found in PDF (scanned PDF). Please upload PNG/JPG pages or enter details manually."
            )
        else:
            avg_conf = 1.0
    else:
        enhanced, _thresh = preprocess_image_bytes(file_bytes)
        reader = _get_easyocr_reader()
        if reader is None:
            engine_used = "opencv-preprocessing-only"
            warnings.append(
                f"EasyOCR engine is unavailable in this environment ({_EASYOCR_IMPORT_ERROR}). Please transcribe or verify manually."
            )
            raw_text = ""
        else:
            engine_used = "opencv+easyocr"
            # Run EasyOCR on OpenCV contrast-enhanced grayscale image
            results = reader.readtext(enhanced, detail=1, paragraph=False)
            lines: List[str] = []
            confs: List[float] = []
            for _bbox, text, conf in results:
                cleaned = str(text).strip()
                if cleaned:
                    lines.append(cleaned)
                    confs.append(float(conf))
            raw_text = "\n".join(lines).strip()
            avg_conf = round(float(np.mean(confs)), 4) if confs else 0.0
            if not raw_text:
                warnings.append("No readable text detected by EasyOCR in the uploaded image.")

    doc_type = classify_document_type(raw_text) if raw_text else "OTHER"
    report_date = extract_report_date(raw_text) if raw_text else None
    structured = parse_structured_medical_fields(raw_text) if raw_text else []

    return {
        "ocr_engine": engine_used,
        "ocr_available": True if is_pdf or EASYOCR_AVAILABLE else False,
        "document_type": doc_type,
        "report_date": report_date,
        "raw_text": raw_text,
        "average_confidence": avg_conf,
        "structured_fields": structured,
        "warnings": warnings,
        "safety_disclaimer": OCR_SAFETY_DISCLAIMER,
    }
