import React, { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { getMyDoctorProfile, getSpecializations, updateMyDoctorProfile } from "../../api/doctorsApi.js";
import { StatusBadge } from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent, CardHeader } from "../../components/ui/Card.jsx";
import { ErrorState, PageHeader } from "../../components/ui/StateFeedback.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { MOCK_SPECIALIZATIONS } from "../../mocks/mockDoctors.js";

export default function DoctorProfileSettingsPage() {
  const { user, isPreviewMode } = useAuth();
  const { addToast } = useToast();
  const [specs, setSpecs] = useState(() => (isPreviewMode ? MOCK_SPECIALIZATIONS : []));
  const [verificationStatus, setVerificationStatus] = useState(user?.verificationStatus || "PENDING");
  const [loading, setLoading] = useState(!isPreviewMode);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const { register, handleSubmit, reset } = useForm({
    defaultValues: {
      name: user?.name || "",
      specialization: user?.specialization || "Cardiologist",
      qualification: user?.qualification || "",
      registrationNumber: user?.registrationNumber || "",
      hospital: user?.hospital || "",
      city: user?.city || "",
      consultationFee: user?.consultationFee || 800,
      bio: user?.bio || "",
    },
  });

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [profRes, specsRes] = await Promise.all([getMyDoctorProfile(), getSpecializations()]);
      const u = profRes.user || {};
      const p = profRes.profile || {};
      setSpecs(specsRes.specializations || []);
      setVerificationStatus(p.verificationStatus || "PENDING");
      reset({
        name: u.name || "",
        specialization: p.specializationName || "General Physician",
        qualification: p.qualification || "",
        registrationNumber: p.registrationNumber || "",
        hospital: p.hospital || "",
        city: p.city || "",
        consultationFee: p.consultationFee ?? 700,
        bio: p.bio || "",
      });
    } catch (err) {
      setError(err.message || "Unable to load doctor profile.");
    } finally {
      setLoading(false);
    }
  }, [reset]);

  useEffect(() => {
    if (!isPreviewMode) loadProfile();
    else {
      setSpecs(MOCK_SPECIALIZATIONS);
      setLoading(false);
    }
  }, [isPreviewMode, loadProfile]);

  const onSubmit = async (formValues) => {
    if (isPreviewMode) {
      addToast({
        type: "success",
        title: "Doctor Profile Saved (Preview)",
        message: "Saved locally in preview mode.",
      });
      return;
    }

    setSaving(true);
    try {
      await updateMyDoctorProfile({
        ...formValues,
        consultationFee: Number(formValues.consultationFee) || 0,
      });
      addToast({
        type: "success",
        title: "Doctor Profile Updated",
        message: "Credentials and fee updated in MongoDB.",
      });
    } catch (err) {
      addToast({ type: "error", title: "Update Failed", message: err.message });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <Card className="mx-auto max-w-3xl p-8 text-center text-sm text-slate-500">Loading doctor profile...</Card>;
  }

  if (!isPreviewMode && error) {
    return <ErrorState title="Could not load doctor profile" message={error} onRetry={loadProfile} />;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="Doctor Profile & Credentials"
        subtitle="Manage specialization, clinic affiliation, consultation fee, and bio."
        action={<StatusBadge status={verificationStatus} />}
      />

      <Card>
        <CardHeader title="Professional Details" />
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Full Name</label>
                <input className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" {...register("name")} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Specialization</label>
                <select className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" {...register("specialization")}>
                  {specs.map((s) => (
                    <option key={s.id || s._id || s.name} value={s.name}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Qualification</label>
                <input className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" {...register("qualification")} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Medical Registration No.</label>
                <input className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" {...register("registrationNumber")} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Hospital / Clinic</label>
                <input className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" {...register("hospital")} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">City</label>
                <input className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" {...register("city")} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Consultation Fee (₹)</label>
                <input type="number" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" {...register("consultationFee")} />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Biography</label>
              <textarea rows={3} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" {...register("bio")} />
            </div>
            <Button type="submit" loading={saving}>Update Doctor Profile</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
