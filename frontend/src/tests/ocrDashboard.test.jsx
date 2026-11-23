import React from "react";
import { MemoryRouter } from "react-router-dom";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../context/ToastContext.jsx";
import MedicalReportsPage from "../pages/patient/MedicalReportsPage.jsx";

vi.mock("../context/AuthContext.jsx", () => ({
  useAuth: () => ({
    user: { id: "u1", name: "Rahul Sharma", role: "PATIENT" },
    role: "PATIENT",
    isAuthenticated: true,
    isPreviewMode: false,
    isInitializing: false,
    allowPreviewMode: true,
  }),
}));

const mockListMedicalReports = vi.fn();
const mockUploadMedicalReport = vi.fn();
const mockVerifyMedicalReport = vi.fn();
const mockDeleteMedicalReport = vi.fn();
vi.mock("../api/reportsApi.js", () => ({
  listMedicalReports: (...args) => mockListMedicalReports(...args),
  uploadMedicalReport: (...args) => mockUploadMedicalReport(...args),
  verifyMedicalReport: (...args) => mockVerifyMedicalReport(...args),
  deleteMedicalReport: (...args) => mockDeleteMedicalReport(...args),
}));

const mockAnalyzeOcrReport = vi.fn();
const mockFetchOcrReportFileUrl = vi.fn();
vi.mock("../api/ocrApi.js", () => ({
  analyzeOcrReport: (...args) => mockAnalyzeOcrReport(...args),
  fetchOcrReportFileUrl: (...args) => mockFetchOcrReportFileUrl(...args),
}));

const ROUTER_FUTURE = { v7_startTransition: true, v7_relativeSplatPath: true };

