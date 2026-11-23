"""Medical Report OCR Orchestrator (PyMuPDF + OpenCV + EasyOCR + Analysis).

Integrates:
1. File validation (magic-byte + MIME/extension checks for PDF, PNG, JPG/JPEG).
2. PyMuPDF digital PDF extraction + scanned PDF page rendering.
3. OpenCV preprocessing (quality/blur analysis, resize, grayscale, deskewing,
   denoising, CLAHE contrast enhancement, adaptive thresholding).
4. Primary EasyOCR text extraction with spatial row grouping & dual-pass fallback.
5. Structured non-fabricated lab parsing & validation (`ocr/parser.py`).
6. Plain-language medical report interpretation (`ocr/analyzer.py`).

Safety Policy:
- Automated OCR extraction is NEVER automatically trusted as a medical truth.
- Reference ranges are NEVER invented when omitted from the uploaded document.
- Unverified OCR extractions NEVER enter the ML prediction pipeline directly.
"""

from __future__ import annotations

from typing import Any, Dict, List, Optional, Tuple

import numpy as np

from ocr.analyzer import analyze_medical_parameters
from ocr.parser import parse_medical_report
from ocr.preprocessing import (
    PYMUPDF_AVAILABLE,
    extract_pdf_pages,
    preprocess_medical_image,
    validate_file_signature,
)

OCR_SAFETY_DISCLAIMER = (
    "Automated OCR extraction is NOT a medical diagnosis and is never automatically trusted. "
    "You must verify and correct all extracted text and values before sharing with a doctor or running ML integration."
)

_READER_INSTANCE: Any = None
_EASYOCR_IMPORT_ERROR: Optional[str] = None

try:
    import easyocr  # type: ignore

    EASYOCR_AVAILABLE = True
except Exception as exc:  # pragma: no cover - environment-specific guard
    easyocr = None
    EASYOCR_AVAILABLE = False
    _EASYOCR_IMPORT_ERROR = f"{type(exc).__name__}: {exc}"


def get_ocr_status() -> Dict[str, Any]:
    """Report actual runtime OCR and PDF engine availability honestly."""
    pdf_part = "pymupdf" if PYMUPDF_AVAILABLE else "pypdf"
    if EASYOCR_AVAILABLE:
        engine = f"{pdf_part}+opencv+easyocr"
    else:
        engine = f"{pdf_part}+opencv (easyocr unavailable: {_EASYOCR_IMPORT_ERROR})"
    return {
        "ocr_ready": EASYOCR_AVAILABLE,
        "pymupdf_ready": PYMUPDF_AVAILABLE,
        "ocr_engine": engine,
    }


def _get_easyocr_reader() -> Any:
    global _READER_INSTANCE
    if not EASYOCR_AVAILABLE or easyocr is None:
        return None
    if _READER_INSTANCE is None:
        _READER_INSTANCE = easyocr.Reader(["en"], gpu=False, verbose=False)
    return _READER_INSTANCE


def _group_easyocr_results_into_lines(detections: List[Any]) -> List[Tuple[str, float]]:
    """Group EasyOCR bounding boxes into ordered horizontal reading lines with mean confidence."""
    items: List[Dict[str, Any]] = []
    for entry in detections or []:
        if not isinstance(entry, (list, tuple)) or len(entry) < 3:
            continue
        bbox, text, conf = entry[0], entry[1], entry[2]
        cleaned = str(text).strip()
        if not cleaned:
            continue
        xs = [float(pt[0]) for pt in bbox]
        ys = [float(pt[1]) for pt in bbox]
        y_min, y_max = min(ys), max(ys)
        items.append(
            {
                "text": cleaned,
                "conf": float(conf),
                "x_min": min(xs),
                "y_center": 0.5 * (y_min + y_max),
                "height": max(1.0, y_max - y_min),
            }
        )

    if not items:
        return []

    items.sort(key=lambda it: (it["y_center"], it["x_min"]))
    rows: List[List[Dict[str, Any]]] = []
    for it in items:
        placed = False
        if rows:
            last_row = rows[-1]
            row_y = sum(r["y_center"] for r in last_row) / len(last_row)
            row_h = max(r["height"] for r in last_row)
            tolerance = max(10.0, 0.55 * max(row_h, it["height"]))
            if abs(it["y_center"] - row_y) <= tolerance:
                last_row.append(it)
                placed = True
        if not placed:
            rows.append([it])

    lines_with_conf: List[Tuple[str, float]] = []
    for row in rows:
        row.sort(key=lambda it: it["x_min"])
        joined = " ".join(it["text"] for it in row).strip()
        mean_conf = sum(it["conf"] for it in row) / len(row)
        lines_with_conf.append((joined, round(mean_conf, 4)))
    return lines_with_conf


def _run_easyocr_on_preprocessed(preproc: Dict[str, Any], reader: Any) -> Tuple[List[Tuple[str, float]], Optional[float]]:
    """Run EasyOCR on CLAHE-enhanced image with adaptive-threshold fallback when weak."""
    raw_primary = reader.readtext(preproc["enhanced_gray"], detail=1, paragraph=False)
    lines_primary = _group_easyocr_results_into_lines(raw_primary)
    conf_primary = float(np.mean([c for _, c in lines_primary])) if lines_primary else 0.0
    alnum_primary = sum(ch.isalnum() for txt, _ in lines_primary for ch in txt)

    if alnum_primary >= 15 and conf_primary >= 0.62 and len(lines_primary) >= 2:
        return lines_primary, round(conf_primary, 4)

    raw_thresh = reader.readtext(preproc["thresholded"], detail=1, paragraph=False)
    lines_thresh = _group_easyocr_results_into_lines(raw_thresh)
    conf_thresh = float(np.mean([c for _, c in lines_thresh])) if lines_thresh else 0.0
    alnum_thresh = sum(ch.isalnum() for txt, _ in lines_thresh for ch in txt)

    if alnum_thresh > alnum_primary or (alnum_thresh == alnum_primary and conf_thresh > conf_primary):
        return lines_thresh, round(conf_thresh, 4) if lines_thresh else 0.0
    return lines_primary, round(conf_primary, 4) if lines_primary else 0.0


