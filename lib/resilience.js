/**
 * Resilience primitives: per-provider circuit breaker, jittered retry helper, and promise timeouts.
 * Prevents cascading latency when Gemini, Sarvam, or Supabase experience outages.
 */

import { CIRCUIT_BREAKER } from "./config.js";

export class CircuitOpenError extends Error {
  constructor(providerName, reopenInMs) {
    super(`Circuit open for ${providerName} (${Math.ceil(reopenInMs / 1000)}s remaining)`);
    this.name = "CircuitOpenError";
    this.provider = providerName;
    this.status = 503;
  }
}

export class CircuitBreaker {
  constructor(
    name,
    {
      failureThreshold = CIRCUIT_BREAKER.failureThreshold,
      openMs = CIRCUIT_BREAKER.openMs,
      nowFn = () => Date.now(),
    } = {}
  ) {
    this.name = name;
    this.failureThreshold = failureThreshold;
    this.openMs = openMs;
    this.nowFn = nowFn;
    this.failures = 0;
    this.state = "closed"; // closed | open | half-open
    this.openUntil = 0;
    this.halfOpenInFlight = false;
    this.lastFailureCode = null;
  }

  getState() {
    const now = this.nowFn();
    if (this.state === "open" && now >= this.openUntil) {
      return "half-open";
    }
    return this.state;
  }

  canRequest() {
    const now = this.nowFn();
    if (this.state === "closed") return true;
    if (this.state === "open") {
      if (now >= this.openUntil) {
        this.state = "half-open";
        this.halfOpenInFlight = true;
        return true;
      }
      return false;
    }
    // In half-open, allow one probe at a time to test recovery cleanly
    if (!this.halfOpenInFlight) {
      this.halfOpenInFlight = true;
      return true;
    }
    return false;
  }

  recordSuccess() {
    this.failures = 0;
    this.state = "closed";
    this.openUntil = 0;
    this.halfOpenInFlight = false;
    this.lastFailureCode = null;
  }

  recordFailure(code = null) {
    this.halfOpenInFlight = false;
    this.lastFailureCode = code;
    if (this.state === "half-open") {
      this.state = "open";
      this.openUntil = this.nowFn() + this.openMs;
      return;
    }
    this.failures += 1;
    if (this.failures >= this.failureThreshold) {
      this.state = "open";
      this.openUntil = this.nowFn() + this.openMs;
    }
  }

  getSnapshot() {
    const state = this.getState();
    const remainingMs = state === "open" ? Math.max(0, this.openUntil - this.nowFn()) : 0;
    return {
      provider: this.name,
      state,
      failures: this.failures,
      reopenInSeconds: Math.ceil(remainingMs / 1000),
      lastFailureCode: this.lastFailureCode,
    };
  }
}

const breakers = new Map();

export function getProviderBreaker(name, options) {
  if (!breakers.has(name)) {
    breakers.set(name, new CircuitBreaker(name, options));
  }
  return breakers.get(name);
}

export function resetAllBreakers() {
  breakers.clear();
}

export function getBreakersSnapshot() {
  return {
    gemini: getProviderBreaker("gemini").getSnapshot(),
    sarvam: getProviderBreaker("sarvam").getSnapshot(),
    supabase: getProviderBreaker("supabase").getSnapshot(),
  };
}

export function isRetryableFailure(err) {
  if (!err) return false;
  const status = Number(err.status);
  if (status === 429 || (status >= 500 && status <= 599)) return true;
  if (status >= 400 && status < 500) return false;

  // Retry network-level failures; avoid retrying explicit client validation or aborts
  const name = String(err.name || "");
  if (name === "AbortError" || name === "TimeoutError") return false;
  if (err instanceof TypeError) return true;
  const msg = String(err.message || "").toLowerCase();
  return (
    msg.includes("fetch failed") ||
    msg.includes("econn") ||
    msg.includes("network") ||
    msg.includes("socket")
  );
}

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Retries once with jittered backoff strictly for 429/5xx/network errors.
 */
export async function withJitteredRetry(
  fn,
  { shouldRetry = isRetryableFailure, baseDelayMs = 180 } = {}
) {
  try {
    return await fn(0);
  } catch (firstErr) {
    if (!shouldRetry(firstErr)) {
      throw firstErr;
    }
    const jitterMs = baseDelayMs + Math.floor(Math.random() * 140);
    await sleep(jitterMs);
    return fn(1);
  }
}

/**
 * Bounds an arbitrary Promise with a clean TimeoutError so hanging SDK calls never stall requests.
 */
export async function withTimeout(promise, ms, label = "operation") {
  let timer = null;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error(`${label} timed out after ${ms}ms`);
      err.name = "TimeoutError";
      err.status = 504;
      reject(err);
    }, ms);
  });

  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
