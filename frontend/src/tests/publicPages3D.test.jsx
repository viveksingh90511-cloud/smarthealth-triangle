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
  apiClient: {
    get: vi.fn().mockResolvedValue({
      data: { stats: {}, activityChart: [], upcomingAppointments: [], recentSessions: [] },
    }),
    post: vi.fn(),
  },
}));

const ROUTER_FUTURE = { v7_startTransition: true, v7_relativeSplatPath: true };

describe("3D/4D Public Pages Separation, Compact Auth UI & Per-Dashboard 4D Backdrops", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.clearAllMocks();
  });

  it("renders ONLY the 3D Home stage on / and keeps Features, Workflow, and About metrics on dedicated routes", async () => {
    render(
      <MemoryRouter initialEntries={["/"]} future={ROUTER_FUTURE}>
        <App />
      </MemoryRouter>
    );

    expect(
      screen.getByRole("heading", { name: /Your Health, Smarter Decisions/i })
    ).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /^Clinical Features$/i })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: /How Smart Health Triage Works/i })
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Curated Conditions/i)).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", {
        name: /Calibrated ML Predictions With Honest Uncertainty Reporting/i,
      })
    ).not.toBeInTheDocument();

    // Navigate to Features
    fireEvent.click(screen.getByRole("link", { name: /^Features$/i }));
    expect(
      await screen.findByRole("heading", { name: /^Clinical Features$/i })
    ).toBeInTheDocument();
    expect(screen.getByText(/01 \/ 06/)).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: /How Smart Health Triage Works/i })
    ).not.toBeInTheDocument();

    // Interactive next feature step
    fireEvent.click(screen.getByRole("button", { name: /Next feature/i }));
    expect(await screen.findByText(/02 \/ 06/)).toBeInTheDocument();

    // Navigate to Workflow
    fireEvent.click(screen.getByRole("link", { name: /^Workflow$/i }));
    expect(
      await screen.findByRole("heading", { name: /How Smart Health Triage Works/i })
    ).toBeInTheDocument();
    expect(screen.getByText(/Stage 01 of 04/i)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /^Clinical Features$/i })).not.toBeInTheDocument();

    // Navigate to About (has metrics, calibrated ML, and trust sections)
    fireEvent.click(screen.getByRole("link", { name: /^About$/i }));
    expect(
      await screen.findByRole("heading", { name: /About Smart Health Triage/i })
    ).toBeInTheDocument();
    expect(screen.getByText(/Curated Conditions/i)).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: /Calibrated ML Predictions With Honest Uncertainty Reporting/i,
      })
    ).toBeInTheDocument();
  });

  it("renders compact Sign In card without bulky demo blocks until Quick Demo Access is toggled", () => {
    render(
      <MemoryRouter initialEntries={["/login"]} future={ROUTER_FUTURE}>
        <App />
      </MemoryRouter>
    );

    expect(
      screen.getByRole("heading", { name: /Sign in to Smart Health Triage/i })
    ).toBeInTheDocument();
    expect(screen.queryByText(/LOCAL SEEDED ACCOUNTS/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Fill Patient/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Quick Demo Access/i }));
    expect(screen.getByRole("button", { name: /Fill Patient/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Preview PT/i })).toBeInTheDocument();
  });

  it("renders distinct 4D motion backdrops across Patient, Doctor, Admin dashboards and sub-views", async () => {
    localStorage.setItem("sht_phase1_preview_role", "PATIENT");
    const { container, unmount } = render(
      <MemoryRouter initialEntries={["/patient/dashboard"]} future={ROUTER_FUTURE}>
        <App />
      </MemoryRouter>
    );

    expect(await screen.findByRole("heading", { name: /Patient Dashboard/i })).toBeInTheDocument();
    const patientBg = container.querySelector("[data-backdrop-variant='PATIENT_DASHBOARD']");
    expect(patientBg).toHaveAttribute("data-backdrop-image", "/visuals/hospital-patient-3d.jpg");

    // Navigate to Patient Triage subpage -> switches to distinct triage 4D backdrop
    fireEvent.click(screen.getByRole("link", { name: /^New Triage$/i }));
    await screen.findByRole("heading", { name: /Start New Triage Assessment/i });
    const triageBg = container.querySelector("[data-backdrop-variant='PATIENT_TRIAGE']");
    expect(triageBg).toHaveAttribute("data-backdrop-image", "/visuals/bg-patient-3d.jpg");
    unmount();

    localStorage.setItem("sht_phase1_preview_role", "DOCTOR");
    const docRender = render(
      <MemoryRouter initialEntries={["/doctor/dashboard"]} future={ROUTER_FUTURE}>
        <App />
      </MemoryRouter>
    );
    expect(
      await docRender.findByRole("heading", { name: /Doctor Clinical Dashboard/i })
    ).toBeInTheDocument();
    expect(
      docRender.container.querySelector("[data-backdrop-variant='DOCTOR_DASHBOARD']")
    ).toHaveAttribute("data-backdrop-image", "/visuals/hospital-doctor-3d.jpg");
    docRender.unmount();

    localStorage.setItem("sht_phase1_preview_role", "ADMIN");
    const adminRender = render(
      <MemoryRouter initialEntries={["/admin/dashboard"]} future={ROUTER_FUTURE}>
        <App />
      </MemoryRouter>
    );
    expect(
      await adminRender.findByRole("heading", { name: /Admin Operations Dashboard/i })
    ).toBeInTheDocument();
    expect(
      adminRender.container.querySelector("[data-backdrop-variant='ADMIN_DASHBOARD']")
    ).toHaveAttribute("data-backdrop-image", "/visuals/hospital-admin-3d.jpg");
  });
});
