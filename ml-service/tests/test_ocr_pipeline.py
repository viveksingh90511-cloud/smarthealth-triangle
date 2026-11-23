"""Comprehensive pytest coverage for OpenCV + PyMuPDF + EasyOCR + Analysis + Verified ML Bridge."""

from __future__ import annotations

import io
import math

import cv2
import numpy as np
import pymupdf
from fastapi.testclient import TestClient

from app.main import app
from ocr.analyzer import analyze_medical_parameters
from ocr.ml_bridge import integrate_verified_ocr_with_ml
from ocr.parser import parse_medical_report
from ocr.preprocessing import assess_image_quality, preprocess_medical_image


def _render_report_png(lines: list[str], rotate_deg: float = 0.0, blur_ksize: int = 0) -> bytes:
    """Create a realistic high-resolution lab report PNG image via OpenCV."""
    height = max(280, 90 + len(lines) * 62)
    width = 1050
    img = np.full((height, width, 3), 255, dtype=np.uint8)

    y = 65
    for line in lines:
        cv2.putText(
            img,
            line,
            (40, y),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.95,
            (15, 15, 15),
            2,
            cv2.LINE_AA,
        )
        y += 60

    if abs(rotate_deg) > 0.1:
        center = (width / 2.0, height / 2.0)
        mat = cv2.getRotationMatrix2D(center, rotate_deg, 1.0)
        img = cv2.warpAffine(
            img,
            mat,
            (width, height),
            flags=cv2.INTER_CUBIC,
            borderMode=cv2.BORDER_CONSTANT,
            borderValue=(255, 255, 255),
        )

    if blur_ksize >= 3:
        img = cv2.GaussianBlur(img, (blur_ksize, blur_ksize), sigmaX=4.5)

    ok, enc = cv2.imencode(".png", img)
    assert ok
    return enc.tobytes()


def test_cbc_png_easyocr_extraction_never_invents_missing_reference_ranges():
    png_bytes = _render_report_png(
        [
            "Patient Name: Rahul",
            "Report Date: 2026-11-20",
            "Hemoglobin: 10.5 g/dL",
            "WBC: 8500 cells/cumm",
            "Platelets: 250000 cells/cumm",
            "Glucose: 140 mg/dL",
        ]
    )

    with TestClient(app) as client:
        res = client.post(
            "/api/ocr/upload",
            files={"file": ("cbc_rahul.png", png_bytes, "image/png")},
        )
        assert res.status_code == 200
        body = res.json()
        assert body["ocr_available"] is True
        assert "easyocr" in body["ocr_engine"]
        assert body["document_type"] == "LAB_REPORT"
        assert body["panel_type"] in {"CBC", "COMPREHENSIVE_LAB"}
        assert body["patient_name"] and "rahul" in body["patient_name"].lower()
        assert len(body["tests"]) >= 3

        by_canon = {t["canonical_name"]: t for t in body["tests"]}
        assert "hemoglobin" in by_canon
        assert math.isclose(float(by_canon["hemoglobin"]["value"]), 10.5, rel_tol=0.05)

        # Strict no-invention rule: omitted reference ranges stay None with needs_reference_range status
        for t in body["tests"]:
            assert t["reference_range"] is None
            assert t["status"] == "needs_reference_range"


def test_printed_reference_ranges_drive_non_diagnostic_interpretation():
    raw_text = (
        "City Pathology Diagnostics\n"
        "Patient Name: Priya\n"
        "Report Date: 2026-11-20\n"
        "Hemoglobin: 10.5 g/dL (Ref: 13.0 - 17.0)\n"
        "WBC: 8500 cells/cumm (4000 - 11000)\n"
        "Glucose: 140 mg/dL (70 - 100)\n"
    )
    parsed = parse_medical_report(raw_text)
    analysis = analyze_medical_parameters(parsed["tests"])

    assert analysis["summary_counts"]["low"] == 1
    assert analysis["summary_counts"]["normal"] == 1
    assert analysis["summary_counts"]["high"] == 1
    assert len(analysis["abnormal_findings"]) == 2
    assert "NOT a medical diagnosis" in analysis["clinical_disclaimer"]

    statuses = {t["canonical_name"]: t["status"] for t in analysis["analyzed_tests"]}
    assert statuses["hemoglobin"] == "low"
    assert statuses["wbc"] == "normal"
    assert statuses["blood_glucose"] == "high"


