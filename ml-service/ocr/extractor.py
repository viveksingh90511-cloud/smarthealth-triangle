"""Medical Report OCR Orchestrator (PyMuPDF + OpenCV + EasyOCR / Tesseract + Analysis).

Integrates:
1. File validation (magic-byte + MIME/extension checks for PDF, PNG, JPG/JPEG).
2. PyMuPDF digital PDF extraction + scanned PDF page rendering.
3. OpenCV preprocessing (quality/blur analysis, resize, grayscale, deskewing,
   denoising, CLAHE contrast enhancement, adaptive thresholding).
4. Primary EasyOCR text extraction with spatial row grouping & dual-pass fallback,
   and lightweight Tesseract OCR fallback for memory-constrained production containers.
5. Structured non-fabricated lab parsing & validation (`ocr/parser.py`).
6. Plain-language medical report interpretation (`ocr/analyzer.py`).

Safety Policy:
- Automated OCR extraction is NEVER automatically trusted as a medical truth.
- Reference ranges are NEVER invented when omitted from the uploaded document.
- Unverified OCR extractions NEVER enter the ML prediction pipeline directly.
"""

from __future__ import annotations

import shutil
from typing import Any, Dict, List, Optional, Tuple

import numpy as np

from ocr.analyzer import analyze_medical_parameters
from ocr.medical_nlp import enrich_parsed_report
from ocr.parser import parse_medical_report
from ocr.validation_service import validate_extracted_report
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
_TESSERACT_IMPORT_ERROR: Optional[str] = None

try:
    import easyocr  # type: ignore

    EASYOCR_AVAILABLE = True
except Exception as exc:  # pragma: no cover - environment-specific guard
    easyocr = None
    EASYOCR_AVAILABLE = False
    _EASYOCR_IMPORT_ERROR = f"{type(exc).__name__}: {exc}"

try:
    import pytesseract  # type: ignore

    if shutil.which("tesseract") is not None:
        TESSERACT_AVAILABLE = True
    else:
        TESSERACT_AVAILABLE = False
        _TESSERACT_IMPORT_ERROR = "tesseract binary not found in PATH"
except Exception as exc:  # pragma: no cover - environment-specific guard
    pytesseract = None
    TESSERACT_AVAILABLE = False
    _TESSERACT_IMPORT_ERROR = f"{type(exc).__name__}: {exc}"


