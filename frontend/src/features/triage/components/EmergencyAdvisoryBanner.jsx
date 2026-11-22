import React from "react";
import { PhoneCall, ShieldAlert } from "lucide-react";
import { Badge } from "../../../components/ui/Badge.jsx";
import { EMERGENCY_NUMBERS_TEXT } from "../engine/constants.js";

export default function EmergencyAdvisoryBanner({ triggeredRules = [] }) {
  const suicideRule = triggeredRules.find((r) => r.ruleId === "R-SUICIDE-01");

  return (
    <div
      className="rounded-xl border-2 border-red-500 bg-red-50 p-4 text-red-900 shadow-sm"
      role="alert"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-red-600" />
          <div className="space-y-1.5">
            <h3 className="text-sm font-bold uppercase tracking-wide text-red-800">
              Emergency Safety Engine Triggered — Immediate Care Advised
            </h3>
            <p className="text-xs leading-relaxed">
              Ordinary triage questions have stopped so emergency care is never delayed. Please{" "}
              <strong>{EMERGENCY_NUMBERS_TEXT}</strong>.
            </p>
            {triggeredRules.length > 0 && (
              <p className="text-xs text-red-800">
                <strong>Triggered rules:</strong>{" "}
                {triggeredRules.map((r) => `${r.ruleId}: ${r.label}`).join(" · ")}
              </p>
            )}
            {suicideRule && (
              <p className="rounded-md border border-red-300 bg-white/80 px-2.5 py-1.5 text-xs font-medium text-red-900">
                {suicideRule.action}
              </p>
            )}
          </div>
        </div>
        <Badge tone="red">
          <PhoneCall className="h-3 w-3" />
          Urgency: EMERGENCY
        </Badge>
      </div>
    </div>
  );
}
