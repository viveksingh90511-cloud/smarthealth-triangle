# Smart Health Triage — Free Production Deployment Guide

Deploy the full Smart Health Triage stack (**React Frontend + Express Backend + FastAPI ML/OCR Service + MongoDB + Free Real Gmail OTP**) in production at **\$0 cost**.

---

## Architecture in Production

| Component | Recommended Free Host | Purpose |
| :--- | :--- | :--- |
| **Database** | **MongoDB Atlas (Free M0)** | Persistent users, hashed Gmail OTPs, triage chats, appointments, OCR reports |
| **Backend API (`backend/`)** | **Render Web Service (Free)** | Auth, Gmail OTP (`Nodemailer` / `Brevo`), Gemini AI, Safety Engine, RBAC |
| **ML & OCR (`ml-service/`)** | **Render Docker Service (Free)** | Calibrated Disease Classifier + OpenCV/PyMuPDF/EasyOCR Engine |
| **Frontend (`frontend/`)** | **Vercel (Free)** | React + Vite + Tailwind SPA with `frontend/vercel.json` routing |

---

## Step 1 — Free Real Gmail OTP Setup

### Option A: Gmail SMTP App Password (100% Free, ~500 emails/day)
1. Enable **2-Step Verification** on your Google Account -> **Security**.
2. Open Google **App Passwords** (`https://myaccount.google.com/apppasswords`).
3. Create an App Password named `Smart Health Triage` -> copy the 16-character code.
4. Set these backend environment variables:
   ```env
   EMAIL_PROVIDER=auto
   EMAIL_USER=youraccount@gmail.com
   EMAIL_APP_PASSWORD=abcdefghijklmnop
   EMAIL_FROM=Smart Health Triage <youraccount@gmail.com>
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=465
   SMTP_SECURE=true
   ```
   *(Spaces in `EMAIL_APP_PASSWORD` are stripped automatically by the backend.)*

### Option B: Brevo Free HTTP Email API (300 emails/day Free — HTTPS Fallback)
If any free cloud host blocks outbound SMTP ports (`465`/`587`), create a free account at `https://www.brevo.com`, verify your Gmail sender, generate an API key, and set:
```env
EMAIL_PROVIDER=brevo
EMAIL_USER=youraccount@gmail.com
EMAIL_FROM=Smart Health Triage <youraccount@gmail.com>
BREVO_API_KEY=xkeysib-your-free-brevo-key
```

---

## Step 2 — Free MongoDB Atlas M0 Cluster

1. Create a free **M0** cluster on [MongoDB Atlas](https://www.mongodb.com/cloud/atlas).
2. Add a database user with Read/Write access.
3. Under **Network Access**, allow `0.0.0.0/0` (required for cloud hosts like Render).
4. Copy the connection string (`MONGODB_URI`):
   ```text
   mongodb+srv://<db_user>:<db_password>@<cluster>.mongodb.net/smart-health-triage?retryWrites=true&w=majority
   ```

---

## Step 3 — Deploy Backend + ML Service on Render (Free Blueprint)

This repository includes a ready-to-use [`render.yaml`](../render.yaml) Blueprint.

1. Push this repository to GitHub.
2. Open [Render Dashboard](https://dashboard.render.com) -> **New +** -> **Blueprint**.
3. Select this repository. Render creates both `smart-health-triage-ml` and `smart-health-triage-backend` using free plans.
4. Set the required secret/environment values on **`smart-health-triage-backend`**:
   - `MONGODB_URI`: your MongoDB Atlas URI
   - `ML_SERVICE_URL`: `https://<your-ml-service>.onrender.com`
   - `EMAIL_USER`, `EMAIL_APP_PASSWORD`, `EMAIL_FROM` (and optionally `BREVO_API_KEY`)
   - `GEMINI_API_KEY`: optional Gemini API key from Google AI Studio
   - `COOKIE_SAME_SITE`: `none` *(pre-set in `render.yaml` so refresh cookies work across Vercel + Render HTTPS origins)*
   - `FRONTEND_URL` & `CORS_ORIGIN`: your Vercel production URL (added after Step 4)

---

## Step 4 — Deploy Frontend on Vercel (Free)

`frontend/vercel.json` is already configured for SPA client-side routes.

1. Open [Vercel Dashboard](https://vercel.com/new) -> Import your GitHub repository (or run `vercel --prod` inside `frontend/`).
2. Set **Root Directory** to `frontend` and **Framework Preset** to `Vite`.
3. Add Environment Variable:
   - `VITE_API_BASE_URL` = `https://<your-backend-service>.onrender.com/api`
4. Deploy and copy your `https://<your-app>.vercel.app` URL.
5. Update `FRONTEND_URL` and `CORS_ORIGIN` on Render's **`smart-health-triage-backend`** to your Vercel URL (`https://<your-app>.vercel.app`), then trigger a backend redeploy.

---

## Step 5 — Post-Deploy Verification Checklist

1. Open `https://<your-backend-service>.onrender.com/api/health` and confirm:
   - `dependencies.database.status === "connected"`
   - `dependencies.email.configured === true` (`provider: "gmail-smtp"` or `"brevo-http"`)
   - `dependencies.ml_service.model_loaded === true`
2. Open `https://<your-app>.vercel.app/register` -> register with a real Gmail address -> check Gmail inbox for the 6-digit OTP -> verify on `/verify-email` -> sign in on `/login`.
3. Test **Forgot Password** (`/forgot-password`) -> confirm reset OTP arrives in Gmail and updates your password.

---

## Alternative: Single-Server Production via Docker Compose

If deploying on a VPS or cloud VM with Docker installed:
```bash
cp backend/.env.example backend/.env
# Fill in EMAIL_USER, EMAIL_APP_PASSWORD, JWT secrets, FRONTEND_URL, CORS_ORIGIN
docker compose --env-file backend/.env up -d --build
```
