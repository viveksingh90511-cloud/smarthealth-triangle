import { env } from "../../config/env.js";
import { AuthError } from "../auth/token.service.js";

export function isSmsProviderConfigured() {
  if (env.smsProvider === "twilio") {
    return Boolean(env.twilioAccountSid && env.twilioAuthToken && env.twilioPhoneNumber);
  }
  if (env.smsProvider === "msg91") {
    return Boolean(env.msg91AuthKey && env.msg91TemplateId);
  }
  return false;
}

async function sendViaMsg91({ to, otp }) {
  // MSG91 expects international digits without the leading "+"
  const mobileDigits = to.replace(/^\+/, "");
  const url = "https://control.msg91.com/api/v5/otp";

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      authkey: env.msg91AuthKey,
    },
    body: JSON.stringify({
      template_id: env.msg91TemplateId,
      mobile: mobileDigits,
      otp,
      otp_expiry: env.otpExpiryMinutes,
    }),
    signal: AbortSignal.timeout(10000),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.type === "error") {
    throw new AuthError(
      "Failed to deliver SMS verification code via MSG91.",
      502,
      "SMS_DELIVERY_FAILED"
    );
  }

  return {
    mode: "live",
    configured: true,
    provider: "msg91",
    requestId: payload.request_id || null,
  };
}

async function sendViaTwilio({ to, otp }) {
  const url = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(env.twilioAccountSid)}/Messages.json`;
  const basicAuth = Buffer.from(`${env.twilioAccountSid}:${env.twilioAuthToken}`).toString("base64");

  const body = new URLSearchParams({
    To: to,
    From: env.twilioPhoneNumber,
    Body: `Your Smart Health Triage verification code is ${otp}. Valid for ${env.otpExpiryMinutes} minutes. Never share this code.`,
  });

  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basicAuth}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
    signal: AbortSignal.timeout(10000),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new AuthError(
      "Failed to deliver SMS verification code via Twilio.",
      502,
      "SMS_DELIVERY_FAILED"
    );
  }

  return {
    mode: "live",
    configured: true,
    provider: "twilio",
    messageSid: payload.sid || null,
  };
}

/**
 * Send a 6-digit SMS OTP via configurable provider (MSG91 or Twilio).
 * Never fakes SMS delivery in production; clearly reports development mode when unconfigured in dev.
 */
export async function sendOtpSms({ to, otp }) {
  if (!isSmsProviderConfigured()) {
    if (env.isProduction) {
      throw new AuthError(
        `SMS provider (${env.smsProvider}) is not configured on the server. Configure MSG91 or Twilio credentials.`,
        503,
        "SMS_PROVIDER_NOT_CONFIGURED"
      );
    }

    return {
      mode: "development",
      configured: false,
      provider: env.smsProvider,
      message:
        `Development mode: SMS provider (${env.smsProvider}) credentials are not set in backend/.env. ` +
        "Configure MSG91 (MSG91_AUTH_KEY, MSG91_TEMPLATE_ID) or Twilio (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER) for real SMS delivery.",
      ...(env.nodeEnv === "development" ? { devOtpPreview: otp } : {}),
    };
  }

  if (env.smsProvider === "twilio") {
    return sendViaTwilio({ to, otp });
  }
  return sendViaMsg91({ to, otp });
}
