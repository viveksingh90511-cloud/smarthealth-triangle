import React from "react";
import { MemoryRouter } from "react-router-dom";
import { fireEvent, render, screen } from "@testing-library/react";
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

describe("Smart Health Triage Frontend — Phase 1 UI & Navigation", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it("renders the Landing Page with clinical disclaimer and role preview CTAs", () => {
    render(
      <MemoryRouter initialEntries={["/"]} future={ROUTER_FUTURE}>
        <App />
      </MemoryRouter>
    );
    expect(screen.getByText(/Safety-First Conversational AI/i)).toBeInTheDocument();
    expect(screen.getByText(/Educational & Pre-Consultation Research Prototype/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Preview Patient Portal/i })).toBeInTheDocument();
  });

  it("redirects unauthenticated access to /patient/dashboard back to /login", () => {
    render(
      <MemoryRouter initialEntries={["/patient/dashboard"]} future={ROUTER_FUTURE}>
        <App />
      </MemoryRouter>
    );
    expect(screen.getByText(/Sign in to Smart Health Triage/i)).toBeInTheDocument();
  });

  it("navigates into Patient Dashboard via Phase 1 preview and displays mock banner", async () => {
    render(
      <MemoryRouter initialEntries={["/"]} future={ROUTER_FUTURE}>
        <App />
      </MemoryRouter>
    );
    fireEvent.click(screen.getByRole("button", { name: /Preview Patient Portal/i }));
    expect(screen.getByRole("heading", { name: /Patient Dashboard/i })).toBeInTheDocument();
    expect(screen.getByText(/Phase 1 Frontend Preview \(Mock Data\)/i)).toBeInTheDocument();
    expect(await screen.findByText(/API: Connected/i)).toBeInTheDocument();
  });

  it("triggers emergency advisory banner in Triage Chat UI preview on red-flag simulation", async () => {
    localStorage.setItem("sht_phase1_preview_role", "PATIENT");
    render(
      <MemoryRouter initialEntries={["/patient/triage/chat"]} future={ROUTER_FUTURE}>
        <App />
      </MemoryRouter>
    );
    expect(await screen.findByText(/API: Connected/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Simulate Red-Flag Advisory/i }));
    expect(screen.getByRole("alert")).toHaveTextContent(/Emergency Safety Engine Triggered/i);
  });

  it("enforces role guard and renders Doctor and Admin dashboards for their respective roles", async () => {
    localStorage.setItem("sht_phase1_preview_role", "DOCTOR");
    const { unmount } = render(
      <MemoryRouter initialEntries={["/admin/dashboard"]} future={ROUTER_FUTURE}>
        <App />
      </MemoryRouter>
    );
    // Doctor trying to visit /admin/dashboard is redirected to /doctor/dashboard
    expect(screen.getByRole("heading", { name: /Doctor Clinical Dashboard/i })).toBeInTheDocument();
    expect(await screen.findByText(/API: Connected/i)).toBeInTheDocument();
    unmount();

    localStorage.setItem("sht_phase1_preview_role", "ADMIN");
    render(
      <MemoryRouter initialEntries={["/admin/dashboard"]} future={ROUTER_FUTURE}>
        <App />
      </MemoryRouter>
    );
    expect(screen.getByRole("heading", { name: /Admin Operations Dashboard/i })).toBeInTheDocument();
    expect(await screen.findByText(/API: Connected/i)).toBeInTheDocument();
  });
});
