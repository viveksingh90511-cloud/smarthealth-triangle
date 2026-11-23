import {
  analyzeOcrReport,
  confirmOcrReport,
  deleteOcrReport,
  fetchOcrReportFileUrl,
  getOcrHistory,
  getOcrReport,
  uploadOcrReport,
} from "./ocrApi.js";
import { apiClient } from "./client.js";

  export async function uploadMedicalReport(file, triageSessionId = null, onUploadProgress = null) {
    return uploadOcrReport(file, { triageSessionId, onUploadProgress });
  }

  export async function listMedicalReports(patientId = null) {
    return getOcrHistory(patientId);
  }

  export async function verifyMedicalReport(reportId, payload) {
    if (Array.isArray(payload?.tests) && payload.tests.length > 0) {
      return confirmOcrReport({ reportId, ...payload });
    }
    const { data } = await apiClient.patch(`/reports/${reportId}/verify`, payload);
    return data;
  }

  export async function deleteMedicalReport(reportId) {
    return deleteOcrReport(reportId);
  }

  export { analyzeOcrReport, confirmOcrReport, fetchOcrReportFileUrl, getOcrReport };
