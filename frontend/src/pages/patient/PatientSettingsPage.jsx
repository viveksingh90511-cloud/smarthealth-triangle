import React, { useState } from "react";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent, CardHeader } from "../../components/ui/Card.jsx";
import { PageHeader } from "../../components/ui/StateFeedback.jsx";
import { useToast } from "../../context/ToastContext.jsx";

export default function PatientSettingsPage() {
  const { addToast } = useToast();
  const [language, setLanguage] = useState("en-hi");
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [shareSummary, setShareSummary] = useState(true);

  const handleSave = () => {
    addToast({
      type: "success",
      title: "Preferences Updated (Preview)",
      message: "User settings persistence activates in Phase 2.",
    });
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Account & Privacy Settings" subtitle="Manage triage language defaults, notifications, and data sharing preferences." />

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
              <option value="en-hi">English + Hindi / Hinglish</option>
            </select>
          </div>

          <label className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 p-3.5">
            <div>
              <p className="font-medium text-slate-900">Appointment &amp; Reminder Notifications</p>
              <p className="text-xs text-slate-500">Receive alerts when a doctor confirms or updates your booking.</p>
            </div>
            <input type="checkbox" checked={emailAlerts} onChange={(e) => setEmailAlerts(e.target.checked)} className="h-4 w-4 text-teal-600" />
          </label>

          <label className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 p-3.5">
            <div>
              <p className="font-medium text-slate-900">Allow Authorized Doctors to View Linked Triage Summaries</p>
              <p className="text-xs text-slate-500">Only doctors with an active booked appointment can access your summary.</p>
            </div>
            <input type="checkbox" checked={shareSummary} onChange={(e) => setShareSummary(e.target.checked)} className="h-4 w-4 text-teal-600" />
          </label>

          <Button onClick={handleSave}>Save Settings</Button>
        </CardContent>
      </Card>
    </div>
  );
}
