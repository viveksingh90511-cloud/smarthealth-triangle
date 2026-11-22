"""Smart Health Triage FastAPI Microservice — Phase 1 Skeleton."""

import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routers import health, predict
from app.services.model_registry import model_registry


@asynccontextmanager
async def lifespan(_: FastAPI):
    model_registry.try_load()
    yield


app = FastAPI(
    title="Smart Health Triage ML & OCR Service",
    description=(
        "Python FastAPI microservice for symptom vectorization, Random Forest / Decision Tree "
        "classification (Phase 5), and EasyOCR medical document extraction (Phase 9)."
    ),
    version="1.0.0-phase1",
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


@app.get("/", tags=["Root"])
def root() -> dict:
    return {
        "service": "smart-health-triage-ml",
        "phase": 1,
        "docs": "/docs",
        "health": "/api/v1/health",
    }
