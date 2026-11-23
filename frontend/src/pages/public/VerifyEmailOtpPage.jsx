import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { CheckCircle2, Mail, RefreshCw } from "lucide-react";
import { sendEmailOtp, verifyEmailOtp } from "../../api/authApi.js";
import AuthShell from "../../components/auth/AuthShell.jsx";
import DevDeliveryNotice from "../../components/auth/DevDeliveryNotice.jsx";
import OtpInput from "../../components/auth/OtpInput.jsx";
import Button from "../../components/ui/Button.jsx";
import { useToast } from "../../context/ToastContext.jsx";

function loadPending() {
  try {
    return JSON.parse(sessionStorage.getItem("sht_pending_verification") || "null") || {};
  } catch {
    return {};
  }
}

export default function VerifyEmailOtpPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const saved = location.state || loadPending();
  const [email, setEmail] = useState(saved.email || "");
  const [otp, setOtp] = useState("");
  const [delivery, setDelivery] = useState(saved.delivery || null);
  const [cooldown, setCooldown] = useState(saved.email ? saved.resendCooldownSeconds || 60 : 0);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState("");
  const [verifiedInfo, setVerifiedInfo] = useState(null);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const id = setInterval(() => setCooldown((c) => Math.max(c - 1, 0)), 1000);
    return () => clearInterval(id);
  }, [cooldown]);

  const handleVerify = async (e) => {
    e.preventDefault();
    setError("");
    if (!email.trim()) {
      setError("Please enter your registered email address.");
      return;
    }
    if (otp.length !== 6) {
      setError("Please enter the complete 6-digit verification code.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await verifyEmailOtp({ email: email.trim(), otp });
      const nextPending = {
        email: email.trim(),
        phoneMasked: res.phoneMasked,
        emailVerified: true,
      };
      sessionStorage.setItem("sht_pending_verification", JSON.stringify(nextPending));
      setVerifiedInfo(res);
      addToast({
        type: "success",
        title: "Email Verified!",
        message: "Proceeding to mobile number verification.",
      });
    } catch (err) {
      setError(err.message || "Failed to verify OTP.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (!email.trim() || cooldown > 0) return;
    setError("");
    setResending(true);
    try {
      const res = await sendEmailOtp(email.trim());
      setDelivery(res.delivery || null);
      setCooldown(res.resendCooldownSeconds || 60);
      setOtp("");
      addToast({
        type: "info",
        title: "New Email OTP Sent",
        message: "Check your inbox for your fresh 6-digit verification code.",
      });
    } catch (err) {
      if (err.retryAfterSeconds) setCooldown(err.retryAfterSeconds);
      setError(err.message || "Could not resend OTP.");
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthShell
      stepBadge="Step 2 of 3 · Email Verification"
      title="Verify your Gmail address"
      subtitle="Enter the 6-digit verification code sent to your email. Codes expire after 5 minutes."
      footer={
          <Link to="/login" className="font-bold text-[#2563EB] hover:underline">
            Back to Sign In
          </Link>
      }
    >
          {verifiedInfo ? (
                <div className="space-y-4 text-center py-2">
                  <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-[#16A34A]">
                    <CheckCircle2 className="h-7 w-7" />
                  </div>
                  <h2 className="text-lg font-extrabold text-[#102A43]">Email Verified Successfully!</h2>
                  <p className="text-sm text-[#64748B]">{verifiedInfo.message}</p>
                  <Button
                    variant="secondary"
                    size="lg"
                    className="w-full"
                    onClick={() =>
                      navigate("/verify-phone", {
                        state: { email: email.trim(), phoneMasked: verifiedInfo.phoneMasked },
                      })
                    }
                  >
                    Continue to Mobile OTP Verification
                  </Button>
                </div>
                ) : (
                <form onSubmit={handleVerify} className="space-y-5">
                  {error && (
                      <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800" role="alert">
                        {error}
                      </div>
          )}

                      <DevDeliveryNotice delivery={delivery} />

                      <div>
                          <label htmlFor="verify-email" className="sht-label">
                            Registered Gmail Address
                          </label>
                          <div className="relative">
                            <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                            <input
                              id="verify-email"
                              type="email"
                              value={email}
                              onChange={(e) => setEmail(e.target.value)}
                              placeholder="you@gmail.com"
                              className="sht-input !pl-10"
                            />
                          </div>
                      </div>

                      <div className="space-y-2">
                        <p className="text-center text-xs font-semibold text-[#64748B]">Enter 6-digit Email OTP</p>
                        <OtpInput value={otp} onChange={setOtp} disabled={submitting} />
                      </div>

                      <Button
                        type="submit"
                        variant="secondary"
                        size="lg"
                        loading={submitting}
                        disabled={otp.length !== 6}
                        className="w-full"
                      >
                        Verify Email OTP
                      </Button>

                        <div className="flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-[#64748B]">
                          <span>Didn&apos;t receive the code?</span>
                          <button
                            type="button"
                            disabled={cooldown > 0 || resending}
                            onClick={handleResend}
                            className="inline-flex items-center gap-1.5 font-semibold text-[#2563EB] hover:underline disabled:cursor-not-allowed disabled:text-slate-400"
                          >
                            <RefreshCw className={`h-3.5 w-3.5 ${resending ? "animate-spin" : ""}`} />
                            {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend OTP"}
                          </button>
                        </div>
                      </form>
      )}
                    </AuthShell>
                  );
}
