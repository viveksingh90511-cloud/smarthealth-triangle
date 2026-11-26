import nodemailer from "nodemailer";
import { env } from "../../config/env.js";
import { AuthError } from "../auth/token.service.js";

function escapeHtml(text) {
  return String(text || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function buildOtpEmailTemplate({ recipientName, otp, purpose, expiryMinutes }) {
  const isReset = purpose === "PASSWORD_RESET";
  const heading = isReset ? "Reset Your Password" : "Verify Your Email Address";
  const intro = isReset
    ? "We received a request to reset the password for your Smart Health Triage account. Use the 6-digit verification code below to continue:"
    : "Thank you for registering with Smart Health Triage. Please enter the 6-digit verification code below to verify your email address:";

  const safeName = escapeHtml(recipientName || "there");

  const html = `
<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8" /></head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width:520px;background:#ffffff;border-radius:14px;border:1px solid #e2e8f0;overflow:hidden;">
          <tr>
            <td style="background:#0284c7;padding:22px 28px;color:#ffffff;">
              <h1 style="margin:0;font-size:18px;font-weight:700;">Smart Health Triage</h1>
              <p style="margin:4px 0 0;font-size:12px;color:#e0f2fe;">Secure Pre-Consultation Healthcare Platform</p>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <h2 style="margin:0 0 12px;font-size:18px;color:#0f172a;">${heading}</h2>
              <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#334155;">Hello ${safeName},</p>
              <p style="margin:0 0 22px;font-size:14px;line-height:1.6;color:#334155;">${intro}</p>
              <div style="text-align:center;margin:24px 0;">
                <span style="display:inline-block;background:#f0f9ff;border:1px solid #bae6fd;border-radius:10px;padding:14px 28px;font-size:28px;font-weight:700;letter-spacing:8px;color:#0369a1;font-family:monospace;">
                  ${otp}
                </span>
              </div>
              <p style="margin:0 0 10px;font-size:13px;color:#475569;">
                This code expires in <strong>${expiryMinutes} minutes</strong> and can only be used once.
              </p>
              <p style="margin:0;font-size:12px;color:#64748b;">
                Never share this code with anyone. If you did not request this email, you can safely ignore it.
              </p>
            </td>
          </tr>
          <tr>
            <td style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:16px 28px;font-size:11px;color:#64748b;text-align:center;">
              Smart Health Triage · Automated Security Message — Do not reply.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`.trim();

  const text = [
    `Smart Health Triage — ${heading}`,
    "",
    `Hello ${recipientName || "there"},`,
    intro,
    "",
    `Verification Code: ${otp}`,
    `Expires in: ${expiryMinutes} minutes (single-use).`,
    "",
    "If you did not request this code, please ignore this email.",
  ].join("\n");

  return {
    subject: isReset
      ? "Smart Health Triage — Password Reset Verification Code"
      : "Smart Health Triage — Verify Your Email Address",
    html,
    text,
  };
}

function parseSenderAddress(emailFrom, emailUser) {
  const raw = String(emailFrom || emailUser || "").trim();
  const match = raw.match(/^(.*)<([^>]+)>$/);
  if (match) {
    return {
      name: match[1].trim().replace(/^"|"$/g, "") || "Smart Health Triage",
      email: match[2].trim(),
    };
  }
  return {
    name: "Smart Health Triage",
    email: emailUser || raw || "no-reply@smarthealthtriage.local",
  };
}

function getCleanAppPassword() {
  return String(env.emailAppPassword || "").replace(/\s+/g, "");
}

export function getEmailProviderStatus() {
  const hasGmailSmtp = Boolean(env.emailUser && getCleanAppPassword());
  const sender = parseSenderAddress(env.emailFrom, env.emailUser);
  const hasBrevoSender = Boolean(env.emailUser || (sender.email && !sender.email.endsWith(".local")));
  const hasBrevo = Boolean(env.brevoApiKey && hasBrevoSender);

  if (env.emailProvider === "brevo") {
    return hasBrevo
      ? { configured: true, provider: "brevo-http" }
      : { configured: false, provider: "none" };
  }
  if (env.emailProvider === "gmail") {
    return hasGmailSmtp
      ? { configured: true, provider: "gmail-smtp" }
      : { configured: false, provider: "none" };
  }
  if (hasGmailSmtp) {
    return { configured: true, provider: "gmail-smtp" };
  }
  if (hasBrevo) {
    return { configured: true, provider: "brevo-http" };
  }
  return { configured: false, provider: "none" };
}

export function isEmailProviderConfigured() {
  return getEmailProviderStatus().configured;
}

async function sendViaBrevo({ to, recipientName, template, fetchFn = fetch }) {
  const sender = parseSenderAddress(env.emailFrom, env.emailUser);
  const response = await fetchFn("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      "api-key": env.brevoApiKey,
    },
    body: JSON.stringify({
      sender,
      to: [{ email: to, name: recipientName || to }],
      subject: template.subject,
      htmlContent: template.html,
      textContent: template.text,
    }),
    signal: AbortSignal.timeout(12000),
  });

  if (!response.ok) {
    throw new AuthError(
      "Failed to deliver email OTP via Brevo API.",
      502,
      "EMAIL_DELIVERY_FAILED"
    );
  }

  const data = await response.json().catch(() => ({}));
  return {
    mode: "live",
    configured: true,
    provider: "brevo-http",
    messageId: data.messageId || null,
  };
}

/**
 * Send a 6-digit OTP email via configured SMTP (Gmail App Password) or free Brevo HTTP API.
 * Never fakes delivery in production; clearly signals development mode when credentials are absent in dev.
 */
export async function sendOtpEmail({ to, recipientName, otp, purpose, fetchFn = fetch }) {
  const template = buildOtpEmailTemplate({
    recipientName,
    otp,
    purpose,
    expiryMinutes: env.otpExpiryMinutes,
  });

  const providerStatus = getEmailProviderStatus();

  if (!providerStatus.configured) {
    if (env.isProduction) {
      throw new AuthError(
        "Email OTP provider is not configured on the server. Set EMAIL_USER and EMAIL_APP_PASSWORD (or BREVO_API_KEY).",
        503,
        "EMAIL_PROVIDER_NOT_CONFIGURED"
      );
    }

    return {
      mode: "development",
      configured: false,
      provider: "nodemailer-smtp",
      message:
        "Development mode: Gmail SMTP is not configured. Add EMAIL_USER and EMAIL_APP_PASSWORD in backend/.env for real email delivery.",
      ...(env.nodeEnv === "development" ? { devOtpPreview: otp } : {}),
    };
  }

  if (providerStatus.provider === "brevo-http") {
    return sendViaBrevo({ to, recipientName, template, fetchFn });
  }

  const cleanPassword = getCleanAppPassword();
  const transporter = nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpSecure,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
    auth: {
      user: env.emailUser,
      pass: cleanPassword,
    },
  });

  try {
    const info = await transporter.sendMail({
      from: env.emailFrom,
      to,
      subject: template.subject,
      text: template.text,
      html: template.html,
    });

    return {
      mode: "live",
      configured: true,
      provider: "nodemailer-smtp",
      messageId: info.messageId,
    };
  } catch {
    throw new AuthError(
      "Failed to send verification email via Gmail SMTP. Verify EMAIL_USER and Google App Password.",
      502,
      "EMAIL_DELIVERY_FAILED"
    );
  }
}
