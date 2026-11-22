import React, { useState } from "react";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent, CardHeader } from "../../components/ui/Card.jsx";
import { PageHeader } from "../../components/ui/StateFeedback.jsx";
import { useToast } from "../../context/ToastContext.jsx";

const INITIAL_SCHEDULE = [
  { day: "Monday", enabled: true, start: "09:00", end: "17:00", slotMinutes: 30 },
  { day: "Tuesday", enabled: true, start: "09:00", end: "17:00", slotMinutes: 30 },
  { day: "Wednesday", enabled: true, start: "10:00", end: "18:00", slotMinutes: 30 },
  { day: "Thursday", enabled: true, start: "09:00", end: "17:00", slotMinutes: 30 },
  { day: "Friday", enabled: true, start: "09:00", end: "15:00", slotMinutes: 30 },
  { day: "Saturday", enabled: true, start: "10:00", end: "13:00", slotMinutes: 30 },
  { day: "Sunday", enabled: false, start: "10:00", end: "13:00", slotMinutes: 30 },
];

export default function AvailabilityPage() {
  const { addToast } = useToast();
  const [schedule, setSchedule] = useState(INITIAL_SCHEDULE);

  const updateDay = (idx, field, value) => {
    setSchedule((prev) => prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row)));
  };

  const handleSave = () => {
    addToast({
      type: "success",
      title: "Availability Saved (UI Preview)",
      message: "DoctorAvailability MongoDB persistence activates in Phase 7.",
    });
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title="Weekly Availability Management"
        subtitle="Configure recurring consultation hours and slot duration."
        action={<Button onClick={handleSave}>Save Schedule</Button>}
      />

      <Card>
        <CardHeader title="Clinic Hours" subtitle="Patients can only book open, non-overlapping slots" />
        <CardContent className="divide-y divide-slate-100 p-0">
          {schedule.map((row, idx) => (
            <div key={row.day} className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5">
              <label className="flex w-32 items-center gap-2.5 text-sm font-medium text-slate-900">
                <input
                  type="checkbox"
                  checked={row.enabled}
                  onChange={(e) => updateDay(idx, "enabled", e.target.checked)}
                  className="h-4 w-4 text-teal-600"
                />
                {row.day}
              </label>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <input
                  type="time"
                  disabled={!row.enabled}
                  value={row.start}
                  onChange={(e) => updateDay(idx, "start", e.target.value)}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 disabled:bg-slate-100"
                />
                <span className="text-slate-500">to</span>
                <input
                  type="time"
                  disabled={!row.enabled}
                  value={row.end}
                  onChange={(e) => updateDay(idx, "end", e.target.value)}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 disabled:bg-slate-100"
                />
                <select
                  disabled={!row.enabled}
                  value={row.slotMinutes}
                  onChange={(e) => updateDay(idx, "slotMinutes", Number(e.target.value))}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 disabled:bg-slate-100"
                >
                  <option value={15}>15 min slots</option>
                  <option value={20}>20 min slots</option>
                  <option value={30}>30 min slots</option>
                  <option value={45}>45 min slots</option>
                </select>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
