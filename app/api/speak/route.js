import { NextResponse } from "next/server";
import {
  ANALYSIS_TIMEOUT_MS,
  RATE_LIMITS,
  SARVAM_API_BASE,
  SARVAM_TRANSLATE_MODEL,
  SARVAM_TTS_FALLBACK_MODEL,
  SARVAM_TTS_MODEL,
  SUPPORTED_LANGUAGES,
} from "@/lib/config";
import { checkRateLimit } from "@/lib/rateLimit";

export const maxDuration = 30;

const ALLOWED_CODES = new Set(SUPPORTED_LANGUAGES.map((l) => l.code));

async function translateInstruction(text, targetCode, apiKey) {
  const response = await fetch(`${SARVAM_API_BASE}/translate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-subscription-key": apiKey,
    },
    body: JSON.stringify({
      input: text.slice(0, 1000),
      source_language_code: "en-IN",
      target_language_code: targetCode,
      model: SARVAM_TRANSLATE_MODEL,
      mode: "modern-colloquial",
    }),
    signal: AbortSignal.timeout(ANALYSIS_TIMEOUT_MS),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(`Translate HTTP ${response.status}: ${errText.slice(0, 120)}`);
  }

  const data = await response.json();
  if (!data?.translated_text) {
    throw new Error("Missing translated_text from Sarvam Translate");
  }
  return data.translated_text;
}

async function synthesizeSpeech(text, languageCode, apiKey) {
  // Primary: bulbul:v4-flash (REST spec uses `text`, `language_code`, `model`)
  const primaryRes = await fetch(`${SARVAM_API_BASE}/text-to-speech`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-subscription-key": apiKey,
    },
    body: JSON.stringify({
      text: text.slice(0, 2000),
      language_code: languageCode,
      model: SARVAM_TTS_MODEL,
      speech_sample_rate: 22050,
    }),
    signal: AbortSignal.timeout(ANALYSIS_TIMEOUT_MS),
  });

  if (primaryRes.ok) {
    const data = await primaryRes.json();
    if (Array.isArray(data?.audios) && data.audios[0]) {
      return data.audios[0];
    }
  }

  // Fallback: bulbul:v3 with standard speaker
  const fallbackRes = await fetch(`${SARVAM_API_BASE}/text-to-speech`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-subscription-key": apiKey,
    },
    body: JSON.stringify({
      text: text.slice(0, 2000),
      language_code: languageCode,
      model: SARVAM_TTS_FALLBACK_MODEL,
      speaker: "ritu",
      speech_sample_rate: 22050,
    }),
    signal: AbortSignal.timeout(ANALYSIS_TIMEOUT_MS),
  });

  if (!fallbackRes.ok) {
    const errText = await fallbackRes.text().catch(() => "");
    throw new Error(`TTS HTTP ${fallbackRes.status}: ${errText.slice(0, 120)}`);
  }

  const fallbackData = await fallbackRes.json();
  if (!Array.isArray(fallbackData?.audios) || !fallbackData.audios[0]) {
    throw new Error("Missing audio payload from Sarvam TTS");
  }
  return fallbackData.audios[0];
}

function alreadyMatchesScript(text, languageCode) {
  if (languageCode === "ta-IN") return /[\u0B80-\u0BFF]/.test(text);
  if (languageCode === "hi-IN") return /[\u0900-\u097F]/.test(text);
  if (languageCode === "ml-IN") return /[\u0D00-\u0D7F]/.test(text);
  return false;
}

export async function POST(request) {
  try {
    const rate = await checkRateLimit(request, "speak", RATE_LIMITS.speak);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          available: false,
          fallbackBrowserSpeech: true,
          error: `Voice limit reached briefly. Please wait ${rate.resetInSeconds} seconds.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(rate.resetInSeconds) },
        }
      );
    }
    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
    }

    const rawText = typeof body?.text === "string" ? body.text.trim() : "";
    const languageCode = ALLOWED_CODES.has(body?.language) ? body.language : "en-IN";

    if (!rawText) {
      return NextResponse.json({ error: "No text provided to read aloud." }, { status: 400 });
    }

    // English (Canada) uses browser speechSynthesis with lang="en-CA"
    if (languageCode === "en-CA") {
      return NextResponse.json(
        {
          available: false,
          fallbackBrowserSpeech: true,
          translatedText: rawText,
          languageCode: "en-CA",
        },
        { status: 200 }
      );
    }

    const apiKey = process.env.SARVAM_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        {
          available: false,
          fallbackBrowserSpeech: true,
          translatedText: rawText,
          languageCode,
        },
        { status: 200 }
      );
    }

    let spokenText = rawText;
    if (languageCode !== "en-IN" && !alreadyMatchesScript(rawText, languageCode)) {
      spokenText = await translateInstruction(rawText, languageCode, apiKey);
    }

    const audioBase64 = await synthesizeSpeech(spokenText, languageCode, apiKey);

    return NextResponse.json(
      {
        available: true,
        audioBase64,
        mimeType: "audio/wav",
        translatedText: spokenText,
        languageCode,
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (err) {
    console.error("Speak route error:", err?.message || err);
    return NextResponse.json(
      {
        available: false,
        fallbackBrowserSpeech: true,
        error: "Regional voice unavailable; using browser English voice.",
      },
      { status: 200 }
    );
  }
}
