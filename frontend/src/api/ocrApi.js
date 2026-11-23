import { apiClient } from "./client.js";

export async function uploadOcrReport(file, { triageSessionId = null, onUploadProgress = null } = {}) {
  const form = new FormData();
  form.append("file", file);
  if (triageSessionId) form.append("triageSessionId", triageSessionId);

  const { data } = await apiClient.post("/ocr/upload", form, {
    headers: { "Content-Type": "multipart/form-data" },
    timeout: 60000,
    onUploadProgress,
  });
  return data;
}

export async function analyzeOcrReport(payload) {
  const { data } = await apiClient.post("/ocr/analyze", payload, { timeout: 30000 });
  return data;
}

export async function confirmOcrReport(payload) {
  const { data } = await apiClient.post("/ocr/confirm", payload, { timeout: 30000 });
  return data;
}

export async function getOcrHistory(patientId = null) {
  const params = patientId ? { patientId } : {};
  const { data } = await apiClient.get("/ocr/history", { params });
  return data;
}

export async function getOcrReport(reportId) {
  const { data } = await apiClient.get(`/ocr/report/${reportId}`);
  return data;
}

export async function fetchOcrReportFileUrl(reportId) {
  const response = await apiClient.get(`/ocr/report/${reportId}/file`, {
    responseType: "blob",
    timeout: 30000,
  });
  return URL.createObjectURL(response.data);
}

export async function deleteOcrReport(reportId) {
  const { data } = await apiClient.delete(`/ocr/report/${reportId}`);
  return data;
}
