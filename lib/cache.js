/**
 * Short-lived response cache keyed by SHA-256(text + language), 1-hour TTL.
 * Uses Upstash Redis REST when configured and falls back cleanly to a bounded in-memory Map.
 * Strictly caches ONLY real successful AI results (never fallback/error responses or user PII logs).
 */

import crypto from "node:crypto";
import { RESULT_CACHE_TTL_SECONDS } from "./config.js";

const MAX_MEMORY_ENTRIES = 500;
const memoryCache = new Map();

export function hashAnalysisInput(text, languageCode = "en-IN") {
  const normalized = String(text || "")
    .trim()
    .replace(/\s+/g, " ");
  return crypto.createHash("sha256").update(`${languageCode}::${normalized}`).digest("hex");
}

function getUpstashConfig() {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!url || !token) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    return { base: url.replace(/\/$/, ""), token };
  } catch {
    return null;
  }
}

function isRealAiResult(result) {
  return (
    Boolean(result) &&
    typeof result === "object" &&
    result.analysis_mode === "AI + rules" &&
    typeof result.verdict === "string" &&
    typeof result.risk_score === "number"
  );
}

export async function getCachedAnalysis(
  text,
  languageCode = "en-IN",
  nowFn = () => Date.now()
) {
  const digest = hashAnalysisInput(text, languageCode);
  const key = `hangup:cache:v1:${digest}`;
  const upstash = getUpstashConfig();

  if (upstash) {
    try {
      const res = await fetch(`${upstash.base}/get/${encodeURIComponent(key)}`, {
        headers: { Authorization: `Bearer ${upstash.token}` },
        signal: AbortSignal.timeout(2000),
      });
      if (res.ok) {
        const body = await res.json();
        if (typeof body?.result === "string") {
          const parsed = JSON.parse(body.result);
          if (isRealAiResult(parsed)) {
            return parsed;
          }
        }
      }
    } catch {
      // Fall back cleanly to memory cache if Upstash fails
    }
  }

  const local = memoryCache.get(key);
  if (!local) return null;
  if (local.expiresAt <= nowFn()) {
    memoryCache.delete(key);
    return null;
  }
  return local.value;
}

export async function setCachedAnalysis(
  text,
  languageCode,
  result,
  nowFn = () => Date.now(),
  ttlSeconds = RESULT_CACHE_TTL_SECONDS
) {
  // Guarantee only real AI analyses are cached; never cache rules fallbacks or errors
  if (!isRealAiResult(result)) {
    return false;
  }

  const digest = hashAnalysisInput(text, languageCode);
  const key = `hangup:cache:v1:${digest}`;
  const serialized = JSON.stringify(result);

  if (memoryCache.size >= MAX_MEMORY_ENTRIES) {
    const now = nowFn();
    for (const [k, entry] of memoryCache.entries()) {
      if (entry.expiresAt <= now) {
        memoryCache.delete(k);
      }
    }
    if (memoryCache.size >= MAX_MEMORY_ENTRIES) {
      const oldestKey = memoryCache.keys().next().value;
      if (oldestKey) memoryCache.delete(oldestKey);
    }
  }

  memoryCache.set(key, {
    value: result,
    expiresAt: nowFn() + ttlSeconds * 1000,
  });

  const upstash = getUpstashConfig();
  if (upstash) {
    try {
      await fetch(`${upstash.base}/pipeline`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${upstash.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify([["SET", key, serialized, "EX", String(ttlSeconds)]]),
        signal: AbortSignal.timeout(2000),
      });
    } catch {
      // Best-effort remote write
    }
  }

  return true;
}

export function clearMemoryCache() {
  memoryCache.clear();
}

export function getCacheBackendInfo() {
  const upstash = getUpstashConfig();
  return {
    backend: upstash ? "upstash+memory" : "memory",
    memoryEntries: memoryCache.size,
    ttlSeconds: RESULT_CACHE_TTL_SECONDS,
  };
}
