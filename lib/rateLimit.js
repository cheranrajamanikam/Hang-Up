/**
 * Per-IP rate limiter for API routes.
 * Uses Upstash Redis REST API when configured; falls back cleanly to an in-memory window store.
 */

import { FEATURES } from "./config.js";

const memoryStore = new Map();

export function getClientIp(request) {
  try {
    const forwarded = request.headers.get("x-forwarded-for");
    if (forwarded) {
      return forwarded.split(",")[0].trim() || "unknown";
    }
    const realIp = request.headers.get("x-real-ip");
    if (realIp) return realIp.trim();
  } catch {
    // Ignore header parse errors
  }
  return "local";
}

function checkMemoryLimit(bucketKey, limit, windowSeconds) {
  const now = Date.now();
  const windowMs = windowSeconds * 1000;

  // Prune expired buckets occasionally to keep memory bounded
  if (memoryStore.size > 500) {
    for (const [k, entry] of memoryStore.entries()) {
      if (entry.resetAt <= now) {
        memoryStore.delete(k);
      }
    }
  }

  const current = memoryStore.get(bucketKey);
  if (!current || current.resetAt <= now) {
    const next = { count: 1, resetAt: now + windowMs };
    memoryStore.set(bucketKey, next);
    return {
      allowed: true,
      remaining: Math.max(0, limit - 1),
      resetInSeconds: windowSeconds,
    };
  }

  current.count += 1;
  const resetInSeconds = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
  if (current.count > limit) {
    return {
      allowed: false,
      remaining: 0,
      resetInSeconds,
    };
  }

  return {
    allowed: true,
    remaining: Math.max(0, limit - current.count),
    resetInSeconds,
  };
}

async function checkUpstashLimit(bucketKey, limit, windowSeconds, url, token) {
  const endpoint = `${url.replace(/\/$/, "")}/pipeline`;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify([
      ["INCR", bucketKey],
      ["EXPIRE", bucketKey, String(windowSeconds), "NX"],
      ["TTL", bucketKey],
    ]),
    signal: AbortSignal.timeout(2500),
  });

  if (!response.ok) {
    throw new Error(`Upstash HTTP ${response.status}`);
  }

  const data = await response.json();
  const count = Number(data?.[0]?.result ?? 1);
  const ttl = Number(data?.[2]?.result ?? windowSeconds);
  const resetInSeconds = ttl > 0 ? ttl : windowSeconds;

  return {
    allowed: count <= limit,
    remaining: Math.max(0, limit - count),
    resetInSeconds,
  };
}

export function clearMemoryRateLimits() {
  memoryStore.clear();
}

function getValidUpstash() {
  const upstashUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const upstashToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!upstashUrl || !upstashToken) return null;
  try {
    const parsed = new URL(upstashUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    return { upstashUrl, upstashToken };
  } catch {
    return null;
  }
}

export async function checkRateLimit(request, routeKey, { limit, windowSeconds }) {
  if (!FEATURES.RATE_LIMIT) {
    return { allowed: true, remaining: limit, resetInSeconds: windowSeconds };
  }

  const ip = getClientIp(request);
  const windowBucket = Math.floor(Date.now() / (windowSeconds * 1000));
  const key = `hangup:rl:${routeKey}:${ip}:${windowBucket}`;

  const upstash = getValidUpstash();
  if (upstash) {
    try {
      return await checkUpstashLimit(
        key,
        limit,
        windowSeconds,
        upstash.upstashUrl,
        upstash.upstashToken
      );
    } catch {
      // Fall back silently to in-memory limiter if Upstash is unreachable
    }
  }

  return checkMemoryLimit(key, limit, windowSeconds);
}
