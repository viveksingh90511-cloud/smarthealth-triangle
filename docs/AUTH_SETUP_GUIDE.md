# Smart Health Triage — Authentication & Provider Setup Guide

This guide explains how to configure MongoDB, JWT secrets, and Gmail SMTP (Email OTP) for real delivery.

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

## 2. Configure Gmail SMTP for Real Email OTP (`Nodemailer`)

Gmail blocks regular account passwords for SMTP. You must use a **Google App Password**:

1. Sign in to your Google Account -> **Security**.
2. Enable **2-Step Verification** if it is not already enabled.
3. Open **App Passwords** (`https://myaccount.google.com/apppasswords`).
4. Select App: **Mail**, Device: **Smart Health Triage**, and click **Generate**.
5. Copy the 16-character password (remove spaces) into `backend/.env`:

```env
EMAIL_USER=youraccount@gmail.com
EMAIL_APP_PASSWORD=abcdefghijklmnop
EMAIL_FROM=Smart Health Triage <youraccount@gmail.com>
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_SECURE=true
```

---

## 3. Development Mode vs Production Mode

| Mode (`NODE_ENV`) | When Email Credentials Are Missing | When Credentials Are Configured |
| :--- | :--- | :--- |
| **`development`** | Clearly labelled **Development Mode** banner appears in the UI with setup instructions and a local dev OTP preview so you can test the full verification workflow locally. | Sends real Gmail SMTP emails. |
| **`production`** | **Refuses to simulate delivery** (`503 Service Unavailable`) and never exposes OTP previews or preview role logins. | Sends real Gmail SMTP emails; sets `Secure` + `SameSite=Strict` cookies. |

---

## 4. Seed Demo Verified Accounts (Development Only)

To quickly test Patient, Doctor, and Admin logins in local development:

```powershell
cd backend
npm run seed
```

Demo credentials seeded into MongoDB (development only):
- **Patient**: `patient.demo@gmail.com` / `Patient@123`
- **Doctor**: `doctor.demo@gmail.com` / `Doctor@123`
- **Admin**: `admin.demo@gmail.com` / `Admin@123`
