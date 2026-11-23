import React from "react";
import { Badge } from "../../../components/ui/Badge.jsx";
import { Card, CardContent, CardHeader } from "../../../components/ui/Card.jsx";
import { CONDITION_BY_KEY, SYMPTOM_BY_KEY } from "../engine/lexicon.js";

function labelOf(key, map) {
  return map[key]?.label || String(key).replaceAll("_", " ");
}

export default function CollectedSymptomsPanel({ state }) {
  const {
    confirmedSymptoms,
    deniedSymptoms,
    duration,
    severity,
    fever,
    medicalHistory,
    memory,
  } = state;

  const memorySymptoms = Array.isArray(memory?.symptoms) ? memory.symptoms : [];
  const associatedSymptoms = Array.isArray(memory?.associatedSymptoms) ? memory.associatedSymptoms : [];

  return (
    <Card>
      <CardHeader
        title="Collected Symptom Memory"
        subtitle={
          memory?.detectedLanguage
            ? `Context retained · Language: ${memory.detectedLanguage}`
            : "Structured state updated across conversation"
        }
      />
        <CardContent className="space-y-3 text-xs text-[#172B4D]">
          {memorySymptoms.length > 0 ? (
            <div className="space-y-2">
              <span className="font-bold text-[#102A43]">Active Symptom Context:</span>
              {memorySymptoms.map((sym, idx) => (
                <div
                  key={`${sym.name}-${idx}`}
                  className="rounded-xl border border-slate-200 bg-[#F5F8FC] p-2.5 space-y-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="font-bold capitalize text-[#102A43]">{sym.name}</span>
                    {sym.status && sym.status !== "active" && (
                      <Badge tone="emerald" className="capitalize">
                        {sym.status}
                      </Badge>
                    )}
                  </div>
                  <p className="text-[11px] text-[#64748B]">
                    {[
                      sym.location ? `Location: ${sym.location}` : null,
                      sym.duration ? `Duration: ${sym.duration}` : null,
                      sym.frequency ? `Pattern: ${sym.frequency}` : null,
                      sym.severity ? `Severity: ${sym.severity}` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ") || "Collecting follow-up details..."}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div>
              <span className="font-bold text-[#102A43]">Confirmed Symptoms:</span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {confirmedSymptoms.length === 0 ? (
                <span className="text-[#64748B]">Pending</span>
                ) : (
                  confirmedSymptoms.map((key) => (
                    <Badge key={key} tone="teal">
                      {labelOf(key, SYMPTOM_BY_KEY)}
                    </Badge>
                  ))
                )}
              </div>
            </div>
          )}

        {associatedSymptoms.length > 0 && (
          <div>
            <span className="font-bold text-[#102A43]">Associated Symptoms:</span>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {associatedSymptoms.map((a) => (
                <Badge key={a} tone="sky">
                  {a}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {deniedSymptoms.length > 0 && (
          <div>
            <span className="font-bold text-[#102A43]">Denied Symptoms:</span>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {deniedSymptoms.map((key) => (
                <Badge key={key} tone="slate">
                  no {labelOf(key, SYMPTOM_BY_KEY)}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {memory?.specialistRecommendation && (
          <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-2.5">
            <span className="block text-[10px] font-bold uppercase text-[#0D9488]">
              Specialist Suggestion
            </span>
            <span className="font-bold text-[#102A43]">{memory.specialistRecommendation}</span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#F5F8FC] p-3">
          <p>
            <span className="block text-[10px] font-bold uppercase text-[#64748B]">Duration</span>
            <span className="font-semibold text-[#102A43]">
              {duration ? duration.text : <span className="font-normal text-[#64748B]">Pending</span>}
            </span>
          </p>
          <p>
            <span className="block text-[10px] font-bold uppercase text-[#64748B]">Severity</span>
            <span className="font-semibold text-[#102A43]">
              {severity ? (
                `${severity.approximate ? "~" : ""}${severity.value} / 10`
              ) : (
                <span className="font-normal text-[#64748B]">Pending</span>
              )}
            </span>
          </p>
          <p className="col-span-2 pt-1">
            <span className="font-bold text-[#102A43]">Fever:</span>{" "}
            {fever === null ? (
              <span className="text-[#64748B]">Pending</span>
            ) : fever ? (
              <span className="font-semibold text-[#F59E0B]">Present</span>
            ) : (
              <span className="font-semibold text-[#16A34A]">Absent</span>
            )}
          </p>
        </div>

        <div>
          <span className="font-bold text-[#102A43]">Medical History:</span>{" "}
          {medicalHistory.conditions.length > 0 ? (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {medicalHistory.conditions.map((c) => (
                <Badge key={c} tone="sky">
                  {labelOf(c, CONDITION_BY_KEY)}
                </Badge>
              ))}
            </div>
          ) : medicalHistory.noneReported ? (
            <span className="text-[#64748B]">None reported</span>
          ) : medicalHistory.denied.length > 0 ? (
            <span className="text-[#64748B]">
              No {medicalHistory.denied.map((c) => labelOf(c, CONDITION_BY_KEY)).join(", ")}
            </span>
          ) : (
            <span className="text-[#64748B]">Pending</span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
