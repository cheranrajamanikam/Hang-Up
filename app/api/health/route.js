/**
 * GET /api/health — Lightweight unthrottled health & provider readiness endpoint.
 * Performs cheap status checks cached for 30s without consuming AI quota or returning secrets.
 */

import { NextResponse } from "next/server";
import { getCacheBackendInfo } from "@/lib/cache";
import { APP_VERSION, HEALTH_CACHE_MS } from "@/lib/config";
import { getGeminiKeys } from "@/lib/providers";
import { getBreakersSnapshot } from "@/lib/resilience";

export const maxDuration = 10;
export const dynamic = "force-dynamic";

let cachedPayload = null;
let cachedAt = 0;

function isValidHttpUrl(raw) {
  if (!raw || typeof raw !== "string") return false;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

async function pingOptionalRedis() {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!isValidHttpUrl(url) || !token) {
    return { backend: "memory", ok: true };
  }
  try {
    const res = await fetch(`${url.replace(/\/$/, "")}/ping`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(1500),
    });
    return { backend: res.ok ? "upstash" : "memory-fallback", ok: true };
  } catch {
    return { backend: "memory-fallback", ok: true };
  }
}

async function pingOptionalSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!isValidHttpUrl(url) || !key) {
    return { configured: false, ok: false, mode: "guest" };
  }
  try {
    const res = await fetch(`${url.replace(/\/$/, "")}/auth/v1/health`, {
      headers: { apikey: key },
      signal: AbortSignal.timeout(1500),
    });
    return { configured: true, ok: res.ok, mode: res.ok ? "cloud" : "guest-fallback" };
  } catch {
    return { configured: true, ok: false, mode: "guest-fallback" };
  }
}

export async function GET() {
  const now = Date.now();
  if (cachedPayload && now - cachedAt < HEALTH_CACHE_MS) {
    return NextResponse.json(cachedPayload, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const breakers = getBreakersSnapshot();
  const geminiKeys = getGeminiKeys();
  const sarvamConfigured = Boolean(process.env.SARVAM_API_KEY?.trim());
  const [cachePing, supabaseStatus] = await Promise.all([
    pingOptionalRedis(),
    pingOptionalSupabase(),
  ]);

  const geminiHealthy = geminiKeys.length > 0 && breakers.gemini.state !== "open";
  const sarvamHealthy = sarvamConfigured && breakers.sarvam.state !== "open";

  const payload = {
    ok: true,
    service: "hangup",
    version: APP_VERSION,
    mode: geminiHealthy ? "online" : "basic",
    timestamp: new Date(now).toISOString(),
    providers: {
      gemini: {
        configured: geminiKeys.length > 0,
        keyPoolSize: geminiKeys.length,
        circuit: breakers.gemini.state,
        ok: geminiHealthy,
      },
      sarvam: {
        configured: sarvamConfigured,
        circuit: breakers.sarvam.state,
        ok: sarvamHealthy,
      },
      supabase: {
        ...supabaseStatus,
        circuit: breakers.supabase.state,
      },
      cache: {
        ...getCacheBackendInfo(),
        ...cachePing,
      },
    },
  };

  cachedPayload = payload;
  cachedAt = now;

  return NextResponse.json(payload, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}
