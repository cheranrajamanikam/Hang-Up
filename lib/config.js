/**
 * Central configuration for HangUp models, thresholds, limits, and UI languages.
 * Verified against Google Gemini API docs (ai.google.dev) and Sarvam AI docs (docs.sarvam.ai).
 */

export const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
export const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta";

// Sarvam AI models (docs.sarvam.ai)
export const SARVAM_API_BASE = "https://api.sarvam.ai";
export const SARVAM_STT_MODEL = "saaras:v4";
export const SARVAM_TRANSLATE_MODEL = "mayura:v1";
export const SARVAM_TTS_MODEL = "bulbul:v4-flash";
export const SARVAM_TTS_FALLBACK_MODEL = "bulbul:v3";

// Guardrails and timing
export const MAX_INPUT_CHARS = 4000;
export const MAX_AUDIO_SECONDS = 30;
export const MAX_AUDIO_BYTES = 10 * 1024 * 1024; // 10 MB safety ceiling
export const ANALYSIS_TIMEOUT_MS = 10000;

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

// Supported languages for Victim View spoken/translated instruction
export const SUPPORTED_LANGUAGES = [
  { code: "en-IN", label: "English", nativeLabel: "English" },
  { code: "hi-IN", label: "Hindi", nativeLabel: "हिन्दी" },
  { code: "kn-IN", label: "Kannada", nativeLabel: "ಕನ್ನಡ" },
  { code: "ta-IN", label: "Tamil", nativeLabel: "தமிழ்" },
  { code: "te-IN", label: "Telugu", nativeLabel: "తెలుగు" },
  { code: "mr-IN", label: "Marathi", nativeLabel: "मराठी" },
  { code: "bn-IN", label: "Bengali", nativeLabel: "বাংলা" },
];
