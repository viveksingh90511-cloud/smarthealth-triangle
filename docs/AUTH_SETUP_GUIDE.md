# Smart Health Triage — Authentication & Environment Setup Guide

This guide explains how to configure MongoDB, JWT secrets, and seed accounts for local development and production.

---

## 1. Create `backend/.env`

Copy `backend/.env.example` to `backend/.env` (never commit `.env` to Git):

```powershell
Copy-Item backend\.env.example backend\.env
```

Generate two independent 64-byte hex secrets for `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`:

```powershell
node -e "console.log('JWT_ACCESS_SECRET=' + require('crypto').randomBytes(64).toString('hex'))"
node -e "console.log('JWT_REFRESH_SECRET=' + require('crypto').randomBytes(64).toString('hex'))"
```

Set `MONGODB_URI`:
- **Local MongoDB**: `mongodb://127.0.0.1:27017/smart-health-triage`
- **MongoDB Atlas**: `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/smart-health-triage?retryWrites=true&w=majority`

---

## 2. Authentication Flow (Direct Registration & JWT Login)

1. `POST /api/auth/register` validates inputs, hashes password with bcrypt, creates `PatientProfile` or `PENDING` `DoctorProfile`, and activates the account immediately.
2. `POST /api/auth/login` issues a short-lived Bearer JWT `accessToken` and an `HttpOnly` refresh cookie (`sht_refresh_token`) with rotation + replay detection.
3. In production across separate frontend/backend domains (Vercel -> Render), set `COOKIE_SAME_SITE=none`.

---

## 3. Seed Demo Accounts (Development Only)

To quickly test Patient, Doctor, and Admin logins in local development:

```powershell
cd backend
npm run seed
```

Demo credentials seeded into MongoDB (development only):
- **Patient**: `patient.demo@gmail.com` / `Patient@123`
- **Doctor**: `doctor.demo@gmail.com` / `Doctor@123`
- **Admin**: `admin.demo@gmail.com` / `Admin@123`
