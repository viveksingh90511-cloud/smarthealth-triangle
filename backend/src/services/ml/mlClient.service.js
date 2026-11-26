import { env } from "../../config/env.js";

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithTimeout(url, options, timeoutMs) {
  return fetch(url, {
    ...options,
    signal: AbortSignal.timeout(timeoutMs),
  });
}

async function wakeMlService() {
  try {
    await fetchWithTimeout(
      `${env.mlServiceUrl}/api/v1/health`,
      { method: "GET" },
      env.isTest ? 200 : 5000
    );
  } catch {
    // Best-effort wakeup trigger for sleeping Render containers
  }
}

async function fetchMlWithRetry(
  url,
  buildOptions,
  { timeoutMs = 20000, maxAttempts = 4, retryDelaysMs } = {}
) {
  const attempts = env.isTest ? 2 : maxAttempts;
  const delays = retryDelaysMs || (env.isTest ? [20, 40] : [2000, 4000, 6000]);
  let lastResponse = null;
  let lastError = "ML service unavailable";

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const response = await fetchWithTimeout(url, buildOptions(), timeoutMs);
      if (response.ok) {
        return { ok: true, response, error: "" };
      }

      lastResponse = response;
      const errBody = await response.json().catch(() => ({}));
      lastError = errBody.detail || `ML service HTTP ${response.status}`;

      if (![502, 503, 504].includes(response.status) || attempt === attempts) {
        return { ok: false, response, error: lastError };
      }

      await wakeMlService();
      await sleep(delays[Math.min(attempt - 1, delays.length - 1)]);
    } catch (err) {
      lastError =
        err?.name === "TimeoutError"
          ? `ML request timed out after ${timeoutMs}ms`
          : err?.message || "ML service request failed";
      if (attempt < attempts) {
        await wakeMlService();
        await sleep(delays[Math.min(attempt - 1, delays.length - 1)]);
      }
    }
  }

  return { ok: false, response: lastResponse, error: lastError };
}

export async function checkMlHealth() {
  const url = `${env.mlServiceUrl}/api/v1/health`;
  try {
    const response = await fetchWithTimeout(
      url,
      { method: "GET" },
      Math.min(env.mlTimeoutMs, 3000)
    );
    if (!response.ok) {
      return { status: "unhealthy", url: env.mlServiceUrl, http_status: response.status };
    }
    const data = await response.json();
    return {
      status: data.status || "ok",
      url: env.mlServiceUrl,
      model_loaded: Boolean(data.model_loaded),
      model_name: data.model_name || null,
      model_version: data.model_version || null,
      ocr_ready: Boolean(data.ocr_ready),
      ocr_engine: data.ocr_engine || null,
      phase_status: data.phase_status || "unknown",
    };
  } catch (err) {
    return {
      status: "unreachable",
      url: env.mlServiceUrl,
      model_loaded: false,
      ocr_ready: false,
      error: err.message,
    };
  }
}

/**
 * Call Python FastAPI /api/v1/predict with bounded timeout and retries on cold-start/transient errors.
 * Never fabricates fake predictions when the ML service is unavailable.
 */
export async function predictSymptoms({ symptoms, topK = 5 }) {
  if (!Array.isArray(symptoms) || symptoms.length === 0) {
    return {
      available: false,
      error: "No symptoms provided for ML prediction.",
      predictions: [],
    };
  }

  const url = `${env.mlServiceUrl}/api/v1/predict`;
  const payload = JSON.stringify({ symptoms, top_k: topK });
  const result = await fetchMlWithRetry(
    url,
    () => ({
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
    }),
    { timeoutMs: Math.max(env.mlTimeoutMs, 20000) }
  );

  if (result.ok && result.response) {
    const data = await result.response.json();
    return { available: true, ...data };
  }

  return {
    available: false,
    error: result.error || "ML service unavailable",
    predictions: [],
  };
}

