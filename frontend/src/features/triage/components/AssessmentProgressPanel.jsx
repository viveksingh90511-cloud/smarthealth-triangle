import React from "react";
import { CheckCircle2, Circle, CircleDot, OctagonAlert } from "lucide-react";
import { Badge } from "../../../components/ui/Badge.jsx";
import { Card, CardContent, CardHeader } from "../../../components/ui/Card.jsx";
import { STAGE_LABELS } from "../engine/constants.js";

export default function AssessmentProgressPanel({ stage, stageProgress, checklist }) {
  const completed = checklist.filter((item) => item.status === "answered");
  const pending = checklist.filter((item) => item.status !== "answered");
  const pct = checklist.length > 0 ? Math.round((completed.length / checklist.length) * 100) : 0;

  return (
    <Card>
      <CardHeader
        title="Assessment Progress"
        subtitle={`${completed.length} of ${checklist.length} clinical fields collected`}
        action={<Badge tone={stage === "EMERGENCY_ESCALATED" ? "red" : "teal"}>{STAGE_LABELS[stage] || stage}</Badge>}
      />
      <CardContent className="space-y-4">
          <div>
            <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-[#64748B]">
              <span>Intake Completeness</span>
              <span className="text-[#102A43] tabular-nums">{pct}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all duration-300 ${stage === "EMERGENCY_ESCALATED"
                    ? "bg-[#DC2626]"
                    : "bg-gradient-to-r from-[#2563EB] to-[#0D9488]"
                  }`}
                style={{ width: `${Math.max(5, pct)}%` }}
              />
            </div>
          </div>

          <div className="space-y-2">
            {stageProgress.map((step) => (
            <div key={step.key} className="flex items-center gap-2.5 text-xs">
              {step.status === "done" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0D9488]" />
              ) : step.status === "current" ? (
                <CircleDot className="h-4 w-4 shrink-0 text-[#2563EB]" />
              ) : step.status === "halted" ? (
                <OctagonAlert className="h-4 w-4 shrink-0 text-[#DC2626]" />
              ) : (
                <Circle className="h-4 w-4 shrink-0 text-slate-300" />
              )}
              <span
                className={
                  step.status === "current"
                    ? "font-bold text-[#2563EB]"
                    : step.status === "done"
                      ? "font-semibold text-[#102A43]"
                      : "text-[#64748B]"
                }
              >
                {step.label}
              </span>
            </div>
          ))}
        </div>

        <div className="border-t border-slate-100 pt-3.5 space-y-3 text-xs">
          <div>
            <p className="font-bold uppercase tracking-wider text-[#64748B] text-[10px]">
              Completed Questions ({completed.length})
            </p>
            {completed.length === 0 ? (
              <p className="mt-1 text-slate-400">None answered yet.</p>
            ) : (
              <ul className="mt-1.5 space-y-1">
                {completed.map((item) => (
                  <li key={item.id} className="flex justify-between gap-2 text-[#172B4D]">
                    <span className="font-medium">{item.label}</span>
                    <span className="truncate text-right font-semibold text-[#0D9488]">{item.answerSummary}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <p className="font-bold uppercase tracking-wider text-[#64748B] text-[10px]">
              Pending Questions ({pending.length})
            </p>
            {pending.length === 0 ? (
              <p className="mt-1 font-semibold text-[#16A34A]">All questions answered.</p>
            ) : (
              <ul className="mt-1.5 space-y-1 text-[#64748B]">
                {pending.map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-2">
                    <span>{item.label}</span>
                    {item.status === "current" && <Badge tone="sky">Current</Badge>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
