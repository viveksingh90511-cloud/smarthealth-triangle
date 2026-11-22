export function notFoundHandler(req, res) {
  res.status(404).json({
    error: "Route not found",
    code: "NOT_FOUND",
    path: req.originalUrl,
  });
}

export function errorHandler(err, _req, res, _next) {
  if (err && err.code === 11000) {
    const keyField = Object.keys(err.keyPattern || {})[0] || "field";
    const isPhone = keyField.toLowerCase().includes("phone");
    return res.status(409).json({
      error: isPhone
        ? "This mobile number is already verified on another account."
        : "An account with this email address already exists.",
      code: isPhone ? "DUPLICATE_VERIFIED_PHONE" : "DUPLICATE_EMAIL",
    });
  }

  if (err && err.name === "ValidationError") {
    const details = Object.values(err.errors || {}).map((e) => e.message);
    return res.status(400).json({
      error: "Validation failed.",
      code: "VALIDATION_ERROR",
      details,
    });
  }

  const status = err.statusCode || 500;
  const payload = {
    error: err.message || "Internal server error",
    code: err.code || (status >= 500 ? "INTERNAL_ERROR" : "REQUEST_ERROR"),
  };

  if (err.details) payload.details = err.details;
  if (typeof err.remainingAttempts === "number") payload.remainingAttempts = err.remainingAttempts;
  if (typeof err.retryAfterSeconds === "number") payload.retryAfterSeconds = err.retryAfterSeconds;
  if (err.email) payload.email = err.email;
  if (err.phoneMasked) payload.phoneMasked = err.phoneMasked;

  if (process.env.NODE_ENV !== "production" && process.env.NODE_ENV !== "test" && status >= 500) {
    // Log only non-sensitive error message/name
    console.error(`[Backend Error ${status}] ${err.name}: ${err.message}`);
  }

  return res.status(status).json(payload);
}
