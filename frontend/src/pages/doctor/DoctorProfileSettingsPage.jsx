import React from "react";
import { useForm } from "react-hook-form";
import { StatusBadge } from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent, CardHeader } from "../../components/ui/Card.jsx";
import { PageHeader } from "../../components/ui/StateFeedback.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { MOCK_SPECIALIZATIONS } from "../../mocks/mockDoctors.js";

export default function DoctorProfileSettingsPage() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const { register, handleSubmit } = useForm({
    defaultValues: {
      name: user?.name || "",
      specialization: user?.specialization || "Cardiologist",
      qualification: user?.qualification || "",
      registrationNumber: user?.registrationNumber || "",
      hospital: user?.hospital || "",
      consultationFee: user?.consultationFee || 800,
      bio: user?.bio || "",
    },
  });

  const onSubmit = () => {
    addToast({
      type: "success",
      title: "Doctor Profile Saved (Preview)",
      message: "Backend profile updates activate in Phase 7.",
    });
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="Doctor Profile & Credentials"
        subtitle="Manage specialization, clinic affiliation, consultation fee, and bio."
        action={<StatusBadge status={user?.verificationStatus || "VERIFIED"} />}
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
                  {MOCK_SPECIALIZATIONS.map((s) => (
                    <option key={s.id} value={s.name}>{s.name}</option>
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
                <label className="mb-1 block text-xs font-medium text-slate-700">Consultation Fee (₹)</label>
                <input type="number" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" {...register("consultationFee")} />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Biography</label>
              <textarea rows={3} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" {...register("bio")} />
            </div>
            <Button type="submit">Update Doctor Profile</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
