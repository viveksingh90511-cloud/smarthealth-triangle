import { apiClient } from "./client.js";

export async function getMyUserProfile() {
  const { data } = await apiClient.get("/users/me/profile");
  return data;
}

export async function updateMyUserProfile(payload) {
  const { data } = await apiClient.put("/users/me/profile", payload);
  return data;
}

export async function updateMyUserSettings(payload) {
  const { data } = await apiClient.put("/users/me/settings", payload);
  return data;
}
