import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { ChevronDown, Mail, Sparkles } from "lucide-react";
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
  const [showQuickDemo, setShowQuickDemo] = useState(false);

  const onSubmit = async (data) => {
    setServerError("");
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
      subtitle="Enter your Gmail address and password to continue."
      footer={
        <>
          New to Smart Health Triage?{" "}
          <Link to="/register" className="font-bold text-[#2563EB] hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-3.5" noValidate>
        {serverError && (
          <div
            className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-medium text-red-800"
            role="alert"
          >
            {serverError}
          </div>
        )}

        <div>
          <label htmlFor="email" className="sht-label">
            Gmail Address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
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
          {errors.email && (
            <p className="mt-1 text-xs font-medium text-[#DC2626]">{errors.email.message}</p>
          )}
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

        <div className="flex items-center text-xs">
          <label className="flex items-center gap-2 text-[#64748B]">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-slate-300 text-[#2563EB]"
              {...register("rememberMe")}
            />
            Remember me (30-day refresh)
          </label>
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
        <div className="mt-4">
          <button
            type="button"
            onClick={() => setShowQuickDemo((prev) => !prev)}
            aria-expanded={showQuickDemo}
            className="mx-auto flex items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-semibold text-slate-600 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
          >
            <Sparkles className="h-3 w-3 text-[#4F46E5]" />
            <span>Quick Demo Access</span>
            <ChevronDown
              className={`h-3 w-3 transition-transform duration-200 ${showQuickDemo ? "rotate-180" : ""}`}
            />
          </button>

          {showQuickDemo && (
            <div className="animate-slide-down mt-2.5 space-y-2.5 rounded-2xl border border-slate-200/80 bg-[#F5F8FC] p-3">
              <div className="grid grid-cols-3 gap-1.5">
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
              <div className="grid grid-cols-3 gap-1.5 border-t border-slate-200/80 pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => quickEnter("PATIENT")}>
                  Preview PT
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => quickEnter("DOCTOR")}>
                  Preview DR
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => quickEnter("ADMIN")}>
                  Preview AD
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </AuthShell>
  );
}
