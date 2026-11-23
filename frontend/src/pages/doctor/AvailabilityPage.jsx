import React, { useCallback, useEffect, useState } from "react";
import { getMyDoctorAvailability, updateMyDoctorAvailability } from "../../api/doctorsApi.js";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent, CardHeader } from "../../components/ui/Card.jsx";
import { CardSkeleton } from "../../components/ui/Skeleton.jsx";
import { ErrorState, PageHeader } from "../../components/ui/StateFeedback.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";

const INITIAL_SCHEDULE = [
  { dayOfWeek: 1, day: "Monday", enabled: true, start: "09:00", end: "17:00", slotMinutes: 30 },
  { dayOfWeek: 2, day: "Tuesday", enabled: true, start: "09:00", end: "17:00", slotMinutes: 30 },
  { dayOfWeek: 3, day: "Wednesday", enabled: true, start: "10:00", end: "18:00", slotMinutes: 30 },
  { dayOfWeek: 4, day: "Thursday", enabled: true, start: "09:00", end: "17:00", slotMinutes: 30 },
  { dayOfWeek: 5, day: "Friday", enabled: true, start: "09:00", end: "15:00", slotMinutes: 30 },
  { dayOfWeek: 6, day: "Saturday", enabled: true, start: "10:00", end: "13:00", slotMinutes: 30 },
  { dayOfWeek: 0, day: "Sunday", enabled: false, start: "10:00", end: "13:00", slotMinutes: 30 },
];

export default function AvailabilityPage() {
  const { addToast } = useToast();
  const { isPreviewMode } = useAuth();
  const [schedule, setSchedule] = useState(INITIAL_SCHEDULE);
  const [blockedDatesInput, setBlockedDatesInput] = useState("");
  const [loading, setLoading] = useState(!isPreviewMode);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const loadAvailability = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await getMyDoctorAvailability();
      const av = res.availability;
      if (av?.weeklySchedule?.length) {
        setSchedule(
          av.weeklySchedule.map((entry) => ({
            dayOfWeek: entry.dayOfWeek,
            day: entry.dayName,
            enabled: Boolean(entry.enabled),
            start: entry.startTime || "09:00",
            end: entry.endTime || "17:00",
            slotMinutes: Number(entry.slotMinutes || 30),
          }))
        );
      }
      setBlockedDatesInput((av?.blockedDates || []).join(", "));
    } catch (err) {
      setError(err.message || "Unable to load doctor availability.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isPreviewMode) loadAvailability();
    else setLoading(false);
  }, [isPreviewMode, loadAvailability]);

  const updateDay = (idx, field, value) => {
    setSchedule((prev) => prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row)));
  };

    const handleSave = async () => {
      if (isPreviewMode) {
        addToast({
          type: "success",
          title: "Availability Saved (UI Preview)",
          message: "Updated locally in preview mode.",
        });
        return;
      }

        setSaving(true);
        try {
          const blockedDates = blockedDatesInput
            .split(",")
            .map((s) => s.trim())
            .filter((s) => /^\d{4}-\d{2}-\d{2}$/.test(s));

        await updateMyDoctorAvailability({
          weeklySchedule: schedule.map((r) => ({
            dayOfWeek: r.dayOfWeek,
            dayName: r.day,
            enabled: r.enabled,
            startTime: r.start,
            endTime: r.end,
            slotMinutes: r.slotMinutes,
          })),
          blockedDates,
        });
        addToast({
          type: "success",
          title: "Availability Saved",
          message: "Weekly schedule and blocked dates persisted to MongoDB.",
        });
      } catch (err) {
        addToast({ type: "error", title: "Save Failed", message: err.message });
      } finally {
        setSaving(false);
      }
    };

    if (loading) {
      return (
          <div className="mx-auto max-w-4xl">
            <CardSkeleton lines={7} />
          </div>
          );
  }

                  if (!isPreviewMode && error) {
    return <ErrorState title="Could not load schedule" message={error} onRetry={loadAvailability} />;
  }

                  return (
                  <div className="mx-auto max-w-4xl space-y-6">
                    <PageHeader
                      eyebrow="Clinic Schedule"
                      title="Weekly Availability Management"
                      subtitle="Configure recurring consultation hours, slot duration, and blocked dates."
                      action={<Button loading={saving} onClick={handleSave}>Save Schedule</Button>}
                    />

                    <Card>
                      <CardHeader title="Clinic Hours" subtitle="Patients can only book open, non-overlapping slots" />
                      <CardContent className="divide-y divide-slate-100 p-0">
                        {schedule.map((row, idx) => (
                          <div key={row.day} className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 transition hover:bg-[#F5F8FC]/60">
                            <label className="flex w-36 cursor-pointer items-center gap-3 text-sm font-bold text-[#102A43]">
                              <input
                                type="checkbox"
                                checked={row.enabled}
                                onChange={(e) => updateDay(idx, "enabled", e.target.checked)}
                                className="h-4 w-4 rounded text-[#0D9488]"
                              />
                              {row.day}
                            </label>

                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <input
                                type="time"
                                disabled={!row.enabled}
                                value={row.start}
                                onChange={(e) => updateDay(idx, "start", e.target.value)}
                                className="sht-input !w-auto !py-1.5 text-xs"
                              />
                              <span className="font-medium text-[#64748B]">to</span>
                              <input
                                type="time"
                                disabled={!row.enabled}
                                value={row.end}
                                onChange={(e) => updateDay(idx, "end", e.target.value)}
                                className="sht-input !w-auto !py-1.5 text-xs"
                              />
                              <select
                                disabled={!row.enabled}
                                value={row.slotMinutes}
                                onChange={(e) => updateDay(idx, "slotMinutes", Number(e.target.value))}
                                className="sht-select !w-auto !py-1.5 text-xs"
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

    <Card>
      <CardHeader title="Blocked Dates / Leave" subtitle="Optional comma-separated YYYY-MM-DD dates" />
      <CardContent>
        <input
          type="text"
          value={blockedDatesInput}
          onChange={(e) => setBlockedDatesInput(e.target.value)}
          placeholder="e.g., 2026-12-25, 2027-01-01"
          className="sht-input"
        />
      </CardContent>
    </Card>
    </div >
  );
}