def test_pymupdf_handles_both_digital_pdf_and_scanned_image_pdf():
    # 1. Digital PDF covering LFT, KFT, Lipid, Thyroid, Vitamins
    digital_doc = pymupdf.open()
    page = digital_doc.new_page()
    y = 60
    for line in [
        "Patient Name: Ananya Verma",
        "Report Date: 2026-11-19",
        "Total Bilirubin: 1.9 mg/dL (0.2 - 1.2)",
        "ALT (SGPT): 68 U/L (7 - 56)",
        "Serum Creatinine: 1.1 mg/dL (0.6 - 1.3)",
        "Total Cholesterol: 228 mg/dL (< 200)",
        "TSH: 6.4 uIU/mL (0.4 - 4.0)",
        "Vitamin D: 18 ng/mL (30 - 100)",
        "Vitamin B12: 240 pg/mL (200 - 900)",
    ]:
        page.insert_text((50, y), line, fontsize=12)
        y += 26
    digital_bytes = digital_doc.tobytes()
    digital_doc.close()

    # 2. Scanned image-only PDF (zero embedded text stream)
    scanned_png = _render_report_png(
        [
            "Patient Name: Kabir",
            "Hemoglobin: 13.8 g/dL",
            "TSH: 5.8 uIU/mL",
        ]
    )
    scanned_doc = pymupdf.open()
    spage = scanned_doc.new_page()
    spage.insert_image(pymupdf.Rect(30, 30, 560, 260), stream=scanned_png)
    scanned_bytes = scanned_doc.tobytes()
    scanned_doc.close()

    with TestClient(app) as client:
        res_dig = client.post(
            "/api/ocr/upload",
            files={"file": ("comprehensive.pdf", digital_bytes, "application/pdf")},
        )
        assert res_dig.status_code == 200
        dig_body = res_dig.json()
        assert "pymupdf" in dig_body["ocr_engine"]
        assert dig_body["panel_type"] == "COMPREHENSIVE_LAB"
        assert dig_body["analysis"]["summary_counts"]["high"] >= 3
        assert dig_body["analysis"]["summary_counts"]["low"] >= 1

        res_scan = client.post(
            "/api/ocr/upload",
            files={"file": ("scanned_lab.pdf", scanned_bytes, "application/pdf")},
        )
        assert res_scan.status_code == 200
        scan_body = res_scan.json()
        assert "pymupdf+opencv+easyocr" in scan_body["ocr_engine"]
        assert "hemoglobin" in scan_body["raw_text"].lower() or len(scan_body["tests"]) >= 1


def test_opencv_blur_detection_and_deskew_correction():
    tilted_png = _render_report_png(
        [
            "Complete Blood Count",
            "Hemoglobin: 12.4 g/dL",
            "WBC: 7200 cells/cumm",
            "Platelets: 220000 cells/cumm",
        ],
        rotate_deg=7.0,
    )
    preproc_tilted = preprocess_medical_image(tilted_png)
    assert preproc_tilted["deskew_applied"] is True
    assert abs(preproc_tilted["skew_angle_deg"]) > 1.0

    blurry_png = _render_report_png(
        [
            "Hemoglobin: 11.2 g/dL",
            "Glucose: 118 mg/dL",
        ],
        blur_ksize=19,
    )
    arr = np.frombuffer(blurry_png, dtype=np.uint8)
    bgr = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    quality = assess_image_quality(bgr)
    assert quality["is_blurry"] is True
    assert quality["is_low_quality"] is True
    assert len(quality["warnings"]) >= 1


def test_parser_accuracy_duplicates_malformed_numbers_and_low_confidence():
    line_conf = [
        ("Hemoglobin: 11.4 g/dL", 0.91),
        ("Hemoglobin: 11.4 g/dL", 0.89),  # duplicate
        ("WBC: 8..5 cells/cumm", 0.58),   # malformed + low confidence
        ("Platelets: 250000 apples", 0.85),  # unexpected unit
    ]
    parsed = parse_medical_report("\n".join(txt for txt, _ in line_conf), line_confidences=line_conf)

    assert parsed["low_confidence_warning"] is True
    assert "Hemoglobin" in parsed["validation_summary"]["duplicate_tests"]
    assert parsed["validation_summary"]["malformed_number_count"] == 1
    assert parsed["validation_summary"]["unit_issue_count"] >= 1
    assert any(t["status"] == "unreadable" for t in parsed["tests"])