def extract_medical_document(file_bytes: bytes, filename: str, content_type: str = "") -> Dict[str, Any]:
    """Validate, preprocess, OCR-extract, parse, and analyze a medical document (PDF/PNG/JPG)."""
    doc_kind = validate_file_signature(file_bytes, filename=filename, content_type=content_type)
    warnings: List[str] = []
    all_lines_with_conf: List[Tuple[str, Optional[float]]] = []
    image_quality: Optional[Dict[str, Any]] = None
    preprocessing_steps: List[str] = []
    ocr_used = False
    ocr_available = True
    engine_used = "unknown"

    if doc_kind == "pdf":
        pdf_bundle = extract_pdf_pages(file_bytes)
        pdf_engine = pdf_bundle["pdf_engine"]
        engine_used = pdf_engine
        if pdf_bundle["truncated"]:
            warnings.append(
                f"PDF contains {pdf_bundle['total_pages']} pages; processed the first {len(pdf_bundle['pages'])} pages."
            )

        scanned_pages_present = False
        for page in pdf_bundle["pages"]:
            digital_text = page["digital_text"]
            if digital_text:
                for line in digital_text.splitlines():
                    if line.strip():
                        all_lines_with_conf.append((line.strip(), 1.0))
            if page["image_bytes"] is not None:
                scanned_pages_present = True
                preproc = preprocess_medical_image(page["image_bytes"])
                if image_quality is None:
                    image_quality = preproc["quality"]
                preprocessing_steps = preproc["preprocessing_steps"]
                warnings.extend(preproc["quality"]["warnings"])

                reader = _get_easyocr_reader()
                if reader is None:
                    ocr_available = False
                    warnings.append(
                        f"EasyOCR engine is unavailable for scanned PDF page {page['page_number']} ({_EASYOCR_IMPORT_ERROR})."
                    )
                else:
                    ocr_used = True
                    page_lines, _ = _run_easyocr_on_preprocessed(preproc, reader)
                    all_lines_with_conf.extend(page_lines)

        if scanned_pages_present and ocr_used:
            engine_used = f"{pdf_engine}+opencv+easyocr"
        elif scanned_pages_present and not ocr_available:
            engine_used = f"{pdf_engine}+opencv-only"

        if not all_lines_with_conf:
            warnings.append(
                "No embedded or OCR-readable text was extracted from this PDF. Verify if the document is blank or enter values manually."
            )
    else:
        preproc = preprocess_medical_image(file_bytes)
        image_quality = preproc["quality"]
        preprocessing_steps = preproc["preprocessing_steps"]
        warnings.extend(preproc["quality"]["warnings"])

        reader = _get_easyocr_reader()
        if reader is None:
            ocr_available = False
            engine_used = "opencv-preprocessing-only"
            warnings.append(
                f"EasyOCR engine is unavailable in this environment ({_EASYOCR_IMPORT_ERROR}). Please transcribe or verify manually."
            )
        else:
            ocr_used = True
            engine_used = "opencv+easyocr"
            page_lines, _ = _run_easyocr_on_preprocessed(preproc, reader)
            all_lines_with_conf.extend(page_lines)
            if not page_lines:
                warnings.append("No readable text detected by EasyOCR in the uploaded image.")

    raw_text = "\n".join(txt for txt, _ in all_lines_with_conf).strip()
    conf_vals = [float(c) for _, c in all_lines_with_conf if c is not None]
    avg_conf: Optional[float] = round(float(np.mean(conf_vals)), 4) if conf_vals else (0.0 if ocr_used else None)

    parsed = parse_medical_report(
        raw_text,
        line_confidences=[(txt, float(c)) for txt, c in all_lines_with_conf if c is not None] or None,
    )
    analysis = analyze_medical_parameters(parsed["tests"])

    combined_warnings: List[str] = []
    for w in [*warnings, *parsed["warnings"]]:
        if w and w not in combined_warnings:
            combined_warnings.append(w)

    return {
        "ocr_engine": engine_used,
        "ocr_available": ocr_available if doc_kind == "pdf" else EASYOCR_AVAILABLE,
        "document_type": parsed["document_type"],
        "panel_type": parsed["panel_type"],
        "report_date": parsed["report_date"],
        "patient_name": parsed["patient_name"],
        "patient_info": parsed["patient_info"],
        "lab_info": parsed["lab_info"],
        "raw_text": raw_text,
        "average_confidence": avg_conf,
        "low_confidence_warning": parsed["low_confidence_warning"],
        "image_quality": image_quality,
        "preprocessing_steps": preprocessing_steps,
        "tests": parsed["tests"],
        "structured_fields": parsed["structured_fields"],
        "validation_summary": parsed["validation_summary"],
        "analysis": analysis,
        "warnings": combined_warnings,
        "safety_disclaimer": OCR_SAFETY_DISCLAIMER,
    }
