import React from "react";
import { MemoryRouter } from "react-router-dom";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App.jsx";
import * as authApi from "../api/authApi.js";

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

vi.mock("../api/authApi.js", () => ({
  registerUser: vi.fn(),
  loginUser: vi.fn(),
  refreshAuthSession: vi.fn(),
  logoutUser: vi.fn(),
  fetchCurrentUser: vi.fn(),
}));

const ROUTER_FUTURE = { v7_startTransition: true, v7_relativeSplatPath: true };

describe("Authentication Pages & Direct Registration/Login Flows", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.clearAllMocks();
  });

  it("validates registration inputs and navigates directly to Sign In without OTP", async () => {
    authApi.registerUser.mockResolvedValueOnce({
      user: { email: "aarav@gmail.com" },
      nextStep: "LOGIN",
      message: "Registration successful! You can now sign in.",
    });

    render(
      <MemoryRouter initialEntries={["/register"]} future={ROUTER_FUTURE}>
        <App />
      </MemoryRouter>
    );

    expect(screen.queryByText(/OTP/i)).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Full Name/i), { target: { value: "Aarav Sharma" } });
    fireEvent.change(screen.getByLabelText(/Gmail Address/i), { target: { value: "aarav@gmail.com" } });
    fireEvent.change(screen.getByLabelText(/^Password \*/i), { target: { value: "Password@123" } });
    fireEvent.change(screen.getByLabelText(/Confirm Password/i), { target: { value: "Password@123" } });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: /^Create Account$/i }));

    expect(
      await screen.findByRole("heading", { name: /Sign in to Smart Health Triage/i })
    ).toBeInTheDocument();
  });

  it("toggles password visibility, shows invalid credentials, and signs in registered users", async () => {
    const badCredsErr = new Error("Invalid email or password.");
    badCredsErr.code = "INVALID_CREDENTIALS";
    authApi.loginUser.mockRejectedValueOnce(badCredsErr);

    render(
      <MemoryRouter initialEntries={["/login"]} future={ROUTER_FUTURE}>
        <App />
      </MemoryRouter>
    );

    expect(screen.queryByText(/Forgot password/i)).not.toBeInTheDocument();

    const main = screen.getByRole("main");
    const passwordInput = screen.getByLabelText("Password");
    expect(passwordInput).toHaveAttribute("type", "password");
    fireEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(passwordInput).toHaveAttribute("type", "text");

    fireEvent.change(screen.getByLabelText(/Gmail Address/i), { target: { value: "aarav@gmail.com" } });
    fireEvent.change(passwordInput, { target: { value: "Password@123" } });
    fireEvent.click(within(main).getByRole("button", { name: /^Sign In$/i }));

    expect(await screen.findByText(/Invalid email or password\./i)).toBeInTheDocument();

    authApi.loginUser.mockResolvedValueOnce({
      accessToken: "jwt-access-token",
      user: {
        id: "u1",
        name: "Aarav Sharma",
        email: "aarav@gmail.com",
        role: "PATIENT",
      },
    });
    fireEvent.click(within(main).getByRole("button", { name: /^Sign In$/i }));
    expect(await screen.findByRole("heading", { name: /Patient Dashboard/i })).toBeInTheDocument();
    expect(await screen.findByText(/API: Connected/i)).toBeInTheDocument();
  });

  it("redirects removed OTP routes to Landing Page", async () => {
    render(
      <MemoryRouter initialEntries={["/verify-email"]} future={ROUTER_FUTURE}>
        <App />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole("heading", { name: /Your Health, Smarter Decisions/i })
    ).toBeInTheDocument();
  });
});
