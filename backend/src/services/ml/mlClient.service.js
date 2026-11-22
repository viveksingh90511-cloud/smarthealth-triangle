import { env } from "../../config/env.js";

export async function checkMlHealth() {
  const url = `${env.mlServiceUrl}/api/v1/health`;
  try {
    const response = await fetch(url, {
      method: "GET",
      signal: AbortSignal.timeout(Math.min(env.mlTimeoutMs, 3000)),
    });
    if (!response.ok) {
      return { status: "unhealthy", url: env.mlServiceUrl, http_status: response.status };
    }
    const data = await response.json();
    return {
      status: data.status || "ok",
      url: env.mlServiceUrl,
      model_loaded: Boolean(data.model_loaded),
      phase_status: data.phase_status || "Phase 1 Skeleton",
    };
  } catch (err) {
    return {
      status: "unreachable",
      url: env.mlServiceUrl,
      error: err.message,
    };
  }
}
