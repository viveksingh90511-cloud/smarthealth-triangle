import React from "react";
import { ShieldAlert, ShieldCheck, ShieldQuestion } from "lucide-react";
import { Card, CardContent, CardHeader } from "../../../components/ui/Card.jsx";

const TONE_CLASSES = {
  NOT_SCREENED: "border-slate-200 bg-[#F5F8FC] text-[#172B4D]",
  PARTIAL: "border-amber-200 bg-amber-50 text-amber-950",
  CLEAR: "border-emerald-200 bg-emerald-50 text-emerald-950",
  EMERGENCY: "border-red-300 bg-red-50 text-red-950",
};

const ICON_CLASSES = {
  NOT_SCREENED: "text-[#64748B]",
  PARTIAL: "text-[#F59E0B]",
  CLEAR: "text-[#16A34A]",
  EMERGENCY: "text-[#DC2626]",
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
          <div
            className={`flex items-start gap-3 rounded-xl border p-3.5 text-xs ${TONE_CLASSES[status] || TONE_CLASSES.NOT_SCREENED}`}
          >
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${ICON_CLASSES[status] || ICON_CLASSES.NOT_SCREENED}`} />
            <div>
              <p className="font-bold">{title}</p>
              <p className="mt-1 leading-relaxed opacity-90">{detail}</p>
            </div>
          </div>
      </CardContent>
    </Card>
  );
}