describe("Advanced OCR Medical Reports Dashboard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("uploads CBC report, renders editable parameter table & confidence warnings, saves verified edits, and shows separated ML vs OCR confidence", async () => {
    mockListMedicalReports.mockResolvedValueOnce({ reports: [] });

    mockUploadMedicalReport.mockResolvedValueOnce({
      report: {
        _id: "ocr-101",
        originalFileName: "cbc_rahul.png",
        mimeType: "image/png",
        createdAt: "2026-11-22T10:00:00.000Z",
        fileSizeBytes: 8192,
        verificationStatus: "PENDING_VERIFICATION",
        ocrAvailable: true,
        ocrEngine: "pymupdf+opencv+easyocr",
        panelType: "CBC",
        reportDate: "2026-11-20",
        patientInfo: { patient_name: "Rahul" },
        labInfo: { lab_name: "City Diagnostics" },
        rawOcrText: "Patient Name: Rahul\nHemoglobin: 10.2 g/dL\nWBC: 8500 cells/cumm",
        averageConfidence: 0.71,
        lowConfidenceWarning: true,
        warnings: ["Low OCR confidence detected (< 75%). Please verify highlighted parameters carefully."],
        structuredFields: [{ test_name: "Hemoglobin", value: "10.2", unit: "g/dL", reference_range: null }],
        extractedTests: [
          {
            canonical_name: "hemoglobin",
            test_name: "Hemoglobin",
            panel: "CBC",
            value: 10.2,
            unit: "g/dL",
            reference_range: null,
            status: "needs_reference_range",
            ocr_confidence: 0.71,
            flags: ["low_ocr_confidence"],
          },
        ],
        analysisResults: {
          summary_counts: { total_tests: 1, normal: 0, high: 0, low: 0, needs_reference_range: 1, unreadable: 0 },
          analyzed_tests: [],
          abnormal_findings: [],
          overall_summary: "1 parameter needs printed reference range.",
          clinical_disclaimer: "Educational interpretation only — NOT a medical diagnosis.",
        },
        mlIntegration: null,
      },
    });

    mockVerifyMedicalReport.mockResolvedValueOnce({
      report: {
        _id: "ocr-101",
        originalFileName: "cbc_rahul.png",
        mimeType: "image/png",
        createdAt: "2026-11-22T10:00:00.000Z",
        fileSizeBytes: 8192,
        verificationStatus: "VERIFIED_BY_PATIENT",
        ocrAvailable: true,
        ocrEngine: "pymupdf+opencv+easyocr",
        panelType: "CBC",
        reportDate: "2026-11-20",
        patientInfo: { patient_name: "Rahul" },
        labInfo: { lab_name: "City Diagnostics" },
        patientVerifiedText: "Hemoglobin: 10.5 g/dL (Ref: 13.0 - 17.0)",
        rawOcrText: "Patient Name: Rahul\nHemoglobin: 10.2 g/dL\nWBC: 8500 cells/cumm",
        averageConfidence: 0.71,
        lowConfidenceWarning: false,
        warnings: [],
        structuredFields: [{ test_name: "Hemoglobin", value: "10.5", unit: "g/dL", reference_range: "13.0 - 17.0" }],
        verifiedTests: [
          {
            canonical_name: "hemoglobin",
            test_name: "Hemoglobin",
            panel: "CBC",
            value: 10.5,
            unit: "g/dL",
            reference_range: "13.0 - 17.0",
            status: "low",
            ocr_confidence: 0.71,
            flags: [],
          },
        ],
        analysisResults: {
          summary_counts: { total_tests: 1, normal: 0, high: 0, low: 1, needs_reference_range: 0, unreadable: 0 },
          analyzed_tests: [
            {
              test_name: "Hemoglobin",
              value: 10.5,
              unit: "g/dL",
              reference_range: "13.0 - 17.0",
              status: "low",
              plain_explanation: "Hemoglobin is below the listed reference range.",
              possible_reasons: ["Iron, folate, or Vitamin B12 deficiency"],
              doctor_discussion_prompt: "Discuss low Hemoglobin with a General Physician.",
            },
          ],
          abnormal_findings: [
            {
              test_name: "Hemoglobin",
              value: 10.5,
              unit: "g/dL",
              reference_range: "13.0 - 17.0",
              status: "low",
              plain_explanation: "Hemoglobin is below the listed reference range.",
              possible_reasons: ["Iron, folate, or Vitamin B12 deficiency"],
              doctor_discussion_prompt: "Discuss low Hemoglobin with a General Physician.",
            },
          ],
          overall_summary: "Analyzed 1 parameter(s): 0 normal, 0 high, 1 low.",
          recommended_specialists_to_discuss: ["General Physician"],
          clinical_disclaimer: "Educational interpretation only — NOT a medical diagnosis.",
        },
        mlIntegration: {
          verified_gate_passed: true,
          normalized_lab_features: {
            lab_hemoglobin_g_dl: { value: 10.5, standard_unit: "g/dL", unit_converted: false },
          },
          missing_lab_features: ["lab_wbc_cells_ul"],
          ml_model_invoked: false,
          ml_model_not_invoked_reason: "Submit reported symptoms to run symptom-disease ML prediction.",
          ocr_confidence_summary: { average_ocr_confidence: 0.71, low_confidence_flag: true },
          ml_confidence_summary: { ml_model_invoked: false },
        },
      },
    });

    const { container } = render(
      <ToastProvider>
        <MemoryRouter initialEntries={["/patient/reports"]} future={ROUTER_FUTURE}>
          <MedicalReportsPage />
        </MemoryRouter>
      </ToastProvider>
    );

    await screen.findByText(/Drag & drop your lab report here/i);
    const fileInput = container.querySelector('input[type="file"]');
    const pngFile = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], "cbc_rahul.png", { type: "image/png" });
    fireEvent.change(fileInput, { target: { files: [pngFile] } });

    expect(await screen.findByText(/OCR Confidence: 71%/i)).toBeInTheDocument();
    expect(screen.getByText(/Low OCR Confidence — Manual Verification Required/i)).toBeInTheDocument();
    expect(screen.getByText(/Locked Until Patient Confirms/i)).toBeInTheDocument();

    // Edit misread value 10.2 -> 10.5 and enter printed reference range 13.0 - 17.0
    const valueInput = screen.getByLabelText("Value row 1");
    const refInput = screen.getByLabelText("Reference range row 1");
    fireEvent.change(valueInput, { target: { value: "10.5" } });
    fireEvent.change(refInput, { target: { value: "13.0 - 17.0" } });

    // Status pill updates live to LOW before even saving
    expect(screen.getByText("LOW")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Confirm & Mark Verified/i }));

    await waitFor(() => {
      expect(mockVerifyMedicalReport).toHaveBeenCalledTimes(1);
    });

    expect(await screen.findByText(/Hemoglobin is below the listed reference range/i)).toBeInTheDocument();
    expect(screen.getByText(/Verified Data Active/i)).toBeInTheDocument();
    expect(screen.getByText(/OCR Extraction Confidence/i)).toBeInTheDocument();
    expect(screen.getByText(/ML Prediction Confidence/i)).toBeInTheDocument();
    expect(screen.getByText(/lab_hemoglobin_g_dl: 10.5 g\/dL/i)).toBeInTheDocument();
  });
});
