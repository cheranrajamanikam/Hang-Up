import { beforeEach, describe, expect, it } from "vitest";
import {
  clearMemoryCache,
  getCachedAnalysis,
  hashAnalysisInput,
  setCachedAnalysis,
} from "../lib/cache.js";
import { checkRateLimit, clearMemoryRateLimits } from "../lib/rateLimit.js";
import { CircuitBreaker, isRetryableFailure, withJitteredRetry } from "../lib/resilience.js";

describe("lib/resilience.js — Circuit Breaker & Retry", () => {
  it("opens circuit after 3 consecutive failures and recovers cleanly via half-open", () => {
    let now = 10000;
    const breaker = new CircuitBreaker("gemini", {
      failureThreshold: 3,
      openMs: 60000,
      nowFn: () => now,
    });

    expect(breaker.getState()).toBe("closed");
    expect(breaker.canRequest()).toBe(true);

    breaker.recordFailure(500);
    breaker.recordFailure(502);
    expect(breaker.getState()).toBe("closed");

    breaker.recordFailure(503);
    expect(breaker.getState()).toBe("open");
    expect(breaker.canRequest()).toBe(false);

    // Advance past 60s -> transitions to half-open and allows single probe
    now += 61000;
    expect(breaker.getState()).toBe("half-open");
    expect(breaker.canRequest()).toBe(true);
    expect(breaker.canRequest()).toBe(false);

    breaker.recordSuccess();
    expect(breaker.getState()).toBe("closed");
    expect(breaker.canRequest()).toBe(true);
  });

  it("retries once on 429/5xx/network errors and does not retry 400 validation errors", async () => {
    expect(isRetryableFailure({ status: 429 })).toBe(true);
    expect(isRetryableFailure({ status: 503 })).toBe(true);
    expect(isRetryableFailure(new TypeError("fetch failed"))).toBe(true);
    expect(isRetryableFailure({ status: 400 })).toBe(false);

    let calls503 = 0;
    const okAfterRetry = await withJitteredRetry(
      async () => {
        calls503 += 1;
        if (calls503 === 1) {
          const e = new Error("Temp unavailable");
          e.status = 503;
          throw e;
        }
        return "recovered";
      },
      { baseDelayMs: 5 }
    );
    expect(okAfterRetry).toBe("recovered");
    expect(calls503).toBe(2);

    let calls400 = 0;
    await expect(
      withJitteredRetry(
        async () => {
          calls400 += 1;
          const e = new Error("Bad input");
          e.status = 400;
          throw e;
        },
        { baseDelayMs: 5 }
      )
    ).rejects.toThrow("Bad input");
    expect(calls400).toBe(1);
  });
});

describe("lib/rateLimit.js — Sliding Per-IP Limiter", () => {
  beforeEach(() => {
    clearMemoryRateLimits();
  });

  it("enforces limit accurately and returns retry countdown", async () => {
    const mockReq = {
      headers: new Headers({ "x-forwarded-for": "203.0.113.9, 10.0.0.1" }),
    };
    const r1 = await checkRateLimit(mockReq, "unit", { limit: 2, windowSeconds: 60 });
    const r2 = await checkRateLimit(mockReq, "unit", { limit: 2, windowSeconds: 60 });
    const r3 = await checkRateLimit(mockReq, "unit", { limit: 2, windowSeconds: 60 });

    expect(r1.allowed).toBe(true);
    expect(r2.allowed).toBe(true);
    expect(r3.allowed).toBe(false);
    expect(r3.resetInSeconds).toBeGreaterThan(0);
  });
});

describe("lib/cache.js — Real AI Cache Only & TTL", () => {
  beforeEach(() => {
    clearMemoryCache();
  });

  it("hashes normalized input + language consistently", () => {
    const h1 = hashAnalysisInput("Hello   scam", "en-IN");
    const h2 = hashAnalysisInput("Hello scam", "en-IN");
    const h3 = hashAnalysisInput("Hello scam", "ta-IN");
    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
  });

  it("caches real AI results for 1h TTL and refuses rules-only fallback results", async () => {
    let now = 100000;
    const nowFn = () => now;

    const fallbackObj = {
      verdict: "SCAM_LIKELY",
      risk_score: 90,
      analysis_mode: "basic check (AI unavailable)",
    };
    const storedFallback = await setCachedAnalysis("pay cbi now", "en-IN", fallbackObj, nowFn);
    expect(storedFallback).toBe(false);
    expect(await getCachedAnalysis("pay cbi now", "en-IN", nowFn)).toBeNull();

    const realAiObj = {
      verdict: "SCAM_LIKELY",
      risk_score: 92,
      analysis_mode: "AI + rules",
    };
    const storedReal = await setCachedAnalysis("pay cbi now", "en-IN", realAiObj, nowFn, 3600);
    expect(storedReal).toBe(true);
    expect(await getCachedAnalysis("pay cbi now", "en-IN", nowFn)).toEqual(realAiObj);

    now += 3601 * 1000;
    expect(await getCachedAnalysis("pay cbi now", "en-IN", nowFn)).toBeNull();
  });
});
