import { apiClient } from "./client.js";

export async function getAdminStats() {
  const { data } = await apiClient.get("/admin/stats");
  return data;
}

export async function getAdminUsers({ search = "", role = "ALL" } = {}) {
  const { data } = await apiClient.get("/admin/users", { params: { search, role } });
  return data;
}

export async function updateAdminUserStatus(userId, accountStatus) {
  const { data } = await apiClient.patch(`/admin/users/${userId}/status`, { accountStatus });
  return data;
}

export async function getAdminDoctors() {
  const { data } = await apiClient.get("/admin/doctors");
  return data;
}

export async function verifyDoctorProfile(doctorId, verificationStatus) {
  const { data } = await apiClient.patch(`/admin/doctors/${doctorId}/verify`, { verificationStatus });
  return data;
}

export async function getAdminAppointments(status = "ALL") {
  const params = status && status !== "ALL" ? { status } : {};
  const { data } = await apiClient.get("/admin/appointments", { params });
  return data;
}

export async function getAdminSpecializations() {
  const { data } = await apiClient.get("/admin/specializations");
  return data;
}

export async function createAdminSpecialization(payload) {
  const { data } = await apiClient.post("/admin/specializations", payload);
  return data;
}

export async function deleteAdminSpecialization(id) {
  const { data } = await apiClient.delete(`/admin/specializations/${id}`);
  return data;
}
