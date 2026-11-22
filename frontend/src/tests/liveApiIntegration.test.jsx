import React from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../context/ToastContext.jsx";
import AppointmentBookingPage from "../pages/patient/AppointmentBookingPage.jsx";
import MedicalReportsPage from "../pages/patient/MedicalReportsPage.jsx";
import TriageResultsPage from "../pages/patient/TriageResultsPage.jsx";

vi.mock("../context/AuthContext.jsx", () => ({
  useAuth: () => ({
    user: { id: "u1", name: "Aarav Sharma", role: "PATIENT" },
    role: "PATIENT",
    isAuthenticated: true,
    isPreviewMode: false,
    isInitializing: false,
    allowPreviewMode: true,
  }),
}));

const mockGetTriageResult = vi.fn();
const mockListTriageSessions = vi.fn();
vi.mock("../api/triageApi.js", () => ({
  getTriageResult: (...args) => mockGetTriageResult(...args),
  listTriageSessions: (...args) => mockListTriageSessions(...args),
}));

const mockSearchDoctors = vi.fn();
const mockGetDoctorSlots = vi.fn();
vi.mock("../api/doctorsApi.js", () => ({
  searchDoctors: (...args) => mockSearchDoctors(...args),
  getDoctorSlots: (...args) => mockGetDoctorSlots(...args),
}));

