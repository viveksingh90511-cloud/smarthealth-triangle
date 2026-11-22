import { apiClient } from "./client.js";

export async function getSpecializations() {
  const { data } = await apiClient.get("/doctors/specializations");
  return data;
}

export async function searchDoctors({ specialization, search, language, city } = {}) {
  const params = {};
  if (specialization && specialization !== "All") params.specialization = specialization;
  if (search) params.search = search;
  if (language) params.language = language;
  if (city) params.city = city;
  const { data } = await apiClient.get("/doctors", { params });
  return data;
}

export async function getDoctorById(doctorId) {
  const { data } = await apiClient.get(`/doctors/${doctorId}`);
  return data;
}

export async function getDoctorSlots(doctorId, date) {
  const { data } = await apiClient.get(`/doctors/${doctorId}/slots`, { params: { date } });
  return data;
}

export async function getMyDoctorProfile() {
  const { data } = await apiClient.get("/doctors/me/profile");
  return data;
}

export async function updateMyDoctorProfile(payload) {
  const { data } = await apiClient.put("/doctors/me/profile", payload);
  return data;
}

export async function getMyDoctorAvailability() {
  const { data } = await apiClient.get("/doctors/me/availability");
  return data;
}

export async function updateMyDoctorAvailability(payload) {
  const { data } = await apiClient.put("/doctors/me/availability", payload);
  return data;
}