export async function explainSymptoms({ symptoms, topK = 3 }) {
  if (!Array.isArray(symptoms) || symptoms.length === 0) {
    return { available: false, error: "No symptoms provided." };
  }
  try {
    const response = await fetchWithTimeout(
      `${env.mlServiceUrl}/api/v1/explain`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symptoms, top_k: topK }),
      },
      env.mlTimeoutMs
    );
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      return { available: false, error: err.detail || `ML HTTP ${response.status}` };
    }
    return { available: true, ...(await response.json()) };
  } catch (err) {
    return { available: false, error: err.message };
  }
}

export async function getMlModelInfo() {
  try {
    const response = await fetchWithTimeout(`${env.mlServiceUrl}/api/v1/model-info`, { method: "GET" }, env.mlTimeoutMs);
    if (!response.ok) return { available: false, error: `ML HTTP ${response.status}` };
    return { available: true, ...(await response.json()) };
  } catch (err) {
    return { available: false, error: err.message };
  }
}

export async function getMlMetrics() {
  try {
    const response = await fetchWithTimeout(`${env.mlServiceUrl}/api/v1/metrics`, { method: "GET" }, env.mlTimeoutMs);
    if (!response.ok) return { available: false, error: `ML HTTP ${response.status}` };
    return { available: true, ...(await response.json()) };
  } catch (err) {
    return { available: false, error: err.message };
  }
}

export async function extractDocumentOcr({ buffer, filename, mimeType }) {
  const result = await fetchMlWithRetry(
    `${env.mlServiceUrl}/api/ocr/upload`,
    () => {
      const form = new FormData();
      const blob = new Blob([buffer], { type: mimeType || "application/octet-stream" });
      form.append("file", blob, filename || "medical_report");
      return { method: "POST", body: form };
    },
    { timeoutMs: Math.max(env.mlTimeoutMs, 45000) }
  );

  if (result.ok && result.response) {
    const data = await result.response.json();
    return { available: true, httpStatus: result.response.status, ...data };
  }

  return {
    available: false,
    ocr_available: false,
    httpStatus: result.response?.status || 503,
    error: result.error || "OCR service unavailable",
  };
}

export async function analyzeOcrParameters({
  tests = [],
  isVerified = false,
  ocrConfidence = null,
  symptoms = null,
  topK = 5,
}) {
  const bodyPayload = JSON.stringify({
    tests,
    is_verified: Boolean(isVerified),
    ocr_confidence: ocrConfidence,
    symptoms: Array.isArray(symptoms) && symptoms.length > 0 ? symptoms : null,
    top_k: topK,
  });

  const result = await fetchMlWithRetry(
    `${env.mlServiceUrl}/api/ocr/analyze`,
    () => ({
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: bodyPayload,
    }),
    { timeoutMs: Math.max(env.mlTimeoutMs, 25000) }
  );

  if (result.ok && result.response) {
    const data = await result.response.json();
    return { available: true, ...data };
  }

  return {
    available: false,
    httpStatus: result.response?.status || 503,
    error: result.error || "OCR analysis unavailable",
  };
}

export async function confirmOcrParameters({
  reportId = null,
  verifiedText = "",
  tests = [],
  ocrConfidence = null,
  symptoms = null,
  topK = 5,
}) {
  const bodyPayload = JSON.stringify({
    report_id: reportId,
    verified_text: verifiedText || null,
    tests,
    ocr_confidence: ocrConfidence,
    symptoms: Array.isArray(symptoms) && symptoms.length > 0 ? symptoms : null,
    top_k: topK,
  });

  const result = await fetchMlWithRetry(
    `${env.mlServiceUrl}/api/ocr/confirm`,
    () => ({
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: bodyPayload,
    }),
    { timeoutMs: Math.max(env.mlTimeoutMs, 25000) }
  );

  if (result.ok && result.response) {
    const data = await result.response.json();
    return { available: true, ...data };
  }

  return {
    available: false,
    httpStatus: result.response?.status || 503,
    error: result.error || "OCR confirmation unavailable",
  };
}
