import React, { useCallback, useEffect, useState } from "react";
import { getMyUserProfile, updateMyUserSettings } from "../../api/usersApi.js";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent, CardHeader } from "../../components/ui/Card.jsx";
import { CardSkeleton } from "../../components/ui/Skeleton.jsx";
import { ErrorState, PageHeader } from "../../components/ui/StateFeedback.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";

export default function PatientSettingsPage() {
  const { addToast } = useToast();
  const { isPreviewMode } = useAuth();
  const [language, setLanguage] = useState("hi-en");
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [shareSummary, setShareSummary] = useState(true);
  const [loading, setLoading] = useState(!isPreviewMode);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

          const loadSettings = useCallback(async () => {
            setLoading(true);
            setError("");
            try {
              const res = await getMyUserProfile();
              const p = res.profile;
              if (p) {
                if (p.preferredLanguage) setLanguage(p.preferredLanguage);
                if (p.preferences) {
                  if (typeof p.preferences.emailAlerts === "boolean") setEmailAlerts(p.preferences.emailAlerts);
                  if (typeof p.preferences.shareSummaryWithDoctors === "boolean") {
                    setShareSummary(p.preferences.shareSummaryWithDoctors);
                  }
                }
              }
        } catch (err) {
          setError(err.message || "Unable to fetch settings.");
        } finally {
          setLoading(false);
        }
      }, []);

  useEffect(() => {
    if (!isPreviewMode) loadSettings();
    else setLoading(false);
  }, [isPreviewMode, loadSettings]);

    const handleSave = async () => {
      if (isPreviewMode) {
        addToast({
          type: "success",
          title: "Preferences Updated (Preview)",
          message: "Saved locally in preview mode.",
        });
        return;
      }

        setSaving(true);
        try {
          await updateMyUserSettings({
            preferredLanguage: language === "en" ? "en" : "hi-en",
            emailAlerts,
            shareSummaryWithDoctors: shareSummary,
          });
          addToast({
            type: "success",
            title: "Settings Saved",
            message: "Language and privacy preferences updated.",
          });
        } catch (err) {
          addToast({ type: "error", title: "Save Failed", message: err.message });
        } finally {
          setSaving(false);
        }
      };

      if (loading) {
        return (
            <div className="mx-auto max-w-3xl">
              <CardSkeleton lines={5} />
            </div>
            );
  }

                if (!isPreviewMode && error) {
    return <ErrorState title="Could not load settings" message={error} onRetry={loadSettings} />;
  }

                return (
                <div className="mx-auto max-w-3xl space-y-6">
                  <PageHeader
                    eyebrow="Preferences & Consent"
                    title="Account & Privacy Settings"
                    subtitle="Manage triage language defaults, notifications, and data sharing preferences."
                  />

                  <Card>
                    <CardHeader title="Language & Privacy Controls" />
                    <CardContent className="space-y-5 text-sm">
                      <div>
                        <label className="sht-label">Default Triage Language</label>
                        <select
                          value={language}
                          onChange={(e) => setLanguage(e.target.value)}
                          className="sht-select max-w-xs"
                        >
                          <option value="en">English Only</option>
                          <option value="en-hi">English + Hindi / Hinglish</option>
                        </select>
                      </div>

                      <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-[#F5F8FC] p-4 transition hover:border-[#2563EB]/30">
                        <div>
                          <p className="font-bold text-[#102A43]">Appointment &amp; Reminder Notifications</p>
                          <p className="mt-0.5 text-xs text-[#64748B]">Receive alerts when a doctor confirms or updates your booking.</p>
                        </div>
                        <input
                          type="checkbox"
                          checked={emailAlerts}
                          onChange={(e) => setEmailAlerts(e.target.checked)}
                          className="h-4 w-4 rounded text-[#0D9488]"
                        />
                      </label>

                      <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-[#F5F8FC] p-4 transition hover:border-[#2563EB]/30">
                        <div>
                          <p className="font-bold text-[#102A43]">Allow Authorized Doctors to View Linked Triage Summaries</p>
                          <p className="mt-0.5 text-xs text-[#64748B]">Only doctors with an active booked appointment can access your summary.</p>
                        </div>
                        <input
                          type="checkbox"
                          checked={shareSummary}
                          onChange={(e) => setShareSummary(e.target.checked)}
                          className="h-4 w-4 rounded text-[#0D9488]"
                        />
                      </label>

                <Button loading={saving} onClick={handleSave}>Save Settings</Button>
              </CardContent>
            </Card>
          </div>
        );
      }
