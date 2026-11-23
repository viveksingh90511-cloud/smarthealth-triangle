import React from "react";
import { MemoryRouter } from "react-router-dom";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../context/ToastContext.jsx";
import TriageChatPage from "../pages/patient/TriageChatPage.jsx";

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

const mockSendChat = vi.fn();
const mockGetHistory = vi.fn();
const mockDeleteConv = vi.fn();
const mockGetSession = vi.fn();
vi.mock("../api/triageApi.js", () => ({
  sendTriageChatMessage: (...args) => mockSendChat(...args),
  getTriageChatHistory: (...args) => mockGetHistory(...args),
  deleteTriageConversation: (...args) => mockDeleteConv(...args),
  getTriageSession: (...args) => mockGetSession(...args),
  completeTriageSession: vi.fn(),
  createTriageSession: vi.fn(),
  sendTriageMessage: vi.fn(),
  listTriageSessions: vi.fn(),
  getTriageResult: vi.fn(),
  verifyTriageSummary: vi.fn(),
  getMlInfo: vi.fn(),
  getMlMetrics: vi.fn(),
}));

const ROUTER_FUTURE = { v7_startTransition: true, v7_relativeSplatPath: true };

describe("Gemini Conversational Triage UI (Authenticated Live API Mode)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
  });

  it("renders suggested symptom chips, handles natural Hinglish chat, updates memory, and deletes history", async () => {
    mockGetHistory
      .mockResolvedValueOnce({ conversations: [] })
      .mockResolvedValueOnce({
        conversations: [
          {
            conversationId: "conv-1",
            title: "abdominal pain",
            lastMessage: "Kya dard pet ke upper part mein hai?",
            urgency: "ROUTINE",
          },
        ],
      });

    mockSendChat.mockResolvedValueOnce({
      conversationId: "conv-1",
      aiProvider: "gemini:gemini-2.5-flash",
      aiMode: "gemini-live",
      mlUsed: false,
      emergency: false,
      completed: false,
      session: {
        _id: "conv-1",
        stage: "COLLECTING_ASSOCIATED_SYMPTOMS",
        status: "ACTIVE",
        language: "hi-en",
        chiefComplaint: "abdominal pain",
        structuredState: {
          confirmedSymptoms: ["sharp_abdominal_pain"],
          deniedSymptoms: [],
          safetyStatus: "CLEAR",
        },
        memory: {
          symptoms: [{ name: "abdominal pain", location: null, duration: null, severity: null, frequency: null, status: "active" }],
          associatedSymptoms: [],
          detectedLanguage: "hinglish",
        },
      },
      messages: [
        { _id: "m1", sender: "PATIENT", text: "mere pet me dard h", turnNumber: 1, createdAt: "2026-11-23T01:00:00.000Z" },
        {
          _id: "m2",
          sender: "ASSISTANT",
          text: "Samajh gaya. Kya dard pet ke upper part mein hai, lower part mein hai, ya right side mein?",
          turnNumber: 2,
          createdAt: "2026-11-23T01:00:01.000Z",
          structuredData: { language: "hinglish", intent: "symptom_reporting" },
          aiMeta: { mlUsed: false },
        },
      ],
    });
    mockDeleteConv.mockResolvedValueOnce({ message: "Deleted" });

    render(
      <ToastProvider>
        <MemoryRouter initialEntries={["/patient/triage/chat"]} future={ROUTER_FUTURE}>
          <TriageChatPage />
        </MemoryRouter>
      </ToastProvider>
    );

    // Suggested example chips rendered
    for (const label of ["Headache", "Fever", "Stomach pain", "Cough", "Weakness", "Breathing problem"]) {
      expect(await screen.findByRole("button", { name: label })).toBeInTheDocument();
    }

    const input = screen.getByLabelText("Message");
    fireEvent.change(input, { target: { value: "mere pet me dard h" } });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));

    await waitFor(() => {
      expect(mockSendChat).toHaveBeenCalledWith({
        message: "mere pet me dard h",
        conversationId: null,
        language: "hi-en",
      });
    });

    const matches = await screen.findAllByText(/Kya dard pet ke upper part mein hai/i);
    expect(matches.length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Gemini AI \+ Safety \+ ML/i)).toBeInTheDocument();
    expect(screen.getAllByText(/abdominal pain/i).length).toBeGreaterThanOrEqual(1);

    const delBtn = await screen.findByRole("button", { name: /Delete conversation abdominal pain/i });
    fireEvent.click(delBtn);
    await waitFor(() => {
      expect(mockDeleteConv).toHaveBeenCalledWith("conv-1");
    });
  });
});
