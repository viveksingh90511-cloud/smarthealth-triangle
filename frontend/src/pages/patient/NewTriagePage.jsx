import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Clock, Languages, ShieldAlert, ShieldCheck, Sparkles } from "lucide-react";
import { sendTriageChatMessage } from "../../api/triageApi.js";
import Button from "../../components/ui/Button.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";

const STARTER_CHIPS = [
  "Dry cough and mild chest tightness for 4 days",
  "Mujhe 3 din se bukhar aur body ache hai",
  "Throbbing headache on right side with nausea",
  "Skin rash and itching since yesterday",
];

export default function NewTriagePage() {
  const {
    register,
    watch,
    setValue,
    handleSubmit,
    formState: { errors },
  } = useForm({
    defaultValues: {
      language: "en-hi",
      chiefComplaint: "",
      onsetDuration: "2–4 days",
      consent: false,
    },
  });
  const navigate = useNavigate();
  const { addToast } = useToast();
  const { isPreviewMode } = useAuth();
  const [submitting, setSubmitting] = useState(false);

  const selectedLang = watch("language");

  const onSubmit = async (data) => {
    if (isPreviewMode) {
      addToast({
        type: "info",
        title: "Triage Session Started (Phase 1 Preview)",
        message: "Redirecting to multi-turn chat interface.",
      });
      navigate("/patient/triage/chat", { state: { initialIntake: data } });
      return;
    }

    setSubmitting(true);
    try {
      const apiLang = data.language === "en" ? "en" : "hi-en";
      const created = await sendTriageChatMessage({
        language: apiLang,
        message: data.chiefComplaint.trim(),
      });
      addToast({
        type: "success",
        title: "Live Triage Session Started",
        message: "Connected to backend Safety Engine & conversational intake.",
      });
      navigate("/patient/triage/chat", {
        state: {
          initialIntake: {
            session: created.session,
            messages: created.messages || [],
            result: created.result || null,
          },
        },
      });
    } catch (err) {
      addToast({
        type: "error",
        title: "Unable to start triage session",
        message: err.message || "Please verify the backend service is running.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      {/* Compact Clinical Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-[#0F172A] to-[#1E3A5F] px-5 py-3.5 text-white shadow-sm">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-cyan-200">
            <Sparkles className="h-3 w-3 text-cyan-300" />
            Step 1 · Structured Intake
          </span>
          <h1 className="mt-1 font-[var(--font-display)] text-xl font-extrabold tracking-tight text-white sm:text-2xl">
            Start New Triage Assessment
          </h1>
          <p className="mt-0.5 text-xs text-slate-300">
            Describe what you are experiencing. Our assistant asks one targeted follow-up question
            at a time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg border border-white/20 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-cyan-200">
            EN + Hinglish
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-200">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Safety Engine Active
          </span>
        </div>
      </div>

      {/* One-Page 2-Column Intake Workspace */}
      <div className="grid items-start gap-4 lg:grid-cols-12">
        {/* Left: Chief Complaint Intake Form */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-8">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-base font-extrabold text-[#102A43]">Chief Complaint Intake</h2>
            <p className="text-xs text-[#64748B]">
              Supports natural-language English and Hindi/Hinglish symptom descriptions
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="mt-4 space-y-4" noValidate>
            <div className="grid gap-3.5 sm:grid-cols-2">
              <div>
                <label className="sht-label flex items-center gap-1.5">
                  <Languages className="h-3.5 w-3.5 text-[#0D9488]" />
                  Preferred Language
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { value: "en", label: "English" },
                    { value: "en-hi", label: "Hindi / Hinglish" },
                  ].map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setValue("language", opt.value)}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                        selectedLang === opt.value
                          ? "border-[#2563EB] bg-[#E0F2FE]/80 text-[#102A43] shadow-xs"
                          : "border-slate-200 bg-[#F5F8FC] text-[#64748B] hover:border-slate-300"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <select aria-label="Preferred Language" className="sr-only" {...register("language")}>
                  <option value="en">English</option>
                  <option value="en-hi">Hindi / Hinglish + English</option>
                </select>
              </div>

              <div>
                <label htmlFor="onsetDuration" className="sht-label flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-[#2563EB]" />
                  Approximate Duration
                </label>
                <select id="onsetDuration" className="sht-select" {...register("onsetDuration")}>
                  <option value="Less than 24 hours">Less than 24 hours</option>
                  <option value="1–3 days">1–3 days</option>
                  <option value="2–4 days">2–4 days</option>
                  <option value="More than 1 week">More than 1 week</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="chiefComplaint" className="sht-label">
                Describe your main symptom(s) *
              </label>
              <textarea
                id="chiefComplaint"
                rows={3}
                placeholder="Example: Mujhe 4 din se dry cough hai aur raat ko chest mein thoda tightness feel hota hai..."
                className="sht-input resize-none"
                {...register("chiefComplaint", {
                  required: "Please enter your chief complaint to start triage",
                  minLength: { value: 10, message: "Please share at least a short sentence (10+ chars)" },
                })}
              />
              {errors.chiefComplaint && (
                <p className="mt-1 text-xs font-medium text-[#DC2626]">{errors.chiefComplaint.message}</p>
              )}

              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#64748B]">
                  <Sparkles className="h-3 w-3 text-[#2563EB]" /> Examples:
                </span>
                {STARTER_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setValue("chiefComplaint", chip, { shouldValidate: true })}
                    className="rounded-full border border-slate-200 bg-[#F5F8FC] px-2.5 py-1 text-[11px] font-medium text-[#172B4D] transition-colors hover:border-[#2563EB]/40 hover:bg-[#E0F2FE]/60"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3 border-t border-slate-100 pt-3">
              <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-xs text-[#172B4D]">
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#0D9488]"
                  {...register("consent", {
                    required: "Please confirm you understand this is a pre-consultation tool",
                  })}
                />
                <span className="leading-relaxed">
                  I understand this assistant collects symptoms to suggest urgency and specialist
                  options, and does not replace a doctor&apos;s diagnosis.
                </span>
              </label>
              {errors.consent && <p className="text-xs font-medium text-[#DC2626]">{errors.consent.message}</p>}

              <Button type="submit" size="md" loading={submitting} className="w-full sm:w-auto">
                {submitting ? "Starting Session..." : "Begin Multi-Turn Triage Chat"}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </form>
        </div>

        {/* Right: Clinical Photo, Emergency Red-Flag Notice & Prototype Disclaimer */}
        <div className="space-y-3.5 lg:col-span-4">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <img
              src="/images/doctor-consultation.jpg"
              alt="Specialist doctor preparing for consultation"
              className="h-32 w-full object-cover"
              loading="eager"
              decoding="async"
            />
            <p className="border-t border-slate-100 px-3.5 py-2 text-[11px] font-medium text-slate-600">
              AI-structured intake prepares concise symptom summaries for specialist review.
            </p>
          </div>

          <div className="rounded-2xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-950">
            <p className="flex items-center gap-1.5 font-bold text-[#DC2626]">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              Experiencing an emergency right now?
            </p>
            <p className="mt-1 leading-relaxed">
              Severe chest pain, trouble breathing, stroke signs (face drooping / slurred speech),
              heavy bleeding, fainting, or self-harm thoughts require immediate emergency services (
              <strong>112 / 108 / 911</strong>).
            </p>
          </div>

          <div className="rounded-2xl border border-sky-200 bg-white p-3.5 text-xs text-slate-700 shadow-xs">
            <p className="flex items-center gap-1.5 font-bold text-[#102A43]">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#2563EB]" />
              Educational &amp; Pre-Consultation Research Prototype
            </p>
            <p className="mt-1 leading-relaxed text-slate-600">
              Smart Health Triage does <strong>not</strong> provide a medical diagnosis. In any
              urgent medical situation, contact local emergency services immediately.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