def get_ocr_status() -> Dict[str, Any]:
    """Report actual runtime OCR and PDF engine availability honestly."""
    pdf_part = "pymupdf" if PYMUPDF_AVAILABLE else "pypdf"
    if EASYOCR_AVAILABLE:
        engine = f"{pdf_part}+opencv+easyocr"
    elif TESSERACT_AVAILABLE:
        engine = f"{pdf_part}+opencv+tesseract"
    else:
        engine = (
            f"{pdf_part}+opencv (ocr unavailable: easyocr={_EASYOCR_IMPORT_ERROR}; "
            f"tesseract={_TESSERACT_IMPORT_ERROR})"
        )
    return {
        "ocr_ready": bool(EASYOCR_AVAILABLE or TESSERACT_AVAILABLE),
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


def _group_word_boxes_into_lines(items: List[Dict[str, Any]]) -> List[Tuple[str, float]]:
    """Group bounding-boxed word detections into ordered horizontal reading lines."""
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
            tolerance = max(6.0, 0.45 * max(row_h, it["height"]))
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
    return _group_word_boxes_into_lines(items)


def _group_tesseract_data_into_lines(data: Dict[str, Any]) -> List[Tuple[str, float]]:
    """Group pytesseract image_to_data words into horizontal reading lines with mean confidence [0, 1]."""
    texts = data.get("text") or []
    confs = data.get("conf") or []
    lefts = data.get("left") or []
    tops = data.get("top") or []
    heights = data.get("height") or []

    items: List[Dict[str, Any]] = []
    for idx, raw_text in enumerate(texts):
        cleaned = str(raw_text).strip()
        if not cleaned:
            continue
        try:
            raw_conf = float(confs[idx]) if idx < len(confs) else -1.0
        except (TypeError, ValueError):
            raw_conf = -1.0
        if raw_conf < 0.0:
            continue
        top = float(tops[idx]) if idx < len(tops) else 0.0
        height = max(1.0, float(heights[idx]) if idx < len(heights) else 10.0)
        left = float(lefts[idx]) if idx < len(lefts) else 0.0
        items.append(
            {
                "text": cleaned,
                "conf": max(0.0, min(1.0, raw_conf / 100.0)),
                "x_min": left,
                "y_center": top + (0.5 * height),
                "height": height,
            }
        )
    return _group_word_boxes_into_lines(items)


EASYOCR_TABLE_KWARGS: Dict[str, Any] = {
    "detail": 1,
    "paragraph": False,
    "min_size": 6,
    "text_threshold": 0.55,
    "low_text": 0.30,
    "link_threshold": 0.30,
    "mag_ratio": 1.5,
    "width_ths": 0.35,
    "contrast_ths": 0.05,
}


def _score_lines(lines: List[Tuple[str, float]]) -> Tuple[int, float, int]:
    """Score extracted lines prioritizing parsed clinical tests, alphanumeric length, and confidence."""
    if not lines:
        return 0, 0.0, 0
    raw_text = "\n".join(txt for txt, _ in lines)
    parsed = parse_medical_report(raw_text)
    parsed_tests = len(parsed.get("tests") or [])
    mean_conf = float(np.mean([c for _, c in lines]))
    alnum = sum(ch.isalnum() for txt, _ in lines for ch in txt)
    score = (parsed_tests * 1000) + alnum + int(mean_conf * 100)
    return score, mean_conf, parsed_tests


def _run_easyocr_on_preprocessed(preproc: Dict[str, Any], reader: Any) -> Tuple[List[Tuple[str, float]], Optional[float]]:
    """Run tuned EasyOCR across unsharp, CLAHE, and thresholded variants, selecting best lab extraction."""
    primary_img = preproc.get("upscaled_sharp", preproc["enhanced_gray"])
    raw_primary = reader.readtext(primary_img, **EASYOCR_TABLE_KWARGS)
    lines_primary = _group_easyocr_results_into_lines(raw_primary)
    score_primary, conf_primary, tests_primary = _score_lines(lines_primary)

    if tests_primary >= 3 and conf_primary >= 0.62:
        return lines_primary, round(conf_primary, 4)

    candidates: List[Tuple[List[Tuple[str, float]], float, int]] = [
        (lines_primary, conf_primary, score_primary),
    ]

    for key in ("enhanced_gray", "thresholded"):
        img = preproc.get(key)
        if img is None:
            continue
        raw_cand = reader.readtext(img, **EASYOCR_TABLE_KWARGS)
        lines_cand = _group_easyocr_results_into_lines(raw_cand)
        score_cand, conf_cand, _ = _score_lines(lines_cand)
        candidates.append((lines_cand, conf_cand, score_cand))

    best_lines, best_conf, _ = max(candidates, key=lambda item: item[2])
    return best_lines, round(best_conf, 4) if best_lines else 0.0


def _run_tesseract_on_preprocessed(preproc: Dict[str, Any]) -> Tuple[List[Tuple[str, float]], Optional[float]]:
    """Run lightweight Tesseract OCR on CLAHE-enhanced image with psm-4 and thresholded fallbacks."""
    if not TESSERACT_AVAILABLE or pytesseract is None:
        return [], None

    def _pass(img: np.ndarray, config: str) -> Tuple[List[Tuple[str, float]], float, int]:
        data = pytesseract.image_to_data(
            img,
            lang="eng",
            config=config,
            output_type=pytesseract.Output.DICT,
        )
        lines = _group_tesseract_data_into_lines(data)
        conf = float(np.mean([c for _, c in lines])) if lines else 0.0
        alnum = sum(ch.isalnum() for txt, _ in lines for ch in txt)
        return lines, conf, alnum

    best_lines, best_conf, best_alnum = _pass(preproc["enhanced_gray"], "--oem 3 --psm 6")
    if best_alnum >= 25 and best_conf >= 0.62 and len(best_lines) >= 2:
        return best_lines, round(best_conf, 4)

    candidates = [
        _pass(preproc["thresholded"], "--oem 3 --psm 6"),
        _pass(preproc["enhanced_gray"], "--oem 3 --psm 4"),
    ]
    for cand_lines, cand_conf, cand_alnum in candidates:
        if cand_alnum > best_alnum or (cand_alnum == best_alnum and cand_conf > best_conf):
            best_lines, best_conf, best_alnum = cand_lines, cand_conf, cand_alnum

    return best_lines, round(best_conf, 4) if best_lines else 0.0


def _extract_lines_with_available_ocr(preproc: Dict[str, Any]) -> Tuple[List[Tuple[str, float]], Optional[str]]:
    """Run EasyOCR when installed, otherwise fall back cleanly to Tesseract OCR."""
    reader = _get_easyocr_reader()
    if reader is not None:
        page_lines, _ = _run_easyocr_on_preprocessed(preproc, reader)
        return page_lines, "easyocr"

    if TESSERACT_AVAILABLE:
        page_lines, _ = _run_tesseract_on_preprocessed(preproc)
        return page_lines, "tesseract"

    return [], None


def extract_medical_document(file_bytes: bytes, filename: str, content_type: str = "") -> Dict[str, Any]:
    """Validate, preprocess, OCR-extract, parse, and analyze a medical document (PDF/PNG/JPG)."""
    doc_kind = validate_file_signature(file_bytes, filename=filename, content_type=content_type)
    warnings: List[str] = []
    all_lines_with_conf: List[Tuple[str, Optional[float]]] = []
    image_quality: Optional[Dict[str, Any]] = None
    preprocessing_steps: List[str] = []
    ocr_used = False
    ocr_available = True
    ocr_backend_used: Optional[str] = None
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

                page_lines, backend_name = _extract_lines_with_available_ocr(preproc)
                if backend_name is None:
                    ocr_available = False
                    warnings.append(
                        f"No OCR engine available for scanned PDF page {page['page_number']} "
                        f"(easyocr={_EASYOCR_IMPORT_ERROR}; tesseract={_TESSERACT_IMPORT_ERROR})."
                    )
                else:
                    ocr_used = True
                    ocr_backend_used = backend_name
                    all_lines_with_conf.extend(page_lines)

        if scanned_pages_present and ocr_used and ocr_backend_used:
            engine_used = f"{pdf_engine}+opencv+{ocr_backend_used}"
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

        page_lines, backend_name = _extract_lines_with_available_ocr(preproc)
        if backend_name is None:
            ocr_available = False
            engine_used = "opencv-preprocessing-only"
            warnings.append(
                "No OCR engine is available in this environment. Please transcribe or verify manually."
            )
        else:
            ocr_used = True
            ocr_backend_used = backend_name
            engine_used = f"opencv+{backend_name}"
            all_lines_with_conf.extend(page_lines)
            if not page_lines:
                warnings.append(
                    f"No readable text detected by {backend_name} in the uploaded image."
                )

    raw_text = "\n".join(txt for txt, _ in all_lines_with_conf).strip()
    conf_vals = [float(c) for _, c in all_lines_with_conf if c is not None]
    avg_conf: Optional[float] = round(float(np.mean(conf_vals)), 4) if conf_vals else (0.0 if ocr_used else None)

    parsed = parse_medical_report(
        raw_text,
        line_confidences=[(txt, float(c)) for txt, c in all_lines_with_conf if c is not None] or None,
    )
    parsed = enrich_parsed_report(parsed, raw_text)
    verification = validate_extracted_report(parsed["tests"], ocr_confidence=avg_conf)
    analysis = analyze_medical_parameters(parsed["tests"])

    combined_warnings: List[str] = []
    for w in [*warnings, *parsed["warnings"], *verification["warnings"]]:
        if w and w not in combined_warnings:
            combined_warnings.append(w)

    return {
        "ocr_engine": engine_used,
        "ocr_available": ocr_available if doc_kind == "pdf" else bool(EASYOCR_AVAILABLE or TESSERACT_AVAILABLE),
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
