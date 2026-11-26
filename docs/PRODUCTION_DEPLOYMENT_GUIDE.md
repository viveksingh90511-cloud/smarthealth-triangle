# Smart Health Triage — Free Production Deployment Guide

Deploy the full Smart Health Triage stack (**React Frontend + Express Backend + FastAPI ML/OCR Service + MongoDB Atlas**) in production at **\$0 cost**.

---

## Architecture in Production

| Component | Recommended Free Host | Purpose |
| :--- | :--- | :--- |
| **Database** | **MongoDB Atlas (Free M0)** | Persistent users, triage chats, appointments, OCR reports |
| **Backend API (`backend/`)** | **Render Web Service (Free)** | JWT Auth, RBAC, Gemini AI, Safety Engine, Appointment Locking |
| **ML & OCR (`ml-service/`)** | **Render Docker Service (Free)** | Calibrated Disease Classifier + OpenCV/PyMuPDF Engine |
| **Frontend (`frontend/`)** | **Vercel (Free)** | React + Vite + Tailwind SPA with `frontend/vercel.json` routing |

---

## Step 1 — Free MongoDB Atlas M0 Cluster

1. Create a free **M0** cluster on [MongoDB Atlas](https://www.mongodb.com/cloud/atlas).
2. Add a database user with Read/Write access.
3. Under **Network Access**, allow `0.0.0.0/0` (required for cloud hosts like Render).
4. Copy the connection string (`MONGODB_URI`):
   ```text
   mongodb+srv://<db_user>:<db_password>@<cluster>.mongodb.net/smart-health-triage?retryWrites=true&w=majority
   ```

---

## Step 2 — Deploy Backend + ML Service on Render (Free Blueprint)

This repository includes a ready-to-use [`render.yaml`](../render.yaml) Blueprint.

1. Push this repository to GitHub.
2. Open [Render Dashboard](https://dashboard.render.com) -> **New +** -> **Blueprint**.
3. Select this repository. Render creates both `smart-health-triage-ml` and `smart-health-triage-backend` using free plans.
4. Set the required secret/environment values on **`smart-health-triage-backend`**:
   - `MONGODB_URI`: your MongoDB Atlas URI
   - `ML_SERVICE_URL`: `https://<your-ml-service>.onrender.com`
   - `GEMINI_API_KEY`: optional Gemini API key from Google AI Studio
   - `COOKIE_SAME_SITE`: `none` *(pre-set in `render.yaml` so refresh cookies work across Vercel + Render HTTPS origins)*
   - `FRONTEND_URL` & `CORS_ORIGIN`: your Vercel production URL (added after Step 3)

---

## Step 3 — Deploy Frontend on Vercel (Free)

`frontend/vercel.json` is already configured for SPA client-side routes.

1. Open [Vercel Dashboard](https://vercel.com/new) -> Import your GitHub repository (or run `vercel --prod --build-env VITE_API_BASE_URL=https://<your-backend>.onrender.com/api` inside `frontend/`).
2. Set **Root Directory** to `frontend` and **Framework Preset** to `Vite`.
3. Add Environment Variable:
   - `VITE_API_BASE_URL` = `https://<your-backend-service>.onrender.com/api`
4. Deploy and copy your `https://<your-app>.vercel.app` URL.
5. Update `FRONTEND_URL` and `CORS_ORIGIN` on Render's **`smart-health-triage-backend`** to your Vercel URL (`https://<your-app>.vercel.app`), then trigger a backend redeploy.

---

## Step 4 — Post-Deploy Verification Checklist

1. Open `https://<your-backend-service>.onrender.com/api/health` and confirm:
   - `dependencies.database.status === "connected"`
   - `dependencies.ml_service.model_loaded === true`
2. Open `https://<your-app>.vercel.app/register` -> register with Gmail + password -> redirect straight to `/login` -> sign in immediately.

---

## Alternative: Single-Server Production via Docker Compose

If deploying on a VPS or cloud VM with Docker installed:
```bash
cp backend/.env.example backend/.env
# Fill in JWT secrets, FRONTEND_URL, CORS_ORIGIN
docker compose --env-file backend/.env up -d --build
```
