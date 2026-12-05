/**
 * POST /api/speak — Regional voice Read Aloud via Sarvam AI (8s timeout + circuit breaker)
 * with seamless fallback to browser speechSynthesis (and direct browser path for en-CA).
 * Never logs user messages or API keys.
 */

import { NextResponse } from "next/server";
import { RATE_LIMITS, SUPPORTED_LANGUAGES } from "@/lib/config";
import { callSarvamTranslate, callSarvamTts } from "@/lib/providers";
import { checkRateLimit } from "@/lib/rateLimit";

export const maxDuration = 30;

const ALLOWED_CODES = new Set(SUPPORTED_LANGUAGES.map((l) => l.code));

function alreadyMatchesScript(text, languageCode) {
  if (languageCode === "ta-IN") return /[\u0B80-\u0BFF]/.test(text);
  if (languageCode === "hi-IN") return /[\u0900-\u097F]/.test(text);
  if (languageCode === "ml-IN") return /[\u0D00-\u0D7F]/.test(text);
  return false;
}

export async function POST(request) {
  const startedAt = Date.now();
  try {
    const rate = await checkRateLimit(request, "speak", RATE_LIMITS.speak);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          available: false,
          fallbackBrowserSpeech: true,
          retryAfterSeconds: rate.resetInSeconds,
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

    if (!process.env.SARVAM_API_KEY?.trim()) {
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
      spokenText = await callSarvamTranslate({ text: rawText, targetCode: languageCode });
    }

    const audioBase64 = await callSarvamTts({ text: spokenText, languageCode });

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
    console.warn(
      `[hangup][api/speak] fallback=browser code=${err?.status || err?.name || "Error"} ms=${Date.now() - startedAt}`
    );
    return NextResponse.json(
      {
        available: false,
        fallbackBrowserSpeech: true,
        error: "Regional voice unavailable; using browser voice.",
      },
      { status: 200 }
    );
  }
}
