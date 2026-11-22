import React from "react";
import { useForm } from "react-hook-form";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent, CardHeader } from "../../components/ui/Card.jsx";
import { PageHeader } from "../../components/ui/StateFeedback.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";

export default function PatientProfilePage() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const { register, handleSubmit, formState: { errors } } = useForm({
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

  const onSubmit = () => {
    addToast({
      type: "success",
      title: "Profile Validated (Phase 1 Preview)",
      message: "Persistent PatientProfile MongoDB updates activate in Phase 2.",
    });
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Patient Profile" subtitle="Keep baseline demographics, allergies, and medical history accurate for triage." />

      <Card>
        <CardHeader title="Personal & Clinical Baseline" subtitle="Only minimum necessary patient data is stored" />
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Full Name</label>
                <input className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" {...register("name", { required: "Name is required" })} />
                {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name.message}</p>}
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Age</label>
                <input type="number" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" {...register("age", { min: 0, max: 120 })} />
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
                <input className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" {...register("phone")} />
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

            <Button type="submit">Save Profile Changes</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
