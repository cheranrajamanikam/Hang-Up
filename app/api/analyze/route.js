import { NextResponse } from "next/server";
import { analyzeMessage } from "@/lib/analyze";
import { MAX_INPUT_CHARS } from "@/lib/config";

export const maxDuration = 30;

export async function POST(request) {
  try {
    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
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

    const result = await analyzeMessage(trimmed);
    return NextResponse.json(result, {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("Analyze route error:", err?.message || err);
    return NextResponse.json(
      { error: "Could not complete check right now. Please tap Retry." },
      { status: 500 }
    );
  }
}
