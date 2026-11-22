import axios from "axios";

const baseURL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "") || "/api";

let inMemoryAccessToken = null;
let refreshPromise = null;
let onUnauthorizedCallback = null;

export function setAccessToken(token) {
  inMemoryAccessToken = token || null;
}

export function getAccessToken() {
  return inMemoryAccessToken;
}

export function setUnauthorizedHandler(fn) {
  onUnauthorizedCallback = fn;
}

export const apiClient = axios.create({
  baseURL,
  timeout: 12000,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.request.use((config) => {
  if (inMemoryAccessToken && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${inMemoryAccessToken}`;
  }
  return config;
});

function buildStructuredError(error) {
  const data = error.response?.data || {};
  const detailsText = Array.isArray(data.details) && data.details.length > 0
    ? data.details.join(" ")
    : "";
  const message =
    detailsText ||
    data.error ||
    data.message ||
    error.message ||
    "Unexpected network error";

  const err = new Error(message);
  err.status = error.response?.status;
  err.code = data.code || "NETWORK_ERROR";
  err.details = data.details || [];
  err.email = data.email;
  err.phoneMasked = data.phoneMasked;
  err.remainingAttempts = data.remainingAttempts;
  err.retryAfterSeconds = data.retryAfterSeconds;
  return err;
}

const SKIP_REFRESH_PATHS = [
  "/auth/login",
  "/auth/register",
  "/auth/refresh",
  "/auth/logout",
  "/auth/forgot-password",
  "/auth/verify-reset-otp",
  "/auth/reset-password",
  "/auth/verify-email-otp",
  "/auth/verify-phone-otp",
];

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;
    const url = originalRequest?.url || "";
    const shouldSkipRefresh = SKIP_REFRESH_PATHS.some((path) => url.includes(path));

    if (status === 401 && originalRequest && !originalRequest._retry && !shouldSkipRefresh && inMemoryAccessToken) {
      originalRequest._retry = true;
      try {
        if (!refreshPromise) {
          refreshPromise = apiClient
            .post("/auth/refresh")
            .then((res) => {
              setAccessToken(res.data?.accessToken || null);
              return res.data?.accessToken || null;
            })
            .finally(() => {
              refreshPromise = null;
            });
        }
        const nextToken = await refreshPromise;
        if (nextToken) {
          originalRequest.headers.Authorization = `Bearer ${nextToken}`;
          return apiClient(originalRequest);
        }
      } catch {
        setAccessToken(null);
        if (onUnauthorizedCallback) onUnauthorizedCallback();
      }
    }

    return Promise.reject(buildStructuredError(error));
  }
);

export async function checkBackendHealth() {
  const { data } = await apiClient.get("/health");
  return data;
}
