import { apiClient } from "./client.js";

export async function uploadMedicalReport(file, triageSessionId = null) {
  const form = new FormData();
  form.append("file", file);
  if (triageSessionId) form.append("triageSessionId", triageSessionId);

  const { data } = await apiClient.post("/reports/upload", form, {
    headers: { "Content-Type": "multipart/form-data" },
    timeout: 30000,
  });
  return data;
}

export async function listMedicalReports(patientId = null) {
  const params = patientId ? { patientId } : {};
  const { data } = await apiClient.get("/reports", { params });
  return data;
}

export async function verifyMedicalReport(reportId, payload) {
  const { data } = await apiClient.patch(`/reports/${reportId}/verify`, payload);
  return data;
}

export async function deleteMedicalReport(reportId) {
  const { data } = await apiClient.delete(`/reports/${reportId}`);
  return data;
}
