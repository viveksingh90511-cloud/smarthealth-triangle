import { apiClient } from "./client.js";

export async function sendTriageChatMessage({ message, conversationId = null, language = "hi-en" } = {}) {
  const payload = { message, language };
  if (conversationId) payload.conversationId = conversationId;
  const { data } = await apiClient.post("/triage/chat", payload, { timeout: 30000 });
  return data;
}

export async function getTriageChatHistory() {
  const { data } = await apiClient.get("/triage/history");
  return data;
}

export async function deleteTriageConversation(conversationId) {
  const { data } = await apiClient.delete(`/triage/history/${conversationId}`);
  return data;
}

export async function createTriageSession({ language = "hi-en", chiefComplaint = "" } = {}) {
  const { data } = await apiClient.post("/triage/sessions", { language, chiefComplaint }, { timeout: 25000 });
  return data;
}

export async function sendTriageMessage(sessionId, message) {
  const { data } = await apiClient.post(`/triage/sessions/${sessionId}/messages`, { message }, { timeout: 25000 });
  return data;
}

export async function completeTriageSession(sessionId) {
  const { data } = await apiClient.post(`/triage/sessions/${sessionId}/complete`, {}, { timeout: 25000 });
  return data;
}

export async function listTriageSessions() {
  const { data } = await apiClient.get("/triage/sessions");
  return data;
}

export async function getTriageSession(sessionId) {
  const { data } = await apiClient.get(`/triage/sessions/${sessionId}`);
  return data;
}

export async function getTriageResult(resultOrSessionId) {
  const { data } = await apiClient.get(`/triage/results/${resultOrSessionId}`);
  return data;
}

export async function verifyTriageSummary(resultId, { doctorVerified = true, clinicianEditedSummary } = {}) {
  const { data } = await apiClient.patch(`/triage/results/${resultId}/verify-summary`, {
    doctorVerified,
    clinicianEditedSummary,
  });
  return data;
}

export async function getMlInfo() {
  const { data } = await apiClient.get("/triage/ml/info");
  return data;
}

export async function getMlMetrics() {
  const { data } = await apiClient.get("/triage/ml/metrics");
  return data;
}
