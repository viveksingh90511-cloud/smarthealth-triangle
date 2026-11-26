import React, { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useLocation } from "react-router-dom";
import { getMyDoctorProfile, getSpecializations, updateMyDoctorProfile } from "../../api/doctorsApi.js";
import ProfileHeroBanner from "../../components/profile/ProfileHeroBanner.jsx";
import { StatusBadge } from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent, CardHeader } from "../../components/ui/Card.jsx";
import { CardSkeleton } from "../../components/ui/Skeleton.jsx";
import { ErrorState, PageHeader } from "../../components/ui/StateFeedback.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { MOCK_SPECIALIZATIONS } from "../../mocks/mockDoctors.js";

export default function DoctorProfileSettingsPage() {
  const { user, isPreviewMode, updateUser } = useAuth();
  const { addToast } = useToast();
  const location = useLocation();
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

  useEffect(() => {
    if (!loading && location.state?.focusEdit) {
      const target = document.getElementById("edit-profile");
      target?.scrollIntoView?.({ behavior: "smooth", block: "start" });
      target?.querySelector?.("input")?.focus?.();
    }
  }, [loading, location.state]);

    const onSubmit = async (formValues) => {
      if (isPreviewMode) {
        updateUser({ name: formValues.name });
        addToast({
          type: "success",
          title: "Doctor Profile Saved (Preview)",
          message: "Saved locally in preview mode.",
        });
        return;
      }

    setSaving(true);
    try {
      const res = await updateMyDoctorProfile({
        ...formValues,
        consultationFee: Number(formValues.consultationFee) || 0,
      });
      if (res?.user) {
        updateUser(res.user);
      } else if (formValues.name) {
        updateUser({ name: formValues.name });
      }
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
    return (
      <div className="mx-auto max-w-3xl">
        <CardSkeleton lines={6} />
      </div>
    );
  }

  if (!isPreviewMode && error) {
    return <ErrorState title="Could not load doctor profile" message={error} onRetry={loadProfile} />;
  }

      return (
      <div className="mx-auto max-w-3xl space-y-6">
        <PageHeader
          eyebrow="Clinician Credentials"
          title="Doctor Profile & Credentials"
          subtitle="Manage specialization, clinic affiliation, consultation fee, and bio."
          action={<StatusBadge status={verificationStatus} />}
        />

        <ProfileHeroBanner
          subtitle="Clinical Credentials & Patient Directory Identity"
          extraBadges={<StatusBadge status={verificationStatus} />}
        />

                    <Card id="edit-profile">
                      <CardHeader title="Professional Details" />
                      <CardContent>
                        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                          <div className="grid gap-4 sm:grid-cols-2">
                            <div>
                              <label className="sht-label">Full Name</label>
                              <input className="sht-input" {...register("name")} />
                            </div>
                            <div>
                              <label className="sht-label">Specialization</label>
                              <select className="sht-select" {...register("specialization")}>
                                {specs.map((s) => (
                                  <option key={s.id || s._id || s.name} value={s.name}>{s.name}</option>
                                ))}
                              </select>
              </div>
              <div>
                <label className="sht-label">Qualification</label>
                <input className="sht-input" {...register("qualification")} />
              </div>
              <div>
                <label className="sht-label">Medical Registration No.</label>
                <input className="sht-input" {...register("registrationNumber")} />
              </div>
              <div>
                <label className="sht-label">Hospital / Clinic</label>
                <input className="sht-input" {...register("hospital")} />
              </div>
              <div>
                <label className="sht-label">City</label>
                <input className="sht-input" {...register("city")} />
              </div>
              <div>
                <label className="sht-label">Consultation Fee (₹)</label>
                <input type="number" className="sht-input" {...register("consultationFee")} />
              </div>
            </div>
            <div>
              <label className="sht-label">Biography</label>
              <textarea rows={3} className="sht-input resize-y" {...register("bio")} />
            </div>
            <Button type="submit" loading={saving}>Update Doctor Profile</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
