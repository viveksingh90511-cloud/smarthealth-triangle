import { apiClient } from "./client.js";

export async function registerUser(payload) {
  const { data } = await apiClient.post("/auth/register", payload);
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

export async function fetchCurrentUser() {
  const { data } = await apiClient.get("/auth/me");
  return data;
}
