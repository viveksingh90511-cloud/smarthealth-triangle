import React from "react";
import { PhoneCall, ShieldAlert } from "lucide-react";
import { Badge } from "../../../components/ui/Badge.jsx";
import { EMERGENCY_NUMBERS_TEXT } from "../engine/constants.js";

export default function EmergencyAdvisoryBanner({ triggeredRules = [] }) {
  const suicideRule = triggeredRules.find((r) => r.ruleId === "R-SUICIDE-01");

  return (
    <div
      className="animate-fade-in-up rounded-2xl border-2 border-[#DC2626] bg-red-50 p-5 text-red-950 shadow-md"
      role="alert"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#DC2626] text-white">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div className="space-y-1.5">
              <h3 className="text-sm font-extrabold uppercase tracking-wide text-[#DC2626]">
                Emergency Safety Engine Triggered — Immediate Care Advised
              </h3>
              <p className="text-xs leading-relaxed">
                Ordinary triage questions have stopped so emergency care is never delayed. Please{" "}
                <strong>{EMERGENCY_NUMBERS_TEXT}</strong>.
              </p>
              {triggeredRules.length > 0 && (
              <p className="text-xs text-red-900">
                <strong>Triggered rules:</strong>{" "}
                {triggeredRules.map((r) => `${r.ruleId}: ${r.label}`).join(" · ")}
              </p>
            )}
            {suicideRule && (
              <p className="rounded-xl border border-red-300 bg-white px-3 py-2 text-xs font-semibold text-red-900">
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
