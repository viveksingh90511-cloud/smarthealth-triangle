/**
 * Pure text normalization, clause splitting, and space-padded phrase matching helpers.
 * Avoids regex `\b` boundaries because `\b` does not match Devanagari Unicode characters.
 */

import { NEGATION_TOKENS } from "./lexicon.js";

const DEVANAGARI_DIGITS = {
  "०": "0",
  "१": "1",
  "२": "2",
  "३": "3",
  "४": "4",
  "५": "5",
  "६": "6",
  "७": "7",
  "८": "8",
  "९": "9",
};

/**
 * Normalize raw patient input while preserving Unicode letters and combining marks (`\p{M}`)
 * so Devanagari matras remain intact.
 */
export function normalizeText(raw) {
  if (typeof raw !== "string") return "";
  return raw
    .toLowerCase()
    .replace(/[०-९]/g, (d) => DEVANAGARI_DIGITS[d] || d)
    .replace(/[’‘]/g, "'")
    .replace(/[^\p{L}\p{M}\p{N}\s'/.,;!?-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Remove sentence punctuation ([,.;!?]) for whole-phrase space-padded matching.
 */
export function stripPunctuation(text) {
  if (!text) return "";
  return text.replace(/[,.;!?]/g, " ").replace(/\s+/g, " ").trim();
}

/**
 * Split normalized text into clauses on punctuation and contrast/additive conjunctions,
 * and before "without" so "cough without fever" keeps cough positive and fever negated.
 * Intentionally does NOT split on "or" so "no breathlessness or fainting" stays one clause.
 */
export function splitClauses(norm) {
  if (!norm) return [];
  const byPunctuation = norm.split(/[,.;!?]+/);
  const clauses = [];

  for (const chunk of byPunctuation) {
    const trimmed = chunk.trim();
    if (!trimmed) continue;

    // Split before "without" while preserving "without" inside the second clause
    const withoutParts = trimmed.split(/(?=(?:^|\s)without(?:\s|$))/);
    for (const part of withoutParts) {
      const subParts = part
        .trim()
        .split(/(?:^|\s)(?:but|lekin|magar|par|and|aur|however|लेकिन|मगर|और)(?=\s|$)/u);
      for (const sub of subParts) {
        const cleaned = stripPunctuation(sub);
        if (cleaned) clauses.push(cleaned);
      }
    }
  }

  return clauses;
}

/**
 * Space-padded whole-phrase containment check (Unicode-safe, works for English & Devanagari).
 */
export function containsPhrase(text, phrase) {
  const cleanText = stripPunctuation(text);
  const cleanPhrase = stripPunctuation(phrase);
  if (!cleanText || !cleanPhrase) return false;
  return ` ${cleanText} `.includes(` ${cleanPhrase} `);
}

/**
 * Return all phrases from `phrases` present in `text` via `containsPhrase`.
 */
export function findPhrases(text, phrases) {
  const matches = [];
  for (const phrase of phrases) {
    if (containsPhrase(text, phrase)) {
      matches.push(phrase);
    }
  }
  return matches;
}

/**
 * Check whether a matched phrase inside `clause` is negated.
 * Strips the matched phrase first so emergency phrases like "saans nahi aa rahi"
 * or "khoon nahi ruk raha" (which contain "nahi" inside themselves) still count as positive.
 */
export function isClauseNegated(clause, matchedPhrase) {
  let padded = ` ${stripPunctuation(clause)} `;
  const target = ` ${stripPunctuation(matchedPhrase)} `;
  if (target.trim()) {
    while (padded.includes(target)) {
      padded = padded.replace(target, " ");
    }
  }
  const remainder = padded.replace(/\s+/g, " ").trim();
  if (!remainder) return false;

  return NEGATION_TOKENS.some((neg) => containsPhrase(remainder, neg));
}

/**
 * Collapse consecutive repeated characters (e.g. "heelo" -> "helo", "hiiii" -> "hi").
 */
export function collapseRepeats(word) {
  if (!word) return "";
  return word.replace(/(.)\1+/gu, "$1");
}

/**
 * Compute Levenshtein edit distance between two strings.
 */
export function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const prev = Array.from({ length: n + 1 }, (_, j) => j);
  const curr = new Array(n + 1);

  for (let i = 1; i <= m; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= n; j += 1) {
      prev[j] = curr[j];
    }
  }
  return prev[n];
}

/**
 * Format list of strings with "or" (e.g. "a", "a or b", "a, b, or c").
 */
export function formatList(items) {
  if (!items || items.length === 0) return "";
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} or ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, or ${items[items.length - 1]}`;
}

/**
 * Format list of strings with "and" (e.g. "a", "a and b", "a, b, and c").
 */
export function formatListAnd(items) {
  if (!items || items.length === 0) return "";
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}
