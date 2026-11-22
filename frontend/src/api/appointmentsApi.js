import { apiClient } from "./client.js";

export async function bookAppointment(payload) {
  const { data } = await apiClient.post("/appointments", payload);
  return data;
}

export async function listAppointments(status = "ALL") {
  const params = status && status !== "ALL" ? { status } : {};
  const { data } = await apiClient.get("/appointments", { params });
  return data;
}

export async function getDashboardSummary() {
  const { data } = await apiClient.get("/appointments/dashboard-summary");
  return data;
}

export async function rescheduleAppointment(id, { date, slot }) {
  const { data } = await apiClient.patch(`/appointments/${id}/reschedule`, { date, slot });
  return data;
}

export async function cancelAppointment(id, reason = "") {
  const { data } = await apiClient.patch(`/appointments/${id}/cancel`, { reason });
  return data;
}

export async function updateAppointmentStatus(id, status) {
  const { data } = await apiClient.patch(`/appointments/${id}/status`, { status });
  return data;
}

export async function listConsultationNotes() {
  const { data } = await apiClient.get("/appointments/notes");
  return data;
}

export async function createConsultationNote(appointmentId, payload) {
  const { data } = await apiClient.post(`/appointments/${appointmentId}/notes`, payload);
  return data;
}
