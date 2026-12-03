import { env } from "../../config/env.js";

/**
 * Generates a structured, non-diagnostic plain-language summary (English + Hindi/Hinglish)
 * strictly from verified laboratory parameters. Never invents values or reference ranges.
 */
export async function generateStructuredGeminiReportSummary({
  verifiedTests = [],
  analysis = {},
  ocrConfidence = null,
  labAbnormalityMl = null,
} = {}) {
  const apiKey = env.geminiApiKey;
  if (!apiKey || !verifiedTests.length) {
    return null;
  }

  const structuredPayload = verifiedTests.map((t) => ({
    test_name: t.test_name,
    value: t.value,
    unit: t.unit || null,
    reference_range: t.reference_range || "Not listed",
    status: t.status || "unknown",
  }));

  const prompt = [
    "You are a clinical-communication assistant. Summarize ONLY the verified laboratory data below.",
    "STRICT RULES:",
    "1. NEVER invent test results, numbers, or reference ranges.",
    "2. NEVER provide a definitive medical diagnosis.",
    "3. Clearly distinguish extracted facts from possible explanations.",
    "4. If extraction confidence is low (<0.75), mention uncertainty.",
    "",
    `OCR Confidence: ${ocrConfidence ?? "N/A"}`,
    `ML Abnormality Tier: ${labAbnormalityMl?.predicted_tier || "N/A"}`,
    `Verified Lab Parameters: ${JSON.stringify(structuredPayload)}`,
    `Summary Counts: ${JSON.stringify(analysis?.counts || {})}`,
    "",
    "Return valid JSON with keys:",
    "overall_summary_en, overall_summary_hinglish, normal_findings (array), abnormal_findings (array of {test_name, explanation_en, explanation_hinglish, possible_reasons}), doctor_questions (array), consultation_guidance, urgent_warning (string or null).",
  ].join("\n");

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.2 },
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    return rawText ? JSON.parse(rawText) : null;
  } catch {
    return null;
  }
}
