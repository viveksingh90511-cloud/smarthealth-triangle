# Smart Health Triage

**A MERN-Based Conversational AI System for Symptom Assessment and Specialist Recommendation**

> **Research & Educational Disclaimer:** Smart Health Triage is a final-year B.Tech CSE research prototype designed strictly for educational and pre-consultation decision-support demonstrations. It is **not** a clinically validated diagnostic tool and must never replace licensed medical professionals or local emergency services.

---

## Project Status

| Phase | Milestone | Status |
| :---: | :--- | :---: |
| **Phase 1** | Project setup, architecture roadmap, service skeletons, polished React + Tailwind UI, navigation, role dashboards & [deterministic mock triage chat engine](docs/TRIAGE_CONVERSATION_ENGINE.md) | **Completed** |
| **Phase 2** | Backend Express + MongoDB Atlas (Mongoose models), JWT auth, bcrypt, RBAC middleware & seed scripts | Upcoming |
| **Phase 3** | Multi-turn conversational AI triage engine (Gemini provider abstraction + structured JSON symptom extraction, EN + Hindi/Hinglish) | Planned |
| **Phase 4** | Deterministic rule-based Emergency Safety Engine (EN + Hindi/Hinglish red flags & test scenarios) | Planned |
| **Phase 5** | Python ML pipeline (dataset inspection, cleaning, RF & Decision Tree models, metrics, FastAPI `/predict`) | Planned |
| **Phase 6** | Safety-first Triage Decision Engine & Specialist Recommendation Engine | Planned |
| **Phase 7** | Doctor profiles, availability schedules & conflict-safe Appointment Booking system | Planned |
| **Phase 8** | Doctor Dashboard, AI-labelled Structured Patient Summaries & Consultation Notes | Planned |
| **Phase 9** | Medical Report Upload & Python EasyOCR + OpenCV verification pipeline | Planned |
| **Phase 10** | Full integration, security hardening, end-to-end tests & deployment preparation | Planned |

---

## Architecture Overview

Smart Health Triage uses a decoupled **three-service architecture** so secret credentials (MongoDB URI, JWT signing key, Gemini API key) never touch the browser:

```mermaid
flowchart LR
    UI["Frontend<br/>React + Vite + Tailwind<br/>Port 5173"] -->|Axios REST + JWT| API["Backend<br/>Node.js + Express<br/>Port 5000"]
    API -->|Mongoose ODM| DB[("MongoDB Atlas")]
    API -->|Provider Abstraction| LLM["Gemini API<br/>(Phase 3)"]
    API -->|REST JSON| ML["ML & OCR Service<br/>Python + FastAPI<br/>Port 8000"]
    API -->|Deterministic Check| SAFE["Rule-Based Safety Engine<br/>(Phase 4)"]
```

See [docs/ARCHITECTURE_AND_ROADMAP.md](docs/ARCHITECTURE_AND_ROADMAP.md) for the full system blueprint, database schema plan (11 Mongoose models), RBAC matrix, and phase breakdown.

---

## Folder Structure

