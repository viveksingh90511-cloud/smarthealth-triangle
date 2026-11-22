# Smart Health Triage — Authentication & Provider Setup Guide

This guide explains how to configure MongoDB, JWT secrets, Gmail SMTP (Email OTP), and MSG91 or Twilio (Mobile SMS OTP) for real delivery.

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

## 3. Configure Mobile SMS OTP (MSG91 or Twilio)

### Option A: MSG91 (Recommended for Indian Mobile Numbers)
1. Create an account at **MSG91** (`https://msg91.com`) and complete DLT / sender ID approval as required for Indian telecom regulations.
2. Create an OTP template containing `##OTP##` and note its **Template ID**.
3. Generate an **Auth Key** under API Keys and configure `backend/.env`:

```env
SMS_PROVIDER=msg91
MSG91_AUTH_KEY=your_msg91_auth_key
MSG91_TEMPLATE_ID=your_msg91_otp_template_id
```

### Option B: Twilio SMS API
1. Create an account at **Twilio** (`https://www.twilio.com/console`).
2. Obtain your **Account SID**, **Auth Token**, and an SMS-capable **Twilio Phone Number** (E.164 format, e.g. `+14155552671`). Note: trial accounts can only send SMS to verified caller IDs.
3. Configure `backend/.env`:

```env
SMS_PROVIDER=twilio
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=your_twilio_auth_token
TWILIO_PHONE_NUMBER=+14155552671
```

---

## 4. Development Mode vs Production Mode

| Mode (`NODE_ENV`) | When Email/SMS Credentials Are Missing | When Credentials Are Configured |
| :--- | :--- | :--- |
| **`development`** | Clearly labelled **Development Mode** banner appears in the UI with setup instructions and a local dev OTP preview so you can test the full verification workflow locally. | Sends real Gmail SMTP emails and real MSG91/Twilio SMS messages. |
| **`production`** | **Refuses to simulate delivery** (`503 Service Unavailable`) and never exposes OTP previews or preview role logins. | Sends real Gmail SMTP emails and real MSG91/Twilio SMS messages; sets `Secure` + `SameSite=Strict` cookies. |

---

## 5. Seed Demo Verified Accounts (Development Only)

To quickly test Patient, Doctor, and Admin logins in local development:

```powershell
cd backend
npm run seed
```

Demo credentials seeded into MongoDB (development only):
- **Patient**: `patient.demo@gmail.com` / `Patient@123`
- **Doctor**: `doctor.demo@gmail.com` / `Doctor@123`
- **Admin**: `admin.demo@gmail.com` / `Admin@123`
