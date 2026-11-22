from fastapi.testclient import TestClient

from app.main import app
from app.services.model_registry import model_registry


def test_health_endpoint_with_loaded_model():
    with TestClient(app) as client:
        response = client.get("/api/v1/health")
        assert response.status_code == 200
        body = response.json()
        assert body["status"] == "ok"
        assert body["service"] == "smart-health-triage-ml"
        assert body["model_loaded"] is True
        assert body["model_version"] == "2.0.0-bernoullinb_alpha0.1-60cls-179sym"
        assert body["ocr_ready"] is False


def test_predict_returns_ranked_conditions_and_specialist():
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
        assert "shortness_of_breath" in body["matched_symptoms"]
        assert "wheezing" in body["matched_symptoms"]
        assert body["unmatched_symptoms"] == []
        assert body["prediction_entropy_bits"] is not None


def test_predict_maps_frontend_and_historical_symptom_synonyms():
    with TestClient(app) as client:
        response = client.post(
            "/api/v1/predict",
            json={
                "symptoms": ["dry_cough", "runny_nose", "sore_throat", "fever", "unknown_symptom_xyz"],
                "top_k": 3,
            },
        )
        assert response.status_code == 200
        body = response.json()
        assert "cough" in body["matched_symptoms"]
        assert "coryza" in body["matched_symptoms"]
        assert "sore_throat" in body["matched_symptoms"]
        assert "fever" in body["matched_symptoms"]
        assert body["unmatched_symptoms"] == ["unknown_symptom_xyz"]


def test_predict_returns_503_when_model_unloaded(monkeypatch):
    with TestClient(app) as client:
        monkeypatch.setattr(model_registry, "model", None)
        response = client.post(
            "/api/v1/predict",
            json={"symptoms": ["fever", "cough"], "top_k": 3},
        )
        assert response.status_code == 503
        assert "Phase 5" in response.json()["detail"]


def test_predict_validates_empty_symptoms_with_422():
    with TestClient(app) as client:
        response = client.post("/api/v1/predict", json={"symptoms": []})
        assert response.status_code == 422