```text
Smart-Health-Triage/
├── frontend/                     # React + Vite + Tailwind CSS + Router + Recharts
│   ├── src/
│   │   ├── api/                  # Axios HTTP client (ready for Phase 2 backend)
│   │   ├── components/
│   │   │   ├── layout/           # PublicLayout, DashboardLayout, Sidebar, Topbar
│   │   │   └── ui/               # Reusable Button, Card, Badge, Modal, Skeleton, Toast, etc.
│   │   ├── context/              # AuthContext (Phase 1 preview switcher) & ToastContext
│   │   ├── mocks/                # Clearly separated Phase 1 frontend-only mock fixtures
│   │   ├── pages/
│   │   │   ├── public/           # Landing, About, Login, Register
│   │   │   ├── patient/          # Dashboard, New Triage, Chat, Results, Doctors, Booking, Appointments, Reports, Profile, Settings
│   │   │   ├── doctor/           # Dashboard, Appointments, Patient Summary, Availability, Profile, Notes
│   │   │   └── admin/            # Dashboard, Users, Doctor Verification, Appointments, Specializations
│   │   └── tests/                # Vitest + React Testing Library suite
│   ├── .env.example
│   ├── Dockerfile
│   └── package.json
│
├── backend/                      # Node.js + Express REST API skeleton (Phase 2+ full MERN)
│   ├── src/
│   │   ├── config/               # Environment & MongoDB connection placeholder
│   │   ├── middleware/           # Error handler, 404, future auth/RBAC/validation
│   │   ├── models/               # Mongoose schema blueprint (Phase 2)
│   │   ├── routes/               # /api/health (live) + 501 phase-tagged module stubs
│   │   └── services/             # ML health client + AI/Safety/Triage/OCR service placeholders
│   ├── tests/                    # Automated API tests (Node test + Supertest)
│   ├── .env.example
│   ├── Dockerfile
│   └── package.json
│
├── ml-service/                   # Python + FastAPI ML & OCR microservice skeleton
│   ├── app/
│   │   ├── routers/              # /api/v1/health (live) & /api/v1/predict (Phase 5 stub)
│   │   ├── schemas/              # Pydantic v2 input/output contracts
│   │   ├── services/             # Model registry (honest unloaded state until real dataset training)
│   │   └── training/             # Phase 5 training pipeline documentation & placeholder
│   ├── data/                     # Dataset placement guide (~4,920 rows / 132 symptoms / 41 classes)
│   ├── ocr/                      # Phase 9 EasyOCR + OpenCV module guide
│   ├── tests/                    # Pytest + FastAPI TestClient verification suite
│   ├── requirements.txt
│   ├── .env.example
│   └── Dockerfile
│
├── docs/
│   ├── ARCHITECTURE_AND_ROADMAP.md
│   ├── API-documentation.md
│   └── research-paper.pdf
│
├── .env.example
├── .gitignore
├── docker-compose.yml
└── README.md
```

---

## Quick Start (Local Development — Phase 1)

### 1. Frontend (`frontend/`)
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
Open **http://localhost:5173** in your browser.
In Phase 1, you can explore **Public**, **Patient**, **Doctor**, and **Admin** portals using the clearly labelled **Phase 1 Preview Role Switcher** on the Login page or header.

### 2. Backend (`backend/`)
```bash
cd backend
cp .env.example .env
npm install
npm run dev
```
Health check: **http://localhost:5000/api/health**

### 3. ML Service (`ml-service/`)
```bash
cd ml-service
cp .env.example .env
python -m venv .venv

# Windows (PowerShell)
.\.venv\Scripts\pip install -r requirements.txt
.\.venv\Scripts\python -m uvicorn app.main:app --reload --port 8000

# macOS / Linux
.venv/bin/pip install -r requirements.txt
.venv/bin/python -m uvicorn app.main:app --reload --port 8000
```
OpenAPI Swagger UI: **http://localhost:8000/docs**

---

## Running Tests

```bash
# Frontend (Vitest + React Testing Library)
cd frontend && npm test

# Backend (Supertest + Node test runner)
cd backend && npm test

# ML Service (Pytest — use python -m pytest on Windows if Application Control blocks pytest.exe)
cd ml-service && .\.venv\Scripts\python -m pytest -v
```

---

## Documentation

- [Architecture & 10-Phase Roadmap](docs/ARCHITECTURE_AND_ROADMAP.md)
- [Authentication & Email/SMS Provider Setup Guide](docs/AUTH_SETUP_GUIDE.md)
- [Triage Conversation Engine Guide](docs/TRIAGE_CONVERSATION_ENGINE.md)
- [REST API Documentation](docs/API-documentation.md)
- [Research Paper (PDF)](docs/research-paper.pdf)
