import React from "react";
import { ShieldAlert, ShieldCheck, ShieldQuestion } from "lucide-react";
import { Card, CardContent, CardHeader } from "../../../components/ui/Card.jsx";

const TONE_CLASSES = {
  NOT_SCREENED: "border-slate-200 bg-slate-50 text-slate-800",
  PARTIAL: "border-amber-200 bg-amber-50 text-amber-900",
  CLEAR: "border-emerald-200 bg-emerald-50 text-emerald-900",
  EMERGENCY: "border-red-300 bg-red-50 text-red-900",
};

export default function SafetyStatusPanel({ safetySummary }) {
  const { status, title, detail } = safetySummary;
  const Icon =
    status === "EMERGENCY"
      ? ShieldAlert
      : status === "CLEAR"
        ? ShieldCheck
        : ShieldQuestion;

  return (
    <Card>
      <CardHeader title="Safety Engine Status" subtitle="Independent of conversational answers" />
      <CardContent>
        <div className={`flex items-start gap-2.5 rounded-lg border p-3 text-xs ${TONE_CLASSES[status] || TONE_CLASSES.NOT_SCREENED}`}>
          <Icon className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">{title}</p>
            <p className="mt-1 opacity-90">{detail}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
