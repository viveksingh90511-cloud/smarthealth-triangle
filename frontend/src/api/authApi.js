import { apiClient } from "./client.js";

export async function registerUser(payload) {
  const { data } = await apiClient.post("/auth/register", payload);
  return data;
}

export async function sendEmailOtp(email) {
  const { data } = await apiClient.post("/auth/send-email-otp", { email });
  return data;
}

export async function verifyEmailOtp({ email, otp }) {
  const { data } = await apiClient.post("/auth/verify-email-otp", { email, otp });
  return data;
}

export async function sendPhoneOtp(email) {
  const { data } = await apiClient.post("/auth/send-phone-otp", { email });
  return data;
}

export async function verifyPhoneOtp({ email, otp }) {
  const { data } = await apiClient.post("/auth/verify-phone-otp", { email, otp });
  return data;
}

export async function loginUser({ email, password, rememberMe = false }) {
  const { data } = await apiClient.post("/auth/login", { email, password, rememberMe });
  return data;
}

export async function refreshAuthSession() {
  const { data } = await apiClient.post("/auth/refresh");
  return data;
}

export async function logoutUser() {
  const { data } = await apiClient.post("/auth/logout");
  return data;
}

export async function requestForgotPassword(email) {
  const { data } = await apiClient.post("/auth/forgot-password", { email });
  return data;
}

export async function verifyResetOtp({ email, otp }) {
  const { data } = await apiClient.post("/auth/verify-reset-otp", { email, otp });
  return data;
}

export async function resetPassword({ email, resetToken, newPassword, confirmNewPassword }) {
  const { data } = await apiClient.post("/auth/reset-password", {
    email,
    resetToken,
    newPassword,
    confirmNewPassword,
  });
  return data;
}

export async function fetchCurrentUser() {
  const { data } = await apiClient.get("/auth/me");
  return data;
}
