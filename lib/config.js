/**
 * Central configuration for HangUp models, feature flags, timeouts, resilience, cache,
 * rate limits, risk thresholds, scam playbooks, and supported languages.
 */

export const APP_VERSION = "1.0.0";

// Verified against Google Gemini API docs (ai.google.dev) and live key model catalog
export const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
export const GEMINI_SECONDARY_MODEL = process.env.GEMINI_SECONDARY_MODEL || "gemini-3.8-flash";
export const GEMINI_API_BASE =
  process.env.GEMINI_API_BASE || "https://generativelanguage.googleapis.com/v1beta";

// Sarvam AI models (docs.sarvam.ai)
export const SARVAM_API_BASE = process.env.SARVAM_API_BASE || "https://api.sarvam.ai";
export const SARVAM_STT_MODEL = "saaras:v4";
export const SARVAM_TRANSLATE_MODEL = "mayura:v1";
export const SARVAM_TTS_MODEL = "bulbul:v4-flash";
export const SARVAM_TTS_FALLBACK_MODEL = "bulbul:v3";

// Feature flags — flip any flag to false to disable the feature cleanly
export const ENABLE_3D = true;

export const FEATURES = {
  MULTILINGUAL: true,
  CALL_DEMO: true,
  SUPABASE_HISTORY: true,
  SCREENSHOT_INPUT: true,
  APPEND_CONTEXT: true,
  LINK_CHECKER: true,
  FAMILY_SAFE_WORD: true,
  SCAM_PLAYBOOKS: true,
  RATE_LIMIT: true,
  ENABLE_3D,
};

// Guardrails, sizes, and provider timeouts
export const MAX_INPUT_CHARS = 4000;
export const CALL_ANALYSIS_WINDOW_CHARS = 3000;
export const MAX_AUDIO_SECONDS = 30;
export const MAX_AUDIO_BYTES = 10 * 1024 * 1024; // 10 MB audio upload ceiling
export const MAX_IMAGE_BYTES = 2.5 * 1024 * 1024; // 2.5 MB server ceiling for compressed screenshots

export const GEMINI_TIMEOUT_MS = 10000;
export const SARVAM_TIMEOUT_MS = 8000;
export const SUPABASE_TIMEOUT_MS = 5000;
export const ANALYSIS_TIMEOUT_MS = GEMINI_TIMEOUT_MS;

export const CIRCUIT_BREAKER = {
  failureThreshold: 3,
  openMs: 60000, // Skip failing provider for 60s before testing half-open recovery
};

export const RESULT_CACHE_TTL_SECONDS = 3600; // 1 hour cache for real AI results only
export const HEALTH_CACHE_MS = 30000; // 30 s cache for /api/health checks

// Judge-friendly per-IP rate limit windows (shared venue IP safe; /api/health is never limited)
export const RATE_LIMITS = {
  analyze: { limit: 60, windowSeconds: 60 },
  analyzeImage: { limit: 30, windowSeconds: 60 },
  transcribe: { limit: 30, windowSeconds: 60 },
  speak: { limit: 30, windowSeconds: 60 },
};

// Risk thresholds (tuned against evals/run.js)
export const SUSPICIOUS_THRESHOLD = 50;
export const CRITICAL_INTERVENTION_THRESHOLD = 85;

// Ordered 5-stage scam script progression
export const PIPELINE_STAGES = [
  {
    id: "contact",
    label: "Contact",
    shortLabel: "Contact",
    description: "Unsolicited call, unknown number, or urgent message opens the hook.",
    predictedPrompt: "claim to be from an official agency or someone you trust",
  },
  {
    id: "authority",
    label: "Authority claim",
    shortLabel: "Authority",
    description: "Impersonates police, CBI, RBI, TRAI, bank staff, or an urgent relative.",
    predictedPrompt: "scare you with an arrest, legal case, blocked account, or crisis",
  },
  {
    id: "fear",
    label: "Fear/accusation",
    shortLabel: "Fear",
    description: "Uses panic, fake warrants, drugs/passport accusations, or time pressure.",
    predictedPrompt: "tell you not to hang up or talk to anyone in your family",
  },
  {
    id: "isolation",
    label: "Isolation (secrecy)",
    shortLabel: "Isolation",
    description: "Keeps you on video/call and demands secrecy so nobody can warn you.",
    predictedPrompt: "ask you to transfer money, pay a fee, or share an OTP or PIN",
  },
  {
    id: "payment",
    label: "Payment demand",
    shortLabel: "Payment",
    description: "Pressures for UPI/bank transfers, 'safe accounts', OTPs, or remote apps.",
    predictedPrompt: "send even more money or install remote access apps",
  },
];

// Core 5 supported UI & analysis languages
export const SUPPORTED_LANGUAGES = [
  {
    code: "en-IN",
    label: "English (India)",
    shortLabel: "EN",
    nativeLabel: "English",
    ttsProvider: "sarvam",
    speechLang: "en-IN",
  },
  {
    code: "en-CA",
    label: "English (Canada)",
    shortLabel: "EN-CA",
    nativeLabel: "English (CA)",
    ttsProvider: "browser",
    speechLang: "en-CA",
  },
  {
    code: "ta-IN",
    label: "Tamil",
    shortLabel: "தமிழ்",
    nativeLabel: "தமிழ்",
    ttsProvider: "sarvam",
    speechLang: "ta-IN",
  },
  {
    code: "hi-IN",
    label: "Hindi",
    shortLabel: "हिन्दी",
    nativeLabel: "हिन्दी",
    ttsProvider: "sarvam",
    speechLang: "hi-IN",
  },
  {
    code: "ml-IN",
    label: "Malayalam",
    shortLabel: "മലയാളം",
    nativeLabel: "മലയാളം",
    ttsProvider: "sarvam",
    speechLang: "ml-IN",
  },
];

export const VALID_LANGUAGE_CODES = new Set(SUPPORTED_LANGUAGES.map((l) => l.code));
