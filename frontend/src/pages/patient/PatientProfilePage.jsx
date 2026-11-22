import React, { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { getMyUserProfile, updateMyUserProfile } from "../../api/usersApi.js";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent, CardHeader } from "../../components/ui/Card.jsx";
import { ErrorState, PageHeader } from "../../components/ui/StateFeedback.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";

export default function PatientProfilePage() {
  const { user, isPreviewMode } = useAuth();
  const { addToast } = useToast();
  const [loading, setLoading] = useState(!isPreviewMode);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    defaultValues: {
      name: user?.name || "",
      age: user?.age || 29,
      gender: user?.gender || "Male",
      bloodGroup: user?.bloodGroup || "O+",
      phone: user?.phone || "",
      city: user?.city || "",
      allergies: (user?.allergies || []).join(", "),
      chronicConditions: (user?.chronicConditions || []).join(", "),
      emergencyName: user?.emergencyContact?.name || "",
      emergencyPhone: user?.emergencyContact?.phone || "",
    },
  });

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getMyUserProfile();
      const u = data.user || {};
      const p = data.profile || {};
      reset({
        name: u.name || "",
        age: p.age ?? "",
        gender: p.gender || "Male",
        bloodGroup: p.bloodGroup || "",
        phone: u.phone || "",
        city: p.city || "",
        allergies: (p.allergies || []).join(", "),
        chronicConditions: (p.chronicConditions || []).join(", "),
        emergencyName: p.emergencyContact?.name || "",
        emergencyPhone: p.emergencyContact?.phone || "",
      });
    } catch (err) {
      setError(err.message || "Unable to fetch patient profile.");
    } finally {
      setLoading(false);
    }
  }, [reset]);

  useEffect(() => {
    if (!isPreviewMode) {
      loadProfile();
    } else {
      setLoading(false);
    }
  }, [isPreviewMode, loadProfile]);

  const onSubmit = async (formValues) => {
    if (isPreviewMode) {
      addToast({
        type: "success",
        title: "Profile Validated (Phase 1 Preview)",
        message: "Saved locally in preview mode.",
      });
      return;
    }

    setSaving(true);
    try {
      await updateMyUserProfile({
        name: formValues.name,
        age: formValues.age === "" ? undefined : Number(formValues.age),
        gender: formValues.gender,
        bloodGroup: formValues.bloodGroup,
        city: formValues.city,
        allergies: formValues.allergies,
        chronicConditions: formValues.chronicConditions,
        emergencyContact: {
          name: formValues.emergencyName,
          phone: formValues.emergencyPhone,
        },
      });
      addToast({
        type: "success",
        title: "Profile Updated",
        message: "Your patient demographics and clinical baseline are saved.",
      });
    } catch (err) {
      addToast({ type: "error", title: "Save Failed", message: err.message });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <Card className="mx-auto max-w-3xl p-8 text-center text-sm text-slate-500">Loading patient profile...</Card>;
  }

  if (!isPreviewMode && error) {
    return <ErrorState title="Could not load profile" message={error} onRetry={loadProfile} />;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="Patient Profile"
        subtitle="Keep baseline demographics, allergies, and medical history accurate for triage."
      />

      <Card>
        <CardHeader title="Personal & Clinical Baseline" subtitle="Only minimum necessary patient data is stored" />
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Full Name</label>
                <input
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  {...register("name", { required: "Name is required" })}
                />
                {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name.message}</p>}
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Age</label>
                <input
                  type="number"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  {...register("age", { min: 0, max: 120 })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Gender</label>
                <select className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" {...register("gender")}>
                  <option>Male</option>
                  <option>Female</option>
                  <option>Other</option>
                  <option>Prefer not to say</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Blood Group</label>
                <input className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" {...register("bloodGroup")} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Phone</label>
                <input
                  disabled={!isPreviewMode}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                  {...register("phone")}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">City</label>
                <input className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" {...register("city")} />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Known Allergies (comma-separated)</label>
                <input className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" {...register("allergies")} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Chronic Conditions</label>
                <input className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" {...register("chronicConditions")} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Emergency Contact Name</label>
                <input className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" {...register("emergencyName")} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Emergency Contact Phone</label>
                <input className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" {...register("emergencyPhone")} />
              </div>
            </div>

            <Button type="submit" loading={saving}>Save Profile Changes</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
