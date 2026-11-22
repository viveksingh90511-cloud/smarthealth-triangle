import React from "react";
import { MemoryRouter } from "react-router-dom";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App.jsx";

vi.mock("../api/client.js", () => ({
  checkBackendHealth: vi.fn().mockResolvedValue({ status: "ok", phase: 2 }),
  setAccessToken: vi.fn(),
  getAccessToken: vi.fn(),
  setUnauthorizedHandler: vi.fn(),
  apiClient: { get: vi.fn(), post: vi.fn() },
}));

const ROUTER_FUTURE = { v7_startTransition: true, v7_relativeSplatPath: true };

async function renderChatPage() {
  render(
    <MemoryRouter initialEntries={["/patient/triage/chat"]} future={ROUTER_FUTURE}>
      <App />
    </MemoryRouter>
  );
  await screen.findByText(/API: Connected/i);
}

describe("Smart Health Triage Chat UI Integration", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("sht_phase1_preview_role", "PATIENT");
  });

  it("(a) renders intro message and clearly labels the Phase 1 Mock Rule Engine", async () => {
    await renderChatPage();
    expect(screen.getByText(/What is bothering you today\?/i)).toBeInTheDocument();
    expect(screen.getByText(/Phase 1 Mock Rule Engine — not an LLM/i)).toBeInTheDocument();
  });

  it("(b) shows typing indicator, asks screening, and handles 'heelo' without clearing safety", async () => {
    await renderChatPage();
    const input = screen.getByLabelText("Message");
    const sendBtn = screen.getByRole("button", { name: "Send message" });

    fireEvent.change(input, { target: { value: "I have dry cough for 4 days" } });
    fireEvent.click(sendBtn);

    expect(screen.getByTestId("typing-indicator")).toBeInTheDocument();
    await screen.findByText(/severe shortness of breath at rest/i, {}, { timeout: 2000 });

    fireEvent.change(input, { target: { value: "heelo" } });
    fireEvent.click(sendBtn);

    await screen.findByText(/Could you please answer my previous question/i, {}, { timeout: 2000 });
    expect(screen.queryByText(/No red flags reported in screening answers/i)).not.toBeInTheDocument();
  });

  it("(c) disables Send button for empty or whitespace input", async () => {
    await renderChatPage();
    const input = screen.getByLabelText("Message");
    const sendBtn = screen.getByRole("button", { name: "Send message" });

    expect(sendBtn).toBeDisabled();
    fireEvent.change(input, { target: { value: "   " } });
    expect(sendBtn).toBeDisabled();
  });

  it("(d) prevents duplicate submission when Send is clicked twice rapidly", async () => {
    await renderChatPage();
    const input = screen.getByLabelText("Message");
    const sendBtn = screen.getByRole("button", { name: "Send message" });

    fireEvent.change(input, { target: { value: "I have mild headache" } });
    fireEvent.click(sendBtn);
    fireEvent.click(sendBtn);

    await screen.findByText(/severe shortness of breath at rest/i, {}, { timeout: 2000 });
    const list = screen.getByTestId("chat-message-list");
    expect(within(list).getAllByText("I have mild headache")).toHaveLength(1);
  });

  it("(e) restarts conversation only after confirmation modal", async () => {
    await renderChatPage();
    const input = screen.getByLabelText("Message");
    const sendBtn = screen.getByRole("button", { name: "Send message" });

    fireEvent.change(input, { target: { value: "I have fever" } });
    fireEvent.click(sendBtn);
    await screen.findByText(/severe shortness of breath at rest/i, {}, { timeout: 2000 });

    fireEvent.click(screen.getByRole("button", { name: /Restart Conversation/i }));
    expect(screen.getByText(/Restart conversation\?/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Yes, Restart/i }));
    await waitFor(() => {
      expect(screen.queryByText("I have fever")).not.toBeInTheDocument();
    });
    expect(screen.getByText(/What is bothering you today\?/i)).toBeInTheDocument();
  });

  it("(f) triggers emergency alert immediately and disables input on emergency message", async () => {
    await renderChatPage();
    const input = screen.getByLabelText("Message");
    const sendBtn = screen.getByRole("button", { name: "Send message" });

    fireEvent.change(input, { target: { value: "I fainted" } });
    fireEvent.click(sendBtn);

    expect(screen.getByRole("alert")).toHaveTextContent(/Emergency Safety Engine Triggered/i);
    expect(input).toBeDisabled();
  });
});
