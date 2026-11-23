import rateLimit from "express-rate-limit";

function buildLimiter({ windowMs, max, message, skip }) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    skip,
    handler: (_req, res) => {
      res.status(429).json({
        error: message,
        code: "RATE_LIMIT_EXCEEDED",
      });
    },
  });
}

export function createAuthRateLimiters({ disable = false } = {}) {
  const skip = () => disable;
  return {
    registerLimiter: buildLimiter({
      windowMs: 15 * 60 * 1000,
      max: 10,
      message: "Too many registration attempts. Please try again later.",
      skip,
    }),
    otpSendLimiter: buildLimiter({
      windowMs: 15 * 60 * 1000,
      max: 6,
      message: "Too many OTP requests. Please wait before requesting another code.",
      skip,
    }),
    otpVerifyLimiter: buildLimiter({
      windowMs: 15 * 60 * 1000,
      max: 15,
      message: "Too many OTP verification attempts. Please try again later.",
      skip,
    }),
    loginLimiter: buildLimiter({
      windowMs: 15 * 60 * 1000,
      max: 10,
      message: "Too many login attempts from this network. Please wait 15 minutes.",
      skip,
    }),
    forgotPasswordLimiter: buildLimiter({
      windowMs: 15 * 60 * 1000,
      max: 5,
      message: "Too many password reset requests. Please try again later.",
      skip,
    }),
  };
}

export function createTriageChatLimiter({ disable = false } = {}) {
  return buildLimiter({
    windowMs: 60 * 1000,
    max: 40,
    message: "Too many chat messages sent too quickly. Please wait a moment and try again.",
    skip: () => disable,
  });
}