def test_ml_integration_gate_unit_normalization_and_confidence_separation():
    sample_tests = [
        {"canonical_name": "hemoglobin", "test_name": "Hemoglobin", "value": 9.8, "unit": "g/dL", "reference_range": "13.0 - 17.0"},
        {"canonical_name": "fasting_glucose", "test_name": "Fasting Blood Glucose", "value": 7.8, "unit": "mmol/L", "reference_range": "3.9 - 5.5"},
        {"canonical_name": "platelets", "test_name": "Platelets", "value": 2.4, "unit": "lakh/uL", "reference_range": "1.5 - 4.5"},
    ]

    with TestClient(app) as client:
        # 1. Unverified OCR values MUST be blocked from ML pipeline
        blocked = client.post(
            "/api/ocr/analyze",
            json={
                "tests": sample_tests,
                "is_verified": False,
                "ocr_confidence": 0.83,
                "symptoms": ["fatigue", "dizziness"],
            },
        )
        assert blocked.status_code == 200
        blocked_ml = blocked.json()["ml_integration"]
        assert blocked_ml["verified_gate_passed"] is False
        assert blocked_ml["ml_model_invoked"] is False

        # 2. Verified values without symptoms normalize units cleanly & DO NOT fabricate symptom features
        no_sym = client.post(
            "/api/ocr/confirm",
            json={"tests": sample_tests, "ocr_confidence": 0.88},
        )
        assert no_sym.status_code == 200
        no_sym_ml = no_sym.json()["ml_integration"]
        assert no_sym_ml["verified_gate_passed"] is True
        assert no_sym_ml["ml_model_invoked"] is False
        assert math.isclose(no_sym_ml["numeric_feature_vector"]["lab_fasting_glucose_mg_dl"], 140.542, rel_tol=0.01)
        assert no_sym_ml["numeric_feature_vector"]["lab_platelets_cells_ul"] == 240000.0
        assert len(no_sym_ml["missing_lab_features"]) > 15
        assert no_sym_ml["ocr_confidence_summary"]["average_ocr_confidence"] == 0.88
        assert no_sym_ml["ml_confidence_summary"]["ml_model_invoked"] is False

        # 3. Verified values WITH symptoms invoke BernoulliNB while keeping confidences strictly separate
        with_sym = client.post(
            "/api/ocr/confirm",
            json={
                "tests": sample_tests,
                "ocr_confidence": 0.69,
                "symptoms": ["fatigue", "dizziness", "shortness_of_breath"],
            },
        )
        assert with_sym.status_code == 200
        wml = with_sym.json()["ml_integration"]
        assert wml["ml_model_invoked"] is True
        assert wml["ocr_confidence_summary"]["average_ocr_confidence"] == 0.69
        assert wml["ocr_confidence_summary"]["low_confidence_flag"] is True
        assert wml["ml_confidence_summary"]["ml_model_invoked"] is True
        assert wml["ml_confidence_summary"]["model_name"] == "BernoulliNB_alpha0.1"
        assert len(wml["ml_predictions"]["predictions"]) >= 1


def test_ocr_error_handling_corrupted_disguised_empty_blank_and_oversized():
    blank_img = np.full((300, 600, 3), 255, dtype=np.uint8)
    ok_blank, enc_blank = cv2.imencode(".png", blank_img)
    assert ok_blank

    with TestClient(app) as client:
        # Unsupported file type
        assert client.post(
            "/api/ocr/upload",
            files={"file": ("script.sh", b"#!/bin/sh", "application/x-sh")},
        ).status_code == 400

        # Disguised PDF (plain text renamed to .pdf)
        assert client.post(
            "/api/ocr/upload",
            files={"file": ("fake.pdf", b"not actually a pdf", "application/pdf")},
        ).status_code == 400

        # Corrupted PDF with %PDF header
        assert client.post(
            "/api/ocr/upload",
            files={"file": ("corrupt.pdf", b"%PDF-1.4\n%%corrupted_stream_data", "application/pdf")},
        ).status_code == 400

        # Corrupted PNG image
        assert client.post(
            "/api/ocr/upload",
            files={"file": ("corrupt.png", b"\x89PNG\r\n\x1a\ncorrupt", "image/png")},
        ).status_code == 400

        # Empty file
        assert client.post(
            "/api/ocr/upload",
            files={"file": ("empty.png", b"", "image/png")},
        ).status_code == 400

        # Oversized > 5 MB file
        assert client.post(
            "/api/ocr/upload",
            files={"file": ("huge.png", b"\x89PNG\r\n\x1a\n" + (b"0" * (5 * 1024 * 1024 + 64)), "image/png")},
        ).status_code == 413

        # Empty/blank white image handled safely
        res_blank = client.post(
            "/api/ocr/upload",
            files={"file": ("blank.png", enc_blank.tobytes(), "image/png")},
        )
        assert res_blank.status_code == 200
        assert res_blank.json()["tests"] == []
        assert len(res_blank.json()["warnings"]) >= 1
