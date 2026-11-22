import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { CheckCircle2, Mail, RefreshCw, Smartphone } from "lucide-react";
import { sendPhoneOtp, verifyPhoneOtp } from "../../api/authApi.js";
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

export default function VerifyPhoneOtpPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const saved = location.state || loadPending();
  const [email, setEmail] = useState(saved.email || "");
  const [phoneMasked, setPhoneMasked] = useState(saved.phoneMasked || "");
  const [otp, setOtp] = useState("");
  const [delivery, setDelivery] = useState(null);
  const [cooldown, setCooldown] = useState(0);
  const [sending, setSending] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [activated, setActivated] = useState(false);
  const autoSentRef = useRef(false);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const id = setInterval(() => setCooldown((c) => Math.max(c - 1, 0)), 1000);
    return () => clearInterval(id);
  }, [cooldown]);

  const dispatchSmsOtp = useCallback(async (targetEmail) => {
    if (!targetEmail) return;
    setError("");
    setSending(true);
    try {
      const res = await sendPhoneOtp(targetEmail);
      setPhoneMasked(res.phoneMasked || phoneMasked);
      setDelivery(res.delivery || null);
      setCooldown(res.resendCooldownSeconds || 60);
      addToast({
        type: "info",
        title: "Mobile OTP Requested",
        message:
          res.delivery?.mode === "development"
            ? "Development mode active — see setup notice on screen."
            : `SMS OTP sent to ${res.phoneMasked || "your mobile number"}.`,
      });
    } catch (err) {
      if (err.retryAfterSeconds) setCooldown(err.retryAfterSeconds);
      setError(err.message || "Could not send SMS OTP.");
    } finally {
      setSending(false);
    }
  }, [addToast, phoneMasked]);

  useEffect(() => {
    if (saved.email && !autoSentRef.current) {
      autoSentRef.current = true;
      dispatchSmsOtp(saved.email);
    }
  }, [saved.email, dispatchSmsOtp]);

  const handleVerify = async (e) => {
    e.preventDefault();
    setError("");
    if (!email.trim()) {
      setError("Please enter your registered email address.");
      return;
    }
    if (otp.length !== 6) {
      setError("Please enter the 6-digit SMS verification code.");
      return;
    }

    setSubmitting(true);
    try {
      await verifyPhoneOtp({ email: email.trim(), otp });
      sessionStorage.removeItem("sht_pending_verification");
      setActivated(true);
      addToast({
        type: "success",
        title: "Account Activated!",
        message: "Both email and mobile number are verified. You can sign in now.",
      });
    } catch (err) {
      setError(err.message || "Mobile OTP verification failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      stepBadge="Step 3 of 3 · Mobile Verification"
      title="Verify your mobile number"
      subtitle={
        phoneMasked
          ? `Enter the 6-digit SMS code sent to ${phoneMasked} to activate your account.`
          : "Enter the 6-digit SMS OTP sent to your registered mobile number."
      }
      footer={
        <Link to="/login" className="font-semibold text-sky-700 hover:underline">
          Back to Sign In
        </Link>
      }
    >
      {activated ? (
        <div className="space-y-4 text-center">
          <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">Account Fully Verified &amp; Active!</h2>
          <p className="text-sm text-slate-600">
            Your Gmail address and mobile number have both been verified. Sign in to access Smart Health Triage.
          </p>
          <Button variant="secondary" size="lg" className="w-full" onClick={() => navigate("/login")}>
            Go to Sign In
          </Button>
        </div>
      ) : (
        <form onSubmit={handleVerify} className="space-y-5">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800" role="alert">
              {error}
            </div>
          )}

          <DevDeliveryNotice delivery={delivery} />

          <div>
            <label htmlFor="phone-verify-email" className="mb-1 block text-xs font-medium text-slate-700">
              Registered Gmail Address
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                id="phone-verify-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@gmail.com"
                className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-sky-600 focus:outline-none"
              />
            </div>
          </div>

          {phoneMasked && (
            <div className="flex items-center gap-2 rounded-lg bg-sky-50 px-3 py-2 text-xs text-sky-900">
              <Smartphone className="h-4 w-4 text-sky-600" />
              <span>Sending SMS OTP to <strong>{phoneMasked}</strong></span>
            </div>
          )}

          <div className="space-y-2">
            <p className="text-center text-xs font-medium text-slate-600">Enter 6-digit SMS OTP</p>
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
            Verify Mobile &amp; Activate Account
          </Button>

          <div className="flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-600">
            <span>Need a new SMS code?</span>
            <button
              type="button"
              disabled={cooldown > 0 || sending || !email.trim()}
              onClick={() => dispatchSmsOtp(email.trim())}
              className="inline-flex items-center gap-1.5 font-semibold text-sky-700 hover:underline disabled:cursor-not-allowed disabled:text-slate-400"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${sending ? "animate-spin" : ""}`} />
              {sending
                ? "Sending..."
                : cooldown > 0
                  ? `Resend in ${cooldown}s`
                  : "Send / Resend SMS OTP"}
            </button>
          </div>
        </form>
      )}
    </AuthShell>
  );
}
