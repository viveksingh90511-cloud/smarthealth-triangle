import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { Mail, Phone, User } from "lucide-react";
import { registerUser } from "../../api/authApi.js";
import AuthShell from "../../components/auth/AuthShell.jsx";
import PasswordInput from "../../components/auth/PasswordInput.jsx";
import Button from "../../components/ui/Button.jsx";
import { useToast } from "../../context/ToastContext.jsx";

const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,128}$/;
const PHONE_REGEX = /^\+[1-9]\d{7,14}$/;

export default function RegisterPage() {
  const {
    register,
    watch,
    handleSubmit,
    formState: { errors },
  } = useForm({
    defaultValues: {
      name: "",
      email: "",
      phone: "+91",
      role: "PATIENT",
      password: "",
      confirmPassword: "",
      acceptTerms: false,
    },
  });

  const password = watch("password");
  const { addToast } = useToast();
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");

  const onSubmit = async (data) => {
    setServerError("");
    setIsSubmitting(true);
    try {
      const cleanedPhone = data.phone.trim().replace(/[\s\-().]/g, "");
      const res = await registerUser({
        name: data.name.trim(),
        email: data.email.trim(),
        phone: cleanedPhone,
        role: data.role,
        password: data.password,
        confirmPassword: data.confirmPassword,
        acceptTerms: Boolean(data.acceptTerms),
      });

      const pending = {
        email: res.user?.email || data.email.trim(),
        phone: res.user?.phone || cleanedPhone,
        delivery: res.delivery || null,
        resendCooldownSeconds: res.resendCooldownSeconds || 60,
      };
      sessionStorage.setItem("sht_pending_verification", JSON.stringify(pending));

      addToast({
        type: "success",
        title: "Account Created — Verify Email",
        message: "A 6-digit verification OTP has been generated for your email address.",
      });
      navigate("/verify-email", { state: pending });
    } catch (err) {
      setServerError(err.message || "Registration failed. Please check your details.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthShell
      stepBadge="Step 1 of 3 · Create Account"
      title="Create your Smart Health account"
      subtitle="Verify your Gmail address and mobile number to activate secure access."
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" className="font-semibold text-sky-700 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {serverError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800" role="alert">
            {serverError}
          </div>
        )}

        <div>
          <label htmlFor="name" className="mb-1 block text-xs font-medium text-slate-700">
            Full Name *
          </label>
          <div className="relative">
            <User className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              id="name"
              type="text"
              placeholder="Aarav Sharma"
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
              {...register("name", {
                required: "Full name is required",
                minLength: { value: 2, message: "Name must be at least 2 characters" },
              })}
            />
          </div>
          {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name.message}</p>}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="reg-email" className="mb-1 block text-xs font-medium text-slate-700">
              Gmail Address *
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                id="reg-email"
                type="email"
                autoComplete="email"
                placeholder="you@gmail.com"
                className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                {...register("email", {
                  required: "Gmail address is required",
                  pattern: {
                    value: /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
                    message: "Enter a valid email address",
                  },
                })}
              />
            </div>
            {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
          </div>

          <div>
            <label htmlFor="reg-phone" className="mb-1 block text-xs font-medium text-slate-700">
              Mobile Number (with country code) *
            </label>
            <div className="relative">
              <Phone className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                id="reg-phone"
                type="tel"
                autoComplete="tel"
                placeholder="+919876543210"
                className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                {...register("phone", {
                  required: "Mobile number with country code is required",
                  validate: (val) =>
                    PHONE_REGEX.test(val.trim().replace(/[\s\-().]/g, "")) ||
                    "Include country code (e.g. +919876543210)",
                })}
              />
            </div>
            {errors.phone && <p className="mt-1 text-xs text-red-600">{errors.phone.message}</p>}
          </div>
        </div>

        <div>
          <label htmlFor="reg-role" className="mb-1 block text-xs font-medium text-slate-700">
            Account Type
          </label>
          <select
            id="reg-role"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-sky-600 focus:outline-none"
            {...register("role")}
          >
            <option value="PATIENT">Patient</option>
            <option value="DOCTOR">Doctor</option>
          </select>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <PasswordInput
            id="reg-password"
            label="Password *"
            autoComplete="new-password"
            placeholder="Strong password"
            error={errors.password?.message}
            registration={register("password", {
              required: "Password is required",
              pattern: {
                value: PASSWORD_REGEX,
                message: "8+ chars with upper, lower, number & symbol",
              },
            })}
          />

          <PasswordInput
            id="confirmPassword"
            label="Confirm Password *"
            autoComplete="new-password"
            placeholder="Re-enter password"
            error={errors.confirmPassword?.message}
            registration={register("confirmPassword", {
              required: "Please confirm your password",
              validate: (val) => val === password || "Passwords do not match",
            })}
          />
        </div>

        <p className="text-[11px] text-slate-500">
          Password requirements: minimum 8 characters, at least 1 uppercase letter, 1 lowercase letter, 1 number, and 1 special symbol.
        </p>

        <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
          <input
            type="checkbox"
            className="mt-0.5 rounded border-slate-300 text-sky-600"
            {...register("acceptTerms", {
              required: "You must accept the Terms and Conditions to register",
            })}
          />
          <span>
            I agree to the Terms and Conditions and understand that Smart Health Triage is a
            pre-consultation educational research prototype, not a medical diagnosis system.
          </span>
        </label>
        {errors.acceptTerms && <p className="text-xs text-red-600">{errors.acceptTerms.message}</p>}

        <Button
          type="submit"
          variant="secondary"
          size="lg"
          loading={isSubmitting}
          className="w-full"
        >
          {isSubmitting ? "Creating Account..." : "Create Account & Send Email OTP"}
        </Button>
      </form>
    </AuthShell>
  );
}
