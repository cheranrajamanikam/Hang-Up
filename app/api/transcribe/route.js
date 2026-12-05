import { NextResponse } from "next/server";
import {
  ANALYSIS_TIMEOUT_MS,
  MAX_AUDIO_BYTES,
  SARVAM_API_BASE,
  SARVAM_STT_MODEL,
} from "@/lib/config";

export const maxDuration = 30;

export async function POST(request) {
  const apiKey = process.env.SARVAM_API_KEY?.trim();
  if (!apiKey) {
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

    if (!audioFile || typeof audioFile === "string" || typeof audioFile.arrayBuffer !== "function") {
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

    // Forward audio clip directly in memory (never written to disk)
    const upstreamForm = new FormData();
    upstreamForm.append("file", audioFile, audioFile.name || "clip.wav");
    upstreamForm.append("model", SARVAM_STT_MODEL);
    upstreamForm.append("mode", "transcribe");
    upstreamForm.append("language_code", "unknown");

    const response = await fetch(`${SARVAM_API_BASE}/speech-to-text`, {
      method: "POST",
      headers: {
        "api-subscription-key": apiKey,
      },
      body: upstreamForm,
      signal: AbortSignal.timeout(ANALYSIS_TIMEOUT_MS + 5000),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.error("Sarvam STT HTTP error:", response.status, detail.slice(0, 200));
      return NextResponse.json(
        {
          available: false,
          error: "Voice not available, please type or paste.",
        },
        { status: 200 }
      );
    }

    const data = await response.json();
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
    console.error("Transcribe route error:", err?.message || err);
    return NextResponse.json(
      {
        available: false,
        error: "Voice not available, please type or paste.",
      },
      { status: 200 }
    );
  }
}
