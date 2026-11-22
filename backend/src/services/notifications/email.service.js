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

export function isEmailProviderConfigured() {
  return Boolean(env.emailUser && env.emailAppPassword);
}

/**
 * Send a 6-digit OTP email via configured SMTP (Gmail / custom Nodemailer transport).
 * Never fakes delivery in production; clearly signals development mode when credentials are absent in dev.
 */
export async function sendOtpEmail({ to, recipientName, otp, purpose }) {
  const template = buildOtpEmailTemplate({
    recipientName,
    otp,
    purpose,
    expiryMinutes: env.otpExpiryMinutes,
  });

  if (!isEmailProviderConfigured()) {
    if (env.isProduction) {
      throw new AuthError(
        "Email OTP provider is not configured on the server. Set EMAIL_USER and EMAIL_APP_PASSWORD.",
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

  const transporter = nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpSecure,
    auth: {
      user: env.emailUser,
      pass: env.emailAppPassword,
    },
  });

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
}
