import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { resetPassword } from "../../api/authApi.js";
import AuthShell from "../../components/auth/AuthShell.jsx";
import PasswordInput from "../../components/auth/PasswordInput.jsx";
import Button from "../../components/ui/Button.jsx";
import { useToast } from "../../context/ToastContext.jsx";

const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,128}$/;

function loadResetSession() {
  try {
    return JSON.parse(sessionStorage.getItem("sht_reset_session") || "null") || {};
  } catch {
    return {};
  }
}

export default function ResetPasswordPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const session = location.state || loadResetSession();
  const { email, resetToken } = session;

  const {
    register,
    watch,
    handleSubmit,
    formState: { errors },
  } = useForm({
    defaultValues: { newPassword: "", confirmNewPassword: "" },
  });

  const newPassword = watch("newPassword");
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");

  if (!email || !resetToken) {
    return (
      <AuthShell
        title="Reset session expired"
        subtitle="Please verify a fresh password-reset OTP to set a new password."
      >
        <Button variant="secondary" className="w-full" onClick={() => navigate("/forgot-password")}>
          Start Password Reset
        </Button>
      </AuthShell>
    );
  }

  const onSubmit = async (data) => {
    setServerError("");
    setSubmitting(true);
    try {
      await resetPassword({
        email,
        resetToken,
        newPassword: data.newPassword,
        confirmNewPassword: data.confirmNewPassword,
      });
      sessionStorage.removeItem("sht_reset_session");
      addToast({
        type: "success",
        title: "Password Reset Successful",
        message: "You can now log in using your new password.",
      });
      navigate("/reset-password-success", { replace: true });
    } catch (err) {
      setServerError(err.message || "Could not reset password.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      stepBadge="Password Recovery · Final Step"
      title="Set a new password"
      subtitle={`Create a strong new password for ${email}. Existing active sessions will be signed out.`}
      footer={
          <Link to="/login" className="font-bold text-[#2563EB] hover:underline">
            Back to Sign In
          </Link>
      }
    >
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            {serverError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800" role="alert">
                  {serverError}
                </div>
        )}

                <PasswordInput
                  id="newPassword"
                  label="New Password *"
                  autoComplete="new-password"
                  placeholder="Enter strong new password"
                  error={errors.newPassword?.message}
                  registration={register("newPassword", {
                    required: "New password is required",
                    pattern: {
                      value: PASSWORD_REGEX,
                      message: "8+ chars with upper, lower, number & special symbol",
                    },
                  })}
                />

                <PasswordInput
                  id="confirmNewPassword"
                  label="Confirm New Password *"
                  autoComplete="new-password"
                  placeholder="Re-enter new password"
                  error={errors.confirmNewPassword?.message}
                  registration={register("confirmNewPassword", {
                    required: "Please confirm your new password",
                    validate: (val) => val === newPassword || "Passwords do not match",
                  })}
                />

                  <p className="text-[11px] text-[#64748B]">
                    Minimum 8 characters including uppercase, lowercase, number, and special symbol.
                  </p>

                  <Button
                    type="submit"
                    variant="secondary"
                    size="lg"
                    loading={submitting}
                    className="w-full"
                  >
                    {submitting ? "Updating Password..." : "Update Password"}
                  </Button>
                </form>
              </AuthShell>
            );
}
