import React from "react";
import { Badge } from "../../../components/ui/Badge.jsx";
import { Card, CardContent, CardHeader } from "../../../components/ui/Card.jsx";
import { CONDITION_BY_KEY, SYMPTOM_BY_KEY } from "../engine/lexicon.js";

function labelOf(key, map) {
  return map[key]?.label || key.replaceAll("_", " ");
}

export default function CollectedSymptomsPanel({ state }) {
  const {
    confirmedSymptoms,
    deniedSymptoms,
    duration,
    severity,
    fever,
    medicalHistory,
  } = state;

  return (
    <Card>
      <CardHeader
        title="Collected Symptom Record"
        subtitle="Structured state updated only on validated answers"
      />
      <CardContent className="space-y-3 text-xs text-slate-700">
        <div>
          <span className="font-semibold text-slate-900">Confirmed Symptoms:</span>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {confirmedSymptoms.length === 0 ? (
              <span className="text-slate-400">Pending</span>
            ) : (
              confirmedSymptoms.map((key) => (
                <Badge key={key} tone="teal">
                  {labelOf(key, SYMPTOM_BY_KEY)}
                </Badge>
              ))
            )}
          </div>
        </div>

        {deniedSymptoms.length > 0 && (
          <div>
            <span className="font-semibold text-slate-900">Denied Symptoms:</span>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {deniedSymptoms.map((key) => (
                <Badge key={key} tone="slate">
                  no {labelOf(key, SYMPTOM_BY_KEY)}
                </Badge>
              ))}
            </div>
          </div>
        )}

        <p>
          <span className="font-semibold text-slate-900">Duration:</span>{" "}
          {duration ? duration.text : <span className="text-slate-400">Pending</span>}
        </p>

        <p>
          <span className="font-semibold text-slate-900">Severity:</span>{" "}
          {severity ? (
            `${severity.approximate ? "~" : ""}${severity.value} / 10`
          ) : (
            <span className="text-slate-400">Pending</span>
          )}
        </p>

        <p>
          <span className="font-semibold text-slate-900">Fever:</span>{" "}
          {fever === null ? (
            <span className="text-slate-400">Pending</span>
          ) : fever ? (
            "Present"
          ) : (
            "Absent"
          )}
        </p>

        <div>
          <span className="font-semibold text-slate-900">Medical History:</span>{" "}
          {medicalHistory.conditions.length > 0 ? (
            <div className="mt-1 flex flex-wrap gap-1.5">
              {medicalHistory.conditions.map((c) => (
                <Badge key={c} tone="sky">
                  {labelOf(c, CONDITION_BY_KEY)}
                </Badge>
              ))}
            </div>
          ) : medicalHistory.noneReported ? (
            "None reported"
          ) : medicalHistory.denied.length > 0 ? (
            `No ${medicalHistory.denied.map((c) => labelOf(c, CONDITION_BY_KEY)).join(", ")}`
          ) : (
            <span className="text-slate-400">Pending</span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
