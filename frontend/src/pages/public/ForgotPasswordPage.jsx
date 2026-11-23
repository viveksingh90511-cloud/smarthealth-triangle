import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Mail, RefreshCw } from "lucide-react";
import { requestForgotPassword, verifyResetOtp } from "../../api/authApi.js";
import AuthShell from "../../components/auth/AuthShell.jsx";
import DevDeliveryNotice from "../../components/auth/DevDeliveryNotice.jsx";
import OtpInput from "../../components/auth/OtpInput.jsx";
import Button from "../../components/ui/Button.jsx";
import { useToast } from "../../context/ToastContext.jsx";

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [step, setStep] = useState("REQUEST");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [infoMessage, setInfoMessage] = useState("");
  const [delivery, setDelivery] = useState(null);
  const [cooldown, setCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const id = setInterval(() => setCooldown((c) => Math.max(c - 1, 0)), 1000);
    return () => clearInterval(id);
  }, [cooldown]);

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setError("");
    const trimmed = email.trim();
    if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(trimmed)) {
      setError("Please enter a valid Gmail address.");
      return;
    }

    setLoading(true);
    try {
      const res = await requestForgotPassword(trimmed);
      setInfoMessage(res.message);
      setDelivery(res.delivery || null);
      setCooldown(res.resendCooldownSeconds || 60);
      setStep("VERIFY_OTP");
      addToast({
        type: "info",
        title: "Reset Code Requested",
        message: res.message,
      });
    } catch (err) {
      if (err.retryAfterSeconds) setCooldown(err.retryAfterSeconds);
      setError(err.message || "Could not process password reset request.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError("");
    if (otp.length !== 6) {
      setError("Enter the 6-digit verification code.");
      return;
    }

    setLoading(true);
    try {
      const res = await verifyResetOtp({ email: email.trim(), otp });
      const resetSession = { email: email.trim(), resetToken: res.resetToken };
      sessionStorage.setItem("sht_reset_session", JSON.stringify(resetSession));
      addToast({
        type: "success",
        title: "OTP Verified",
        message: "You may now choose a new password.",
      });
      navigate("/reset-password", { state: resetSession });
    } catch (err) {
      setError(err.message || "Invalid or expired OTP.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      stepBadge={step === "REQUEST" ? "Password Recovery · Step 1" : "Password Recovery · Step 2"}
      title={step === "REQUEST" ? "Forgot your password?" : "Enter reset verification code"}
      subtitle={
        step === "REQUEST"
          ? "Enter your registered Gmail address and we will send a single-use 6-digit reset OTP."
          : "Enter the 6-digit code sent to your email. Codes expire after 5 minutes."
      }
      footer={
          <Link to="/login" className="font-bold text-[#2563EB] hover:underline">
            Back to Sign In
          </Link>
      }
    >
          {error && (
              <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800" role="alert">
                {error}
              </div>
      )}

              {step === "REQUEST" ? (
                <form onSubmit={handleRequestOtp} className="space-y-4">
                  <div>
                      <label htmlFor="forgot-email" className="sht-label">
                        Registered Gmail Address
                      </label>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                        <input
                          id="forgot-email"
                          type="email"
                          autoComplete="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="you@gmail.com"
                          className="sht-input !pl-10"
                        />
                      </div>
                  </div>

                  <Button type="submit" variant="secondary" size="lg" loading={loading} className="w-full">
                    Send Reset OTP
                  </Button>
                </form>
              ) : (
                <form onSubmit={handleVerifyOtp} className="space-y-5">
                  {infoMessage && (
                      <div className="rounded-xl border border-sky-200 bg-[#E0F2FE]/70 px-3.5 py-2.5 text-xs text-[#102A43]">
                        {infoMessage}
                      </div>
          )}

                      <DevDeliveryNotice delivery={delivery} />

                      <div className="space-y-2">
                          <p className="text-center text-xs font-medium text-[#64748B]">
                            6-digit Reset Code for <strong className="text-[#102A43]">{email}</strong>
                          </p>
                          <OtpInput value={otp} onChange={setOtp} disabled={loading} />
                      </div>

                      <Button
                        type="submit"
                        variant="secondary"
                        size="lg"
                        loading={loading}
                        disabled={otp.length !== 6}
                        className="w-full"
                      >
                        Verify Reset OTP
                      </Button>

                        <div className="flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-[#64748B]">
                          <button
                            type="button"
                            onClick={() => {
                              setStep("REQUEST");
                              setOtp("");
                              setError("");
                            }}
                            className="hover:underline"
                          >
                            Use another email
                          </button>
                          <button
                            type="button"
                            disabled={cooldown > 0 || loading}
                            onClick={handleRequestOtp}
                            className="inline-flex items-center gap-1.5 font-semibold text-[#2563EB] hover:underline disabled:cursor-not-allowed disabled:text-slate-400"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend OTP"}
                          </button>
                        </div>
                      </form>
      )}
                    </AuthShell>
                  );
}
