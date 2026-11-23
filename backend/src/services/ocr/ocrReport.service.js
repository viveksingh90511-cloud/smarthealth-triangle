import mongoose from "mongoose";
import { Appointment } from "../../models/Appointment.model.js";
import { TriageSession } from "../../models/TriageSession.model.js";
import { USER_ROLES } from "../../models/User.model.js";

function normStr(v) {
  if (v === null || v === undefined) return "";
  return String(v).trim();
}

export function computeCorrectionDiff(extractedTests = [], verifiedTests = []) {
  const corrections = [];
  const maxLen = Math.max(extractedTests.length, verifiedTests.length);

  for (let i = 0; i < maxLen; i += 1) {
    const orig = extractedTests[i];
    const next = verifiedTests[i];

    if (!orig && next) {
      corrections.push({
        index: i,
        test_name: normStr(next.test_name),
        type: "added",
        before: null,
        after: { value: next.value ?? null, unit: next.unit || null, reference_range: next.reference_range || null },
      });
      continue;
    }

    if (orig && !next) {
      corrections.push({
        index: i,
        test_name: normStr(orig.test_name),
        type: "removed",
        before: { value: orig.value ?? null, unit: orig.unit || null, reference_range: orig.reference_range || null },
        after: null,
      });
      continue;
    }

    const changedFields = [];
    for (const field of ["test_name", "value", "unit", "reference_range"]) {
      if (normStr(orig[field]) !== normStr(next[field])) {
        changedFields.push({
          field,
          before: orig[field] ?? null,
          after: next[field] ?? null,
        });
      }
    }

    if (changedFields.length > 0) {
      corrections.push({
        index: i,
        test_name: normStr(next.test_name || orig.test_name),
        type: "modified",
        changes: changedFields,
      });
    }
  }

  return corrections;
}

export function formatVerifiedTextFromTests(tests = [], fallbackText = "") {
  if (typeof fallbackText === "string" && fallbackText.trim()) {
    return fallbackText.trim();
  }
  return tests
    .map((t) => {
      const name = normStr(t.test_name) || "Test";
      const val = t.value === null || t.value === undefined ? "Unreadable" : String(t.value);
      const unit = normStr(t.unit);
      const ref = normStr(t.reference_range);
      const valPart = unit ? `${val} ${unit}` : val;
      return ref ? `${name}: ${valPart} (Ref: ${ref})` : `${name}: ${valPart}`;
    })
    .join("\n")
    .trim();
}

export function toStructuredFields(tests = []) {
  return tests.map((t) => ({
    test_name: t.test_name,
    value: t.value !== null && t.value !== undefined ? String(t.value) : "Unreadable",
    unit: t.unit || null,
    reference_range: t.reference_range || null,
  }));
}

export function buildLocalFallbackAnalysis(tests = []) {
  const counts = { total_tests: tests.length, normal: 0, high: 0, low: 0, needs_reference_range: 0, unreadable: 0 };
  const analyzedTests = tests.map((t) => {
    const valNum = typeof t.value === "number" ? t.value : Number(String(t.value || "").replace(/,/g, ""));
    let status = "needs_reference_range";
    let refLow = t.ref_low ?? null;
    let refHigh = t.ref_high ?? null;

    if (!Number.isFinite(valNum)) {
      status = "unreadable";
    } else if (t.reference_range && refLow === null && refHigh === null) {
      const band = String(t.reference_range).match(/(\d[\d,]*(?:\.\d+)?)\s*(?:-|–|to)\s*(\d[\d,]*(?:\.\d+)?)/i);
      const upper = String(t.reference_range).match(/^<=?\s*(\d[\d,]*(?:\.\d+)?)$/);
      const lower = String(t.reference_range).match(/^>=?\s*(\d[\d,]*(?:\.\d+)?)$/);
      if (band) {
        refLow = Number(band[1].replace(/,/g, ""));
        refHigh = Number(band[2].replace(/,/g, ""));
      } else if (upper) {
        refHigh = Number(upper[1].replace(/,/g, ""));
      } else if (lower) {
        refLow = Number(lower[1].replace(/,/g, ""));
      }
    }

    if (status !== "unreadable") {
      if (refLow === null && refHigh === null) {
        status = "needs_reference_range";
      } else if (refHigh !== null && valNum > refHigh) {
        status = "high";
      } else if (refLow !== null && valNum < refLow) {
        status = "low";
      } else {
        status = "normal";
      }
    }

    if (counts[status] !== undefined) counts[status] += 1;
    return {
      ...t,
      ref_low: refLow,
      ref_high: refHigh,
      status,
      plain_explanation:
        status === "needs_reference_range"
          ? `${t.test_name} has no printed reference range; verify against the original lab sheet.`
          : `${t.test_name} is marked ${status.toUpperCase()} relative to ${t.reference_range}.`,
      possible_reasons: [],
      doctor_discussion_prompt: "Discuss verified lab findings with a qualified physician.",
      suggested_specialist: "General Physician",
    };
  });

  return {
    summary_counts: counts,
    analyzed_tests: analyzedTests,
    abnormal_findings: analyzedTests.filter((item) => item.status === "high" || item.status === "low"),
    overall_summary: `Verified ${counts.total_tests} test(s): ${counts.normal} normal, ${counts.high} high, ${counts.low} low, ${counts.needs_reference_range} missing reference range.`,
    recommended_specialists_to_discuss: ["General Physician"],
    clinical_disclaimer: "Educational interpretation only — NOT a medical diagnosis.",
  };
}

export async function assertReportAccess(doc, reqUser) {
  if (!doc || !reqUser) return false;
  if (reqUser.role === USER_ROLES.PATIENT) {
    return String(doc.patientId) === String(reqUser._id);
  }
  if (reqUser.role === USER_ROLES.DOCTOR) {
    const linkedApt = await Appointment.exists({
      doctorUserId: reqUser._id,
      patientId: doc.patientId,
    });
    return Boolean(linkedApt);
  }
  return false;
}

export async function loadLinkedSessionSymptoms(triageSessionId, patientId) {
  if (!triageSessionId || !mongoose.Types.ObjectId.isValid(triageSessionId)) {
    return [];
  }
  const session = await TriageSession.findOne({ _id: triageSessionId, patientId })
    .select("structuredState.confirmedSymptoms")
    .lean();
  return Array.isArray(session?.structuredState?.confirmedSymptoms)
    ? session.structuredState.confirmedSymptoms
    : [];
}
