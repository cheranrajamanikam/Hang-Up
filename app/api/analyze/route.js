/**
 * POST /api/analyze — Rate-limited text scam analysis endpoint.
 * Never logs user messages or API keys.
 */

import { NextResponse } from "next/server";
import { analyzeMessage } from "@/lib/analyze";
import { MAX_INPUT_CHARS, RATE_LIMITS } from "@/lib/config";
import { checkRateLimit } from "@/lib/rateLimit";

export const maxDuration = 30;

export async function POST(request) {
  const startedAt = Date.now();
  try {
    const rate = await checkRateLimit(request, "analyze", RATE_LIMITS.analyze);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: `Too many checks right now. Please wait ${rate.resetInSeconds} seconds and try again.`,
          retryAfterSeconds: rate.resetInSeconds,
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
      return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
    }

    const rawText = body?.text;
    if (typeof rawText !== "string" || !rawText.trim()) {
      return NextResponse.json(
        { error: "Please paste or type what the caller or sender said before checking." },
        { status: 400 }
      );
    }

    const trimmed = rawText.trim();
    if (trimmed.length > MAX_INPUT_CHARS) {
      return NextResponse.json(
        {
          error: `Message is too long (${trimmed.length} characters). Please shorten it to ${MAX_INPUT_CHARS} characters or less.`,
        },
        { status: 400 }
      );
    }

    const language = typeof body?.language === "string" ? body.language : "en-IN";
    const result = await analyzeMessage(trimmed, language);

    return NextResponse.json(result, {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
        "X-HangUp-Latency-Ms": String(Date.now() - startedAt),
      },
    });
  } catch (err) {
    console.error(
      `[hangup][api/analyze] error=${err?.name || "Error"} ms=${Date.now() - startedAt}`
    );
    return NextResponse.json(
      { error: "Could not complete check right now. Please tap Retry." },
      { status: 500 }
    );
  }
}
