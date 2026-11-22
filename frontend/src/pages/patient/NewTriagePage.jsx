import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Languages, ShieldAlert } from "lucide-react";
import { createTriageSession } from "../../api/triageApi.js";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent, CardHeader } from "../../components/ui/Card.jsx";
import { DisclaimerBanner, PageHeader } from "../../components/ui/StateFeedback.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";

export default function NewTriagePage() {
  const {
    register,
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
      const created = await createTriageSession({
        language: apiLang,
        chiefComplaint: data.chiefComplaint.trim(),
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
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="Start New Triage Assessment"
        subtitle="Describe what you are experiencing. Our assistant asks one targeted follow-up question at a time."
      />

      <DisclaimerBanner />

      <Card>
        <CardHeader
          title="Chief Complaint Intake"
          subtitle="Supports natural-language English and Hindi/Hinglish symptom descriptions"
        />
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-700">
                  <Languages className="h-3.5 w-3.5 text-teal-600" />
                  Preferred Language
                </label>
                <select
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
                  {...register("language")}
                >
                  <option value="en">English</option>
                  <option value="en-hi">Hindi / Hinglish + English</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Approximate Duration
                </label>
                <select
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
                  {...register("onsetDuration")}
                >
                  <option value="Less than 24 hours">Less than 24 hours</option>
                  <option value="1–3 days">1–3 days</option>
                  <option value="2–4 days">2–4 days</option>
                  <option value="More than 1 week">More than 1 week</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="chiefComplaint" className="mb-1 block text-xs font-medium text-slate-700">
                Describe your main symptom(s) *
              </label>
              <textarea
                id="chiefComplaint"
                rows={4}
                placeholder="Example: Mujhe 4 din se dry cough hai aur raat ko chest mein thoda tightness feel hota hai..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                {...register("chiefComplaint", {
                  required: "Please enter your chief complaint to start triage",
                  minLength: { value: 10, message: "Please share at least a short sentence (10+ chars)" },
                })}
              />
              {errors.chiefComplaint && (
                <p className="mt-1 text-xs text-red-600">{errors.chiefComplaint.message}</p>
              )}
            </div>

            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-900">
              <p className="flex items-center gap-1.5 font-semibold">
                <ShieldAlert className="h-4 w-4 shrink-0 text-red-600" />
                Experiencing an emergency right now?
              </p>
              <p className="mt-1">
                Severe chest pain, trouble breathing, stroke signs (face drooping / slurred speech),
                heavy bleeding, fainting, or self-harm thoughts require immediate emergency services
                (112 / 108 / 911).
              </p>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-slate-700">
              <input
                type="checkbox"
                className="mt-0.5 rounded border-slate-300 text-teal-600"
                {...register("consent", {
                  required: "Please confirm you understand this is a pre-consultation tool",
                })}
              />
              <span>
                I understand this assistant collects symptoms to suggest urgency and specialist
                options, and does not replace a doctor&apos;s diagnosis.
              </span>
            </label>
            {errors.consent && <p className="text-xs text-red-600">{errors.consent.message}</p>}

            <Button type="submit" size="lg" loading={submitting}>
              {submitting ? "Starting Session..." : "Begin Multi-Turn Triage Chat"}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
