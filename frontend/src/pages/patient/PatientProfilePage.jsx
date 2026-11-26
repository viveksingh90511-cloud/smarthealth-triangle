import React, { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useLocation } from "react-router-dom";
import { UserCheck } from "lucide-react";
import { getMyUserProfile, updateMyUserProfile } from "../../api/usersApi.js";
import ProfileHeroBanner from "../../components/profile/ProfileHeroBanner.jsx";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent, CardHeader } from "../../components/ui/Card.jsx";
import { CardSkeleton } from "../../components/ui/Skeleton.jsx";
import { ErrorState, PageHeader } from "../../components/ui/StateFeedback.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";

export default function PatientProfilePage() {
  const { user, isPreviewMode, updateUser } = useAuth();
  const { addToast } = useToast();
  const location = useLocation();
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
          title: "Profile Validated (Phase 1 Preview)",
          message: "Saved locally in preview mode.",
        });
        return;
      }

    setSaving(true);
    try {
      const res = await updateMyUserProfile({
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
      if (res?.user) {
        updateUser(res.user);
      } else if (formValues.name) {
        updateUser({ name: formValues.name });
      }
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
    return (
      <div className="mx-auto max-w-3xl">
        <CardSkeleton lines={6} />
      </div>
    );
  }

  if (!isPreviewMode && error) {
    return <ErrorState title="Could not load profile" message={error} onRetry={loadProfile} />;
  }

      return (
      <div className="mx-auto max-w-3xl space-y-6">
        <PageHeader
          eyebrow="Patient Demographics"
          title="Patient Profile"
          subtitle="Keep baseline demographics, allergies, and medical history accurate for triage."
        />

        <ProfileHeroBanner subtitle="Pre-Consultation Patient Identity & Clinical Baseline" />

              <Card id="edit-profile">
                <CardHeader
                  title="Personal & Clinical Baseline"
                  subtitle="Only minimum necessary patient data is stored"
                  action={
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E0F2FE] text-[#2563EB]">
                      <UserCheck className="h-4 w-4" />
                    </div>
                  }
                />
                <CardContent>
                  <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="sht-label">Full Name</label>
                        <input className="sht-input" {...register("name", { required: "Name is required" })} />
                        {errors.name && <p className="mt-1 text-xs text-[#DC2626]">{errors.name.message}</p>}
                      </div>
                      <div>
                        <label className="sht-label">Age</label>
                        <input type="number" className="sht-input" {...register("age", { min: 0, max: 120 })} />
                      </div>
                      <div>
                        <label className="sht-label">Gender</label>
                        <select className="sht-select" {...register("gender")}>
                          <option>Male</option>
                          <option>Female</option>
                          <option>Other</option>
                          <option>Prefer not to say</option>
                        </select>
                      </div>
                      <div>
                        <label className="sht-label">Blood Group</label>
                        <input className="sht-input" {...register("bloodGroup")} />
                      </div>
                      <div>
                        <label className="sht-label">Phone</label>
                        <input disabled={!isPreviewMode} className="sht-input" {...register("phone")} />
                      </div>
                      <div>
                        <label className="sht-label">City</label>
                        <input className="sht-input" {...register("city")} />
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="sht-label">Known Allergies (comma-separated)</label>
                        <input className="sht-input" {...register("allergies")} />
                      </div>
                      <div>
                        <label className="sht-label">Chronic Conditions</label>
                        <input className="sht-input" {...register("chronicConditions")} />
                      </div>
                      <div>
                        <label className="sht-label">Emergency Contact Name</label>
                        <input className="sht-input" {...register("emergencyName")} />
                      </div>
                      <div>
                        <label className="sht-label">Emergency Contact Phone</label>
                        <input className="sht-input" {...register("emergencyPhone")} />
                      </div>
                    </div>

            <Button type="submit" loading={saving}>Save Profile Changes</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
