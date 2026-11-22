import React from "react";
import { MemoryRouter } from "react-router-dom";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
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
  sendEmailOtp: vi.fn(),
  verifyEmailOtp: vi.fn(),
  sendPhoneOtp: vi.fn(),
  verifyPhoneOtp: vi.fn(),
  loginUser: vi.fn(),
  refreshAuthSession: vi.fn(),
  logoutUser: vi.fn(),
  requestForgotPassword: vi.fn(),
  verifyResetOtp: vi.fn(),
  resetPassword: vi.fn(),
  fetchCurrentUser: vi.fn(),
}));

const ROUTER_FUTURE = { v7_startTransition: true, v7_relativeSplatPath: true };

describe("Authentication Pages & Multi-Step Verification Flows", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.clearAllMocks();
  });

  it("validates registration inputs and navigates to Email OTP page on success", async () => {
    authApi.registerUser.mockResolvedValueOnce({
      user: { email: "aarav@gmail.com", phone: "+919876543210" },
      nextStep: "VERIFY_EMAIL",
      resendCooldownSeconds: 60,
      delivery: { mode: "development", provider: "nodemailer-smtp", message: "Dev mode active", devOtpPreview: "123456" },
    });

    render(
      <MemoryRouter initialEntries={["/register"]} future={ROUTER_FUTURE}>
        <App />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/Full Name/i), { target: { value: "Aarav Sharma" } });
    fireEvent.change(screen.getByLabelText(/Gmail Address/i), { target: { value: "aarav@gmail.com" } });
    fireEvent.change(screen.getByLabelText(/Mobile Number/i), { target: { value: "+919876543210" } });
    fireEvent.change(screen.getByLabelText(/^Password \*/i), { target: { value: "Password@123" } });
    fireEvent.change(screen.getByLabelText(/Confirm Password/i), { target: { value: "Password@123" } });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: /Create Account & Send Email OTP/i }));

    expect(
      await screen.findByRole("heading", { name: /Verify your Gmail address/i })
    ).toBeInTheDocument();
    expect(screen.getByText(/Development Mode/i)).toBeInTheDocument();
  });

  it("verifies email OTP, sends phone OTP, and activates account on mobile OTP", async () => {
    sessionStorage.setItem(
      "sht_pending_verification",
      JSON.stringify({ email: "aarav@gmail.com", phone: "+919876543210" })
    );
    authApi.verifyEmailOtp.mockResolvedValueOnce({
      verified: true,
      emailVerified: true,
      phoneVerified: false,
      phoneMasked: "+91******3210",
      message: "Email verified successfully!",
    });
    authApi.sendPhoneOtp.mockResolvedValueOnce({
      phoneMasked: "+91******3210",
      resendCooldownSeconds: 60,
      delivery: { mode: "development", provider: "msg91", message: "Dev mode SMS" },
    });
    authApi.verifyPhoneOtp.mockResolvedValueOnce({
      verified: true,
      accountStatus: "ACTIVE",
    });

    render(
      <MemoryRouter initialEntries={["/verify-email"]} future={ROUTER_FUTURE}>
        <App />
      </MemoryRouter>
    );

    "123456".split("").forEach((digit, idx) => {
      fireEvent.change(screen.getByLabelText(`OTP digit ${idx + 1}`), { target: { value: digit } });
    });
    fireEvent.click(screen.getByRole("button", { name: /Verify Email OTP/i }));

    expect(
      await screen.findByRole("heading", { name: /Email Verified Successfully!/i })
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Continue to Mobile OTP Verification/i }));

    expect(
      await screen.findByRole("heading", { name: /Verify your mobile number/i })
    ).toBeInTheDocument();
    await waitFor(() => expect(authApi.sendPhoneOtp).toHaveBeenCalledWith("aarav@gmail.com"));

    "654321".split("").forEach((digit, idx) => {
      fireEvent.change(screen.getByLabelText(`OTP digit ${idx + 1}`), { target: { value: digit } });
    });
    fireEvent.click(screen.getByRole("button", { name: /Verify Mobile & Activate Account/i }));

    expect(
      await screen.findByRole("heading", { name: /Account Fully Verified & Active!/i })
    ).toBeInTheDocument();
  });

  it("toggles password visibility, handles unverified login errors, and signs in verified users", async () => {
    const unverifiedErr = new Error("Please verify your email address before signing in.");
    unverifiedErr.code = "EMAIL_NOT_VERIFIED";
    unverifiedErr.email = "aarav@gmail.com";
    authApi.loginUser.mockRejectedValueOnce(unverifiedErr);

    render(
      <MemoryRouter initialEntries={["/login"]} future={ROUTER_FUTURE}>
        <App />
      </MemoryRouter>
    );

    const main = screen.getByRole("main");
    const passwordInput = screen.getByLabelText("Password");
    expect(passwordInput).toHaveAttribute("type", "password");
    fireEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(passwordInput).toHaveAttribute("type", "text");

    fireEvent.change(screen.getByLabelText(/Gmail Address/i), { target: { value: "aarav@gmail.com" } });
    fireEvent.change(passwordInput, { target: { value: "Password@123" } });
    fireEvent.click(within(main).getByRole("button", { name: /^Sign In$/i }));

    expect(await screen.findByRole("button", { name: /Complete Email OTP Verification/i })).toBeInTheDocument();

    authApi.loginUser.mockResolvedValueOnce({
      accessToken: "jwt-access-token",
      user: {
        id: "u1",
        name: "Aarav Sharma",
        email: "aarav@gmail.com",
        role: "PATIENT",
        emailVerified: true,
        phoneVerified: true,
      },
    });
    fireEvent.click(within(main).getByRole("button", { name: /^Sign In$/i }));
    expect(await screen.findByRole("heading", { name: /Patient Dashboard/i })).toBeInTheDocument();
    expect(await screen.findByText(/API: Connected/i)).toBeInTheDocument();
  });

  it("completes forgot-password -> verify reset OTP -> reset password -> success page flow", async () => {
    authApi.requestForgotPassword.mockResolvedValueOnce({
      message: "If an account with that email exists, a 6-digit password reset verification code has been sent.",
      resendCooldownSeconds: 60,
    });
    authApi.verifyResetOtp.mockResolvedValueOnce({
      verified: true,
      resetToken: "reset-token-abc",
    });
    authApi.resetPassword.mockResolvedValueOnce({
      message: "Password reset successful.",
    });

    render(
      <MemoryRouter initialEntries={["/forgot-password"]} future={ROUTER_FUTURE}>
        <App />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/Registered Gmail Address/i), {
      target: { value: "aarav@gmail.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Send Reset OTP/i }));

    expect(
      await screen.findByRole("heading", { name: /Enter reset verification code/i })
    ).toBeInTheDocument();
    "999888".split("").forEach((digit, idx) => {
      fireEvent.change(screen.getByLabelText(`OTP digit ${idx + 1}`), { target: { value: digit } });
    });
    fireEvent.click(screen.getByRole("button", { name: /Verify Reset OTP/i }));

    expect(
      await screen.findByRole("heading", { name: /Set a new password/i })
    ).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/^New Password \*/i), { target: { value: "NewPass@456" } });
    fireEvent.change(screen.getByLabelText(/^Confirm New Password \*/i), { target: { value: "NewPass@456" } });
    fireEvent.click(screen.getByRole("button", { name: /Update Password/i }));

    expect(
      await screen.findByRole("heading", { name: /Password Reset Successful/i })
    ).toBeInTheDocument();
  });
});
