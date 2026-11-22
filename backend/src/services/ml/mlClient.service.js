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
 * Call Python FastAPI /api/v1/predict with bounded timeout and a single retry on transient errors.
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
  const maxAttempts = 2;
  let lastError = "ML service unavailable";

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const response = await fetchWithTimeout(
        url,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload,
        },
        env.mlTimeoutMs
      );

      if (response.ok) {
        const data = await response.json();
        return { available: true, ...data };
      }

      const errBody = await response.json().catch(() => ({}));
      lastError = errBody.detail || `ML service HTTP ${response.status}`;

      if (![502, 503, 504].includes(response.status) || attempt === maxAttempts) {
        break;
      }
    } catch (err) {
      lastError = err.name === "TimeoutError" ? `ML request timed out after ${env.mlTimeoutMs}ms` : err.message;
      if (attempt < maxAttempts) {
        await sleep(300);
      }
    }
  }

  return {
    available: false,
    error: lastError,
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
  try {
    const form = new FormData();
    const blob = new Blob([buffer], { type: mimeType || "application/octet-stream" });
    form.append("file", blob, filename || "medical_report");

    const response = await fetchWithTimeout(
      `${env.mlServiceUrl}/api/v1/ocr/extract`,
      {
        method: "POST",
        body: form,
      },
      Math.max(env.mlTimeoutMs, 25000)
    );

    if (!response.ok) {
      const errBody = await response.json().catch(() => ({}));
      return {
        available: false,
        error: errBody.detail || `OCR service HTTP ${response.status}`,
      };
    }

    const data = await response.json();
    return { available: true, ...data };
  } catch (err) {
    return {
      available: false,
      error: err.name === "TimeoutError" ? "OCR service request timed out." : err.message,
    };
  }
}
