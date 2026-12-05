/**
 * POST /api/transcribe — Speech-to-text transcription via Sarvam AI (8s timeout + circuit breaker).
 * Audio is forwarded transiently in memory and never logged or stored.
 */

import { NextResponse } from "next/server";
import { MAX_AUDIO_BYTES, RATE_LIMITS } from "@/lib/config";
import { callSarvamStt } from "@/lib/providers";
import { checkRateLimit } from "@/lib/rateLimit";

export const maxDuration = 30;

export async function POST(request) {
  const startedAt = Date.now();
  const rate = await checkRateLimit(request, "transcribe", RATE_LIMITS.transcribe);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        available: false,
        retryAfterSeconds: rate.resetInSeconds,
        error: `Too many voice requests. Please wait ${rate.resetInSeconds} seconds or type/paste.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rate.resetInSeconds) },
      }
    );
  }

  if (!process.env.SARVAM_API_KEY?.trim()) {
    return NextResponse.json(
      {
        available: false,
        error: "Voice not available, please type or paste.",
      },
      { status: 200 }
    );
  }

  try {
    const formData = await request.formData();
    const audioFile = formData.get("file");

    if (
      !audioFile ||
      typeof audioFile === "string" ||
      typeof audioFile.arrayBuffer !== "function"
    ) {
      return NextResponse.json(
        {
          available: false,
          error: "No audio clip was received. Please try recording again or type.",
        },
        { status: 400 }
      );
    }

    if (audioFile.size === 0) {
      return NextResponse.json(
        {
          available: false,
          error: "Audio clip was empty. Please speak clearly and try again.",
        },
        { status: 400 }
      );
    }

    if (audioFile.size > MAX_AUDIO_BYTES) {
      return NextResponse.json(
        {
          available: false,
          error: "Audio clip is too large. Please keep recordings under 30 seconds.",
        },
        { status: 400 }
      );
    }

    const data = await callSarvamStt({ audioFile });
    const transcript = typeof data?.transcript === "string" ? data.transcript.trim() : "";

    if (!transcript) {
      return NextResponse.json(
        {
          available: false,
          error: "Could not catch clear speech. Please try again or type/paste.",
        },
        { status: 200 }
      );
    }

    return NextResponse.json(
      {
        available: true,
        transcript,
        languageCode: data?.language_code || "unknown",
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (err) {
    console.warn(
      `[hangup][api/transcribe] code=${err?.status || err?.name || "Error"} ms=${Date.now() - startedAt}`
    );
    return NextResponse.json(
      {
        available: false,
        error: "Voice not available, please type or paste.",
      },
      { status: 200 }
    );
  }
}
