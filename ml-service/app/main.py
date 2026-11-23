"""Smart Health Triage FastAPI ML & OCR Microservice."""

import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routers import health, ocr, predict
from app.services.model_registry import model_registry


@asynccontextmanager
async def lifespan(_: FastAPI):
    model_registry.try_load()
    yield


app = FastAPI(
    title="Smart Health Triage ML & OCR Service",
    description=(
        "Python FastAPI microservice for symptom canonicalization, calibrated 60-disease ML prediction, "
        "local/global explainability, OOD detection, and OpenCV + EasyOCR medical document extraction."
    ),
    version="2.1.0",
    lifespan=lifespan,
)

raw_origins = os.getenv("CORS_ORIGINS", "http://localhost:5000")
origins = [o.strip() for o in raw_origins.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(predict.router)
app.include_router(ocr.router)


@app.get("/", tags=["Root"])
def root() -> dict:
    return {
        "service": "smart-health-triage-ml",
        "version": "2.1.0",
        "docs": "/docs",
        "health": "/api/v1/health",
        "predict": "/api/v1/predict",
        "explain": "/api/v1/explain",
        "ocr": "/api/v1/ocr/extract",
        "ocr_upload": "/api/ocr/upload",
        "ocr_analyze": "/api/ocr/analyze",
        "ocr_confirm": "/api/ocr/confirm",
    }
