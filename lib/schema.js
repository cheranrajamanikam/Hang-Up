/**
 * Strict Gemini response JSON schemas, validation helpers, and exact-substring quote verification.
 * Ensures AI outputs conform to safe UI contracts and never fabricate quotes from user messages.
 */

import { PIPELINE_STAGES } from "./config.js";

export const VALID_VERDICTS = new Set(["SCAM_LIKELY", "SUSPICIOUS", "NO_STRONG_SIGNS"]);
export const VALID_SEVERITIES = new Set(["Critical", "High", "Medium", "Low"]);
export const VALID_STAGES = new Set(PIPELINE_STAGES.map((s) => s.id));

export const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    verdict: {
      type: "STRING",
      enum: ["SCAM_LIKELY", "SUSPICIOUS", "NO_STRONG_SIGNS"],
    },
    risk_score: { type: "INTEGER" },
    confidence: { type: "INTEGER" },
    scam_type: { type: "STRING" },
    stage_reached: {
      type: "ARRAY",
      items: {
        type: "STRING",
        enum: ["contact", "authority", "fear", "isolation", "payment"],
      },
    },
    predicted_next: { type: "STRING" },
    tactics: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          name: { type: "STRING" },
          quote: { type: "STRING" },
          why: { type: "STRING" },
          severity: {
            type: "STRING",
            enum: ["Critical", "High", "Medium", "Low"],
          },
        },
        required: ["name", "quote", "why", "severity"],
      },
    },
    main_instruction: { type: "STRING" },
    why_simple: { type: "STRING" },
    say_this: { type: "STRING" },
    family_alert: { type: "STRING" },
    uncertainty: { type: "STRING" },
    do_not: {
      type: "ARRAY",
      items: { type: "STRING" },
    },
    summary: {
      type: "OBJECT",
      properties: {
        what_happened: { type: "STRING" },
        tactics_summary: { type: "STRING" },
        verdict_summary: { type: "STRING" },
        what_to_do: { type: "STRING" },
      },
      required: ["what_happened", "tactics_summary", "verdict_summary", "what_to_do"],
    },
  },
  required: [
    "verdict",
    "risk_score",
    "confidence",
    "scam_type",
    "stage_reached",
    "predicted_next",
    "tactics",
    "main_instruction",
    "why_simple",
    "say_this",
    "family_alert",
    "uncertainty",
    "do_not",
    "summary",
  ],
};

export const IMAGE_RESPONSE_SCHEMA = {
  ...RESPONSE_SCHEMA,
  properties: {
    ...RESPONSE_SCHEMA.properties,
    extracted_text: { type: "STRING" },
  },
  required: [...RESPONSE_SCHEMA.required, "extracted_text"],
};

export function clampInt(value, min, max, fallback) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

/**
 * Ensures any tactic quote actually exists inside the original input text.
 * Attempts exact match first, then case-insensitive slice extraction so Evidence highlights match safely.
 */
export function alignExactQuote(inputText, rawQuote) {
  if (typeof inputText !== "string" || typeof rawQuote !== "string") return null;
  const trimmed = rawQuote.trim();
  if (!trimmed) return null;

  if (inputText.includes(trimmed)) {
    return trimmed;
  }

  const lowerInput = inputText.toLowerCase();
  const lowerQuote = trimmed.toLowerCase();
  const idx = lowerInput.indexOf(lowerQuote);
  if (idx !== -1) {
    return inputText.slice(idx, idx + trimmed.length);
  }

  return null;
}

/**
 * Caps explanation paragraphs for calm readability on the Victim View.
 */
export function limitSentences(text, maxSentences = 3) {
  if (typeof text !== "string" || !text.trim()) {
    return "Pause and verify independently before taking any action.";
  }
  const parts = text
    .trim()
    .split(/(?<=[.!?।])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.slice(0, maxSentences).join(" ");
}

export function validateParsedAI(parsed) {
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return false;
  if (!VALID_VERDICTS.has(parsed.verdict)) return false;
  if (typeof parsed.risk_score !== "number" || !Number.isFinite(parsed.risk_score))
    return false;
  if (typeof parsed.main_instruction !== "string" || !parsed.main_instruction.trim())
    return false;
  if (typeof parsed.why_simple !== "string" || !parsed.why_simple.trim()) return false;
  if (!Array.isArray(parsed.tactics)) return false;
  if (!Array.isArray(parsed.stage_reached)) return false;
  return true;
}

export function validateParsedImageAI(parsed) {
  return validateParsedAI(parsed) && typeof parsed.extracted_text === "string";
}

export function stripJsonFences(rawText) {
  const trimmed = String(rawText || "").trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}
