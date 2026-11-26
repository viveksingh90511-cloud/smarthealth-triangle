import dotenv from "dotenv";

dotenv.config();

const parseOrigins = (raw, frontendUrl) => {
  const list = [];
  if (raw && raw.trim() !== "*") {
    for (const origin of raw.split(",")) {
      const trimmed = origin.trim();
      if (trimmed) list.push(trimmed);
    }
  }
  if (frontendUrl && !list.includes(frontendUrl)) {
    list.push(frontendUrl);
  }
  return list.length > 0 ? list : ["http://localhost:5173", "http://localhost:3000"];
};

const frontendUrl = (process.env.FRONTEND_URL || "http://localhost:5173").replace(/\/$/, "");
const nodeEnv = process.env.NODE_ENV || "development";

export const env = {
  nodeEnv,
  isProduction: nodeEnv === "production",
  isTest: nodeEnv === "test",
  port: Number(process.env.PORT || 5000),
  frontendUrl,
  corsOrigin: parseOrigins(process.env.CORS_ORIGIN || "http://localhost:5173,http://localhost:3000", frontendUrl),

  mongodbUri: process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/smart-health-triage",

  jwtAccessSecret:
    process.env.JWT_ACCESS_SECRET ||
    (nodeEnv === "production" ? "" : "dev-only-access-secret-change-before-production-64chars"),
  jwtRefreshSecret:
    process.env.JWT_REFRESH_SECRET ||
    (nodeEnv === "production" ? "" : "dev-only-refresh-secret-change-before-production-64chars"),
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || "15m",
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "7d",
  jwtRememberRefreshExpiresIn: process.env.JWT_REMEMBER_REFRESH_EXPIRES_IN || "30d",
  bcryptSaltRounds: Number(process.env.BCRYPT_SALT_ROUNDS || (nodeEnv === "test" ? 4 : 12)),
  cookieSameSite: (process.env.COOKIE_SAME_SITE || (nodeEnv === "production" ? "strict" : "lax")).toLowerCase(),

  otpExpiryMinutes: Number(process.env.OTP_EXPIRY_MINUTES || 5),
  otpMaxAttempts: Number(process.env.OTP_MAX_ATTEMPTS || 5),
  otpResendCooldownSeconds: Number(process.env.OTP_RESEND_COOLDOWN_SECONDS || 60),

  emailProvider: (process.env.EMAIL_PROVIDER || "auto").toLowerCase(),
  emailUser: process.env.EMAIL_USER || "",
  emailAppPassword: (process.env.EMAIL_APP_PASSWORD || "").replace(/\s+/g, ""),
  emailFrom: process.env.EMAIL_FROM || process.env.EMAIL_USER || "Smart Health Triage <no-reply@smarthealthtriage.local>",
  smtpHost: process.env.SMTP_HOST || "smtp.gmail.com",
  smtpPort: Number(process.env.SMTP_PORT || 465),
  smtpSecure: (process.env.SMTP_SECURE || "true").toLowerCase() !== "false",
  brevoApiKey: process.env.BREVO_API_KEY || "",

  llmProvider: process.env.LLM_PROVIDER || "gemini",
  geminiApiKey: process.env.GEMINI_API_KEY || "",
  geminiModel: process.env.GEMINI_MODEL || "gemini-2.5-flash",
  geminiTimeoutMs: Number(process.env.GEMINI_TIMEOUT_MS || 12000),
  geminiMaxRetries: Number(process.env.GEMINI_MAX_RETRIES || 2),
  mlServiceUrl: (process.env.ML_SERVICE_URL || "http://localhost:8000").replace(/\/$/, ""),
  mlTimeoutMs: Number(process.env.ML_TIMEOUT_MS || 8000),
  uploadDir: process.env.UPLOAD_DIR || "uploads",
  maxUploadBytes: Number(process.env.MAX_UPLOAD_BYTES || 5 * 1024 * 1024),
};

export function assertProductionSecrets() {
  if (!env.isProduction) return;
  const missing = [];
  if (!process.env.MONGODB_URI) missing.push("MONGODB_URI");
  if (!process.env.JWT_ACCESS_SECRET) missing.push("JWT_ACCESS_SECRET");
  if (!process.env.JWT_REFRESH_SECRET) missing.push("JWT_REFRESH_SECRET");
  if (missing.length > 0) {
    throw new Error(`Missing required production environment variables: ${missing.join(", ")}`);
  }
  const uri = String(process.env.MONGODB_URI || "").trim();
  if (!/^mongodb(\+srv)?:\/\//.test(uri)) {
    throw new Error(
      "MONGODB_URI must start with mongodb:// or mongodb+srv:// (copy it from MongoDB Atlas > Connect > Drivers, without quotes or spaces)."
    );
  }
  if (/127\.0\.0\.1|localhost/.test(uri)) {
    throw new Error("MONGODB_URI points to localhost; use your MongoDB Atlas mongodb+srv:// URI in production.");
  }
}
