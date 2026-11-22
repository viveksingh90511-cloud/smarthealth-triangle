import React, { useCallback, useEffect, useState } from "react";
import { getMyUserProfile, updateMyUserSettings } from "../../api/usersApi.js";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent, CardHeader } from "../../components/ui/Card.jsx";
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
    return <Card className="mx-auto max-w-3xl p-8 text-center text-sm text-slate-500">Loading settings...</Card>;
  }

  if (!isPreviewMode && error) {
    return <ErrorState title="Could not load settings" message={error} onRetry={loadSettings} />;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="Account & Privacy Settings"
        subtitle="Manage triage language defaults, notifications, and data sharing preferences."
      />

      <Card>
        <CardHeader title="Language & Privacy Controls" />
        <CardContent className="space-y-5 text-sm">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Default Triage Language</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full max-w-xs rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="en">English Only</option>
              <option value="hi-en">English + Hindi / Hinglish</option>
            </select>
          </div>

          <label className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 p-3.5">
            <div>
              <p className="font-medium text-slate-900">Appointment &amp; Reminder Notifications</p>
              <p className="text-xs text-slate-500">Receive alerts when a doctor confirms or updates your booking.</p>
            </div>
            <input
              type="checkbox"
              checked={emailAlerts}
              onChange={(e) => setEmailAlerts(e.target.checked)}
              className="h-4 w-4 text-teal-600"
            />
          </label>

          <label className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 p-3.5">
            <div>
              <p className="font-medium text-slate-900">Allow Authorized Doctors to View Linked Triage Summaries</p>
              <p className="text-xs text-slate-500">Only doctors with an active booked appointment can access your summary.</p>
            </div>
            <input
              type="checkbox"
              checked={shareSummary}
              onChange={(e) => setShareSummary(e.target.checked)}
              className="h-4 w-4 text-teal-600"
            />
          </label>

          <Button loading={saving} onClick={handleSave}>Save Settings</Button>
        </CardContent>
      </Card>
    </div>
  );
}
