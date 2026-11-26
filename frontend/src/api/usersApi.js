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

export async function uploadMyAvatar(file, { onUploadProgress } = {}) {
  const form = new FormData();
  form.append("avatar", file);
  const { data } = await apiClient.post("/users/me/avatar", form, {
    headers: { "Content-Type": "multipart/form-data" },
    timeout: 60000,
    onUploadProgress,
  });
  return data;
}

export async function deleteMyAvatar() {
  const { data } = await apiClient.delete("/users/me/avatar");
  return data;
}

export async function fetchMyAvatarBlobUrl(cacheKey = "") {
  const response = await apiClient.get("/users/me/avatar", {
    responseType: "blob",
    params: cacheKey ? { v: String(cacheKey) } : undefined,
    timeout: 30000,
  });
  if (typeof URL !== "undefined" && typeof URL.createObjectURL === "function") {
    return URL.createObjectURL(response.data);
  }
  return null;
}
