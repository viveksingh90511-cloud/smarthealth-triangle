import React from "react";
import { CheckCircle2, Circle, CircleDot, OctagonAlert } from "lucide-react";
import { Badge } from "../../../components/ui/Badge.jsx";
import { Card, CardContent, CardHeader } from "../../../components/ui/Card.jsx";
import { STAGE_LABELS } from "../engine/constants.js";

export default function AssessmentProgressPanel({ stage, stageProgress, checklist }) {
  const completed = checklist.filter((item) => item.status === "answered");
  const pending = checklist.filter((item) => item.status !== "answered");

  return (
    <Card>
      <CardHeader
        title="Assessment Progress"
        subtitle="Stage-by-stage state machine tracker"
        action={<Badge tone={stage === "EMERGENCY_ESCALATED" ? "red" : "teal"}>{STAGE_LABELS[stage] || stage}</Badge>}
      />
      <CardContent className="space-y-4">
        <div className="space-y-1.5">
          {stageProgress.map((step) => (
            <div key={step.key} className="flex items-center gap-2 text-xs">
              {step.status === "done" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-600" />
              ) : step.status === "current" ? (
                <CircleDot className="h-4 w-4 shrink-0 text-sky-600" />
              ) : step.status === "halted" ? (
                <OctagonAlert className="h-4 w-4 shrink-0 text-red-500" />
              ) : (
                <Circle className="h-4 w-4 shrink-0 text-slate-300" />
              )}
              <span
                className={
                  step.status === "current"
                    ? "font-semibold text-sky-800"
                    : step.status === "done"
                      ? "font-medium text-slate-900"
                      : "text-slate-500"
                }
              >
                {step.label}
              </span>
            </div>
          ))}
        </div>

        <div className="border-t border-slate-100 pt-3 space-y-2.5 text-xs">
          <div>
            <p className="font-semibold uppercase tracking-wide text-slate-500 text-[11px]">
              Completed Questions ({completed.length})
            </p>
            {completed.length === 0 ? (
              <p className="mt-1 text-slate-400">None answered yet.</p>
            ) : (
              <ul className="mt-1 space-y-1">
                {completed.map((item) => (
                  <li key={item.id} className="flex justify-between gap-2 text-slate-700">
                    <span className="font-medium">{item.label}</span>
                    <span className="truncate text-right text-teal-700">{item.answerSummary}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <p className="font-semibold uppercase tracking-wide text-slate-500 text-[11px]">
              Pending Questions ({pending.length})
            </p>
            {pending.length === 0 ? (
              <p className="mt-1 text-emerald-700 font-medium">All questions answered.</p>
            ) : (
              <ul className="mt-1 space-y-1 text-slate-500">
                {pending.map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-2">
                    <span>{item.label}</span>
                    {item.status === "current" && (
                      <Badge tone="sky">Current</Badge>
                    )}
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
