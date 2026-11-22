import io

import numpy as np
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw

from app.main import app
from app.services.model_registry import model_registry


def test_health_endpoints_with_loaded_model():
    with TestClient(app) as client:
        for path in ("/health", "/api/v1/health"):
            response = client.get(path)
            assert response.status_code == 200
            body = response.json()
            assert body["status"] == "ok"
            assert body["service"] == "smart-health-triage-ml"
            assert body["model_loaded"] is True
            assert body["model_version"] == "2.1.0-bernoullinb_alpha0.1-60cls-179sym"
            assert "ocr_ready" in body


def test_model_info_and_metrics_endpoints():
    with TestClient(app) as client:
        info_res = client.get("/api/v1/model-info")
        assert info_res.status_code == 200
        info = info_res.json()
        assert info["num_classes"] == 60
        assert info["num_features"] == 179
        assert info["calibrated_probabilities"] is True
        assert len(info["specializations"]) == 12
        assert "logistic_regression_c2" in info["backup_models"]

        metrics_res = client.get("/api/v1/metrics")
        assert metrics_res.status_code == 200
        metrics = metrics_res.json()
        assert metrics["champion_model_name"] == "BernoulliNB_alpha0.1"
        assert metrics["champion_independent_test_metrics"]["accuracy"] > 0.90
        assert len(metrics["model_comparison_summary"]) >= 9


def test_predict_returns_ranked_conditions_uncertainty_and_features():
    with TestClient(app) as client:
        response = client.post(
            "/api/v1/predict",
            json={
                "symptoms": ["shortness_of_breath", "wheezing", "cough", "chest_tightness"],
                "top_k": 3,
            },
        )
        assert response.status_code == 200
        body = response.json()
        assert len(body["predictions"]) == 3
        assert body["predictions"][0]["rank"] == 1
        assert body["predictions"][0]["recommended_specialization"] == "Pulmonologist"
        assert body["calibrated_probabilities"] is True
        assert body["insufficient_information"] is False
        assert body["ood_detected"] is False
        assert len(body["contributing_features"]) >= 1
        assert "entropy_bits" in body["uncertainty"]
        assert "NOT a medical diagnosis" in body["safety_disclaimer"]


def test_predict_maps_synonyms_and_flags_insufficient_or_ood_inputs():
    with TestClient(app) as client:
        # Synonym mapping test
        res_syn = client.post(
            "/api/v1/predict",
            json={
                "symptoms": ["dry_cough", "runny_nose", "sore_throat", "fever", "unknown_symptom_xyz"],
                "top_k": 3,
            },
        )
        assert res_syn.status_code == 200
        syn_body = res_syn.json()
        assert "cough" in syn_body["matched_symptoms"]
        assert "coryza" in syn_body["matched_symptoms"]
        assert "unknown_symptom_xyz" in syn_body["unmatched_symptoms"]

        # Insufficient info (only 1 symptom) -> GP fallback
        res_low = client.post("/api/v1/predict", json={"symptoms": ["fever"], "top_k": 3})
        assert res_low.status_code == 200
        assert res_low.json()["insufficient_information"] is True
        assert res_low.json()["recommended_specialization"] == "General Physician"

        # Complete OOD (no known symptoms)
        res_ood = client.post(
            "/api/v1/predict",
            json={"symptoms": ["totally_made_up_symptom_1", "made_up_2"], "top_k": 3},
        )
        assert res_ood.status_code == 200
        assert res_ood.json()["ood_detected"] is True
        assert res_ood.json()["insufficient_information"] is True
        assert res_ood.json()["recommended_specialization"] == "General Physician"


def test_explain_endpoint_returns_local_and_global_attributions():
    with TestClient(app) as client:
        response = client.post(
            "/api/v1/explain",
            json={"symptoms": ["sharp_chest_pain", "shortness_of_breath", "sweating"], "top_k": 3},
        )
        assert response.status_code == 200
        body = response.json()
        assert len(body["condition_explanations"]) == 3
        assert len(body["condition_explanations"][0]["local_symptom_contributions"]) >= 1
        assert len(body["global_top_features"]) >= 10
        assert "do NOT demonstrate clinical or biological causation" in body["causation_disclaimer"]


def test_ocr_extract_endpoint_accepts_png_and_rejects_invalid_mime():
    with TestClient(app) as client:
        # Reject disallowed file type
        bad_res = client.post(
            "/api/v1/ocr/extract",
            files={"file": ("notes.txt", b"hemoglobin 14.2", "text/plain")},
        )
        assert bad_res.status_code == 400

        # Valid synthetic PNG lab image
        img = Image.new("RGB", (600, 180), color=(255, 255, 255))
        draw = ImageDraw.Draw(img)
        draw.text((20, 30), "Complete Blood Count", fill=(0, 0, 0))
        draw.text((20, 80), "Hemoglobin: 14.2 g/dL", fill=(0, 0, 0))
        buf = io.BytesIO()
        img.save(buf, format="PNG")

        ok_res = client.post(
            "/api/v1/ocr/extract",
            files={"file": ("lab_report.png", buf.getvalue(), "image/png")},
        )
        assert ok_res.status_code == 200
        body = ok_res.json()
        assert "safety_disclaimer" in body
        assert "never automatically trusted" in body["safety_disclaimer"]


def test_predict_returns_503_when_model_unloaded(monkeypatch):
    with TestClient(app) as client:
        monkeypatch.setattr(model_registry, "model", None)
        response = client.post(
            "/api/v1/predict",
            json={"symptoms": ["fever", "cough"], "top_k": 3},
        )
        assert response.status_code == 503


def test_predict_validates_empty_symptoms_with_422():
    with TestClient(app) as client:
        response = client.post("/api/v1/predict", json={"symptoms": []})
        assert response.status_code == 422
