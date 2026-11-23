import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { Mail } from "lucide-react";
import AuthShell from "../../components/auth/AuthShell.jsx";
import PasswordInput from "../../components/auth/PasswordInput.jsx";
import Button from "../../components/ui/Button.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";

export default function LoginPage() {
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm({
    defaultValues: { email: "", password: "", rememberMe: false },
  });

  const { login, loginAsPreviewRole, allowPreviewMode } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");
  const [unverifiedAction, setUnverifiedAction] = useState(null);

  const onSubmit = async (data) => {
    setServerError("");
    setUnverifiedAction(null);
    setIsSubmitting(true);
    try {
      const user = await login({
        email: data.email.trim(),
        password: data.password,
        rememberMe: Boolean(data.rememberMe),
      });
      addToast({
        type: "success",
        title: `Welcome back, ${user.name}`,
        message: "Signed in securely.",
      });
      navigate(`/${user.role.toLowerCase()}/dashboard`);
    } catch (err) {
      setServerError(err.message || "Unable to sign in.");
      if (err.code === "EMAIL_NOT_VERIFIED") {
        setUnverifiedAction({
          label: "Complete Email OTP Verification",
          path: "/verify-email",
          state: { email: err.email || data.email.trim() },
        });
      } else if (err.code === "PHONE_NOT_VERIFIED") {
        setUnverifiedAction({
          label: "Complete Mobile OTP Verification",
          path: "/verify-phone",
          state: { email: err.email || data.email.trim(), phoneMasked: err.phoneMasked },
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const quickEnter = (role) => {
    loginAsPreviewRole(role);
    navigate(`/${role.toLowerCase()}/dashboard`);
  };

  const fillSeededCredentials = (email, password) => {
    setValue("email", email, { shouldValidate: true });
    setValue("password", password, { shouldValidate: true });
  };

  return (
    <AuthShell
      stepBadge="Secure Portal Access"
      title="Sign in to Smart Health Triage"
      subtitle="Enter your verified Gmail address and password to access your healthcare portal."
      footer={
        <>
          New to Smart Health Triage?{" "}
            <Link to="/register" className="font-bold text-[#2563EB] hover:underline">
              Create an account
            </Link>
          </>
      }
    >
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            {serverError && (
              <div className="space-y-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs text-red-800" role="alert">
                <p className="font-medium">{serverError}</p>
                {unverifiedAction && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => navigate(unverifiedAction.path, { state: unverifiedAction.state })}
                  >
                    {unverifiedAction.label}
                  </Button>
                )}
              </div>
            )}

            <div>
                <label htmlFor="email" className="sht-label">
                  Gmail Address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@gmail.com"
                    className="sht-input !pl-10"
                    {...register("email", {
                      required: "Gmail address is required",
                      pattern: {
                        value: /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
                        message: "Enter a valid email address",
                      },
                    })}
                  />
                </div>
                {errors.email && <p className="mt-1 text-xs font-medium text-[#DC2626]">{errors.email.message}</p>}
            </div>

            <PasswordInput
              id="password"
              label="Password"
              autoComplete="current-password"
              error={errors.password?.message}
              registration={register("password", {
                required: "Password is required",
              })}
            />

            <div className="flex items-center justify-between text-xs">
                <label className="flex items-center gap-2 text-[#64748B]">
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-slate-300 text-[#2563EB]"
                    {...register("rememberMe")}
                  />
                  Remember me (30-day refresh)
                </label>
                  <Link to="/forgot-password" className="font-semibold text-[#2563EB] hover:underline">
                    Forgot password?
                  </Link>
                </div>

                <Button
                  type="submit"
                  variant="secondary"
                  size="lg"
                  loading={isSubmitting}
                  className="w-full"
                >
                  {isSubmitting ? "Signing In..." : "Sign In"}
                </Button>
              </form>

              {allowPreviewMode && (
                  <div className="mt-6 space-y-4 rounded-2xl border border-slate-200/80 bg-[#F5F8FC] p-4">
                    <div>
                      <p className="mb-2 text-center text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                        Local Seeded Accounts (Real JWT Login)
                      </p>
                      <div className="grid grid-cols-3 gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => fillSeededCredentials("patient.demo@gmail.com", "Patient@123")}
                        >
                          Fill Patient
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => fillSeededCredentials("doctor.demo@gmail.com", "Doctor@123")}
                        >
                          Fill Doctor
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => fillSeededCredentials("admin.demo@gmail.com", "Admin@123")}
                        >
                          Fill Admin
                        </Button>
                      </div>
                    </div>
                    <div className="border-t border-slate-200/80 pt-3">
                      <p className="mb-2 text-center text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Dev UI Preview Only (Disabled in Production)
                      </p>
                      <div className="grid grid-cols-3 gap-2">
                        <Button type="button" variant="outline" size="sm" onClick={() => quickEnter("PATIENT")}>
                          Patient
                        </Button>
                        <Button type="button" variant="outline" size="sm" onClick={() => quickEnter("DOCTOR")}>
                          Doctor
                        </Button>
                        <Button type="button" variant="outline" size="sm" onClick={() => quickEnter("ADMIN")}>
                          Admin
                        </Button>
                      </div>
                    </div>
                  </div>
      )}
            </AuthShell>
            );
}