const mockBookAppointment = vi.fn();
vi.mock("../api/appointmentsApi.js", () => ({
  bookAppointment: (...args) => mockBookAppointment(...args),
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

const ROUTER_FUTURE = { v7_startTransition: true, v7_relativeSplatPath: true };

describe("Authenticated Live API Integration Paths (!isPreviewMode)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders calibrated ML probabilities, contributing features, uncertainty & OOD guardrail on TriageResultsPage", async () => {
    mockGetTriageResult.mockResolvedValueOnce({
      result: {
        _id: "674011111111111111111111",
        createdAt: "2026-11-22T10:00:00.000Z",
        finalUrgency: "URGENT",
        recommendedSpecialization: "Pulmonologist",
        alternativeSpecialization: "General Physician",
        specialistReason: "Top calibrated pattern and airway symptoms match Pulmonologist.",
        chiefComplaint: "Dry cough and shortness of breath",
        duration: "4 days",
        severity: "6 / 10",
        symptoms: ["cough", "shortness_of_breath"],
        relevantHistory: ["asthma"],
        currentMedications: ["Inhaler"],
        possibleConditions: [
          {
            name: "acute bronchitis",
            score: 0.784,
            rank: 1,
            recommendedSpecialization: "Pulmonologist",
            modelNote: "ML pattern score (78.4%) — NOT a clinical diagnosis",
            relevance: "High",
          },
        ],
        mlPredictions: {
          available: true,
          modelVersion: "2.1.0-bernoullinb_alpha0.1-60cls-179sym",
          insufficientInformation: false,
          oodDetected: true,
          oodReasons: ["Joint log-likelihood below 1st percentile threshold"],
          uncertainty: {
            entropy_bits: 0.62,
            shannon_entropy_bits: 0.62,
            confidence_tier: "MODERATE",
          },
          contributingFeatures: [
            { symptom: "shortness_of_breath", contribution_score: 2.34, direction: "supports" },
          ],
        },
        emergencyRules: { triggered: false, actionGuidance: "No emergency red-flag rules triggered." },
        llmAssessment: {
          provider: "deterministic-fallback",
          summary: "Respiratory symptoms persisted for 4 days with asthma history.",
          unansweredQuestionsForDoctor: ["Recent peak flow?"],
        },
        aiSummary: { doctorVerified: false },
      },
    });

    render(
      <ToastProvider>
        <MemoryRouter initialEntries={["/patient/triage/results/674011111111111111111111"]} future={ROUTER_FUTURE}>
          <Routes>
            <Route path="/patient/triage/results/:id" element={<TriageResultsPage />} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    );

    expect(await screen.findByText(/acute bronchitis/i)).toBeInTheDocument();
    expect(screen.getByText(/78.4% · Relevance: High/i)).toBeInTheDocument();
    expect(screen.getByText(/Out-of-Distribution \(OOD\) Symptom Pattern Guardrail/i)).toBeInTheDocument();
    expect(screen.getByText(/shortness of breath \(\+2\.34\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Shannon entropy: 0\.62 bits/i)).toBeInTheDocument();
  });

  it("loads live doctor slots, disables booked slots, submits booking, and handles 409 conflict", async () => {
    mockSearchDoctors.mockResolvedValueOnce({
      doctors: [
        { id: "doc1", name: "Dr. Arjun Kulkarni", specialization: "Pulmonologist", hospital: "CityCare", fee: 700 },
      ],
    });
    mockListTriageSessions.mockResolvedValueOnce({
      sessions: [{ _id: "tri1", chiefComplaint: "Dry cough", resultId: { finalUrgency: "URGENT" } }],
    });
    mockGetDoctorSlots.mockResolvedValue({
      blocked: false,
      slots: [
        { slot: "09:00 AM", available: false, reason: "BOOKED" },
        { slot: "09:30 AM", available: true, reason: null },
      ],
    });
    mockBookAppointment.mockRejectedValueOnce(
      Object.assign(new Error("This slot was just booked. Please select another slot."), { status: 409 })
    );

    render(
      <ToastProvider>
        <MemoryRouter initialEntries={["/patient/appointments/book/doc1"]} future={ROUTER_FUTURE}>
          <Routes>
            <Route path="/patient/appointments/book/:doctorId" element={<AppointmentBookingPage />} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    );

    const bookedBtn = await screen.findByRole("button", { name: "09:00 AM" });
    const openBtn = screen.getByRole("button", { name: "09:30 AM" });
    expect(bookedBtn).toBeDisabled();
    expect(openBtn).not.toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: /Confirm Booking/i }));
    fireEvent.click(await screen.findByRole("button", { name: /Book Appointment/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/This slot was just booked/i);
    expect(mockBookAppointment).toHaveBeenCalledTimes(1);
  });

  it("uploads medical report to /api/reports/upload and allows mandatory patient verification", async () => {
    mockListMedicalReports.mockResolvedValueOnce({ reports: [] });
    mockUploadMedicalReport.mockResolvedValueOnce({
      report: {
        _id: "rep1",
        originalFileName: "cbc_lab.pdf",
        createdAt: "2026-11-22T09:00:00.000Z",
        fileSizeBytes: 2048,
        verificationStatus: "PENDING_VERIFICATION",
        rawOcrText: "Hemoglobin 13.8 g/dL",
        ocrAvailable: true,
        ocrEngine: "pypdf",
        warnings: [],
        structuredFields: [{ name: "Hemoglobin", value: "13.8", unit: "g/dL" }],
      },
    });
    mockVerifyMedicalReport.mockResolvedValueOnce({
      report: {
        _id: "rep1",
        originalFileName: "cbc_lab.pdf",
        createdAt: "2026-11-22T09:00:00.000Z",
        fileSizeBytes: 2048,
        verificationStatus: "VERIFIED_BY_PATIENT",
        patientVerifiedText: "Hemoglobin 13.8 g/dL (verified)",
        rawOcrText: "Hemoglobin 13.8 g/dL",
        ocrAvailable: true,
        ocrEngine: "pypdf",
        warnings: [],
        structuredFields: [],
      },
    });

    const { container } = render(
      <ToastProvider>
        <MemoryRouter initialEntries={["/patient/reports"]} future={ROUTER_FUTURE}>
          <MedicalReportsPage />
        </MemoryRouter>
      </ToastProvider>
    );

    await screen.findByText(/No medical documents uploaded yet/i);
    const fileInput = container.querySelector('input[type="file"]');
    const file = new File(["%PDF-1.4 dummy"], "cbc_lab.pdf", { type: "application/pdf" });
    fireEvent.change(fileInput, { target: { files: [file] } });

    expect(await screen.findByText(/Hemoglobin: 13\.8 g\/dL/i)).toBeInTheDocument();
    const textarea = screen.getByPlaceholderText(/Enter or verify extracted lab report text here/i);
    fireEvent.change(textarea, { target: { value: "Hemoglobin 13.8 g/dL (verified)" } });
    fireEvent.click(screen.getByRole("button", { name: /Confirm & Mark Verified/i }));

    await waitFor(() => {
      expect(mockVerifyMedicalReport).toHaveBeenCalledWith("rep1", {
        verifiedText: "Hemoglobin 13.8 g/dL (verified)",
      });
    });
  });
});
