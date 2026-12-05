/**
 * Client-side fetch wrapper with AbortController timeout, single jittered retry on 5xx/network,
 * Retry-After parsing on HTTP 429, and browser offline detection.
 * Preserves user input on error and never throws unhandled exceptions to UI components.
 */

export async function fetchJsonWithResilience(
  url,
  options = {},
  { timeoutMs = 15000, retryTransient = true } = {}
) {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return {
      ok: false,
      offline: true,
      status: 0,
      data: null,
      error: "You're offline. Reconnect to check with AI and tap Retry.",
    };
  }

  const maxAttempts = retryTransient ? 2 : 1;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
      });

      const contentType = response.headers.get("content-type") || "";
      const data = contentType.includes("application/json")
        ? await response.json().catch(() => null)
        : null;

      if (response.ok) {
        return {
          ok: true,
          offline: false,
          status: response.status,
          data,
          error: "",
        };
      }

      if (response.status === 429) {
        const headerRetry = Number(response.headers.get("retry-after"));
        const retrySec =
          Number.isFinite(headerRetry) && headerRetry > 0
            ? headerRetry
            : Number(data?.retryAfterSeconds || 15);
        return {
          ok: false,
          offline: false,
          status: 429,
          retryAfterSeconds: retrySec,
          data,
          error:
            data?.error ||
            `Too many requests right now. Please wait ${retrySec} seconds and tap Retry.`,
        };
      }

      const isTransientServer = response.status >= 500 && response.status <= 599;
      if (isTransientServer && attempt === 0 && maxAttempts > 1) {
        await new Promise((r) => setTimeout(r, 220 + Math.floor(Math.random() * 140)));
        continue;
      }

      return {
        ok: false,
        offline: false,
        status: response.status,
        data,
        error: data?.error || "Could not complete request right now. Please tap Retry.",
      };
    } catch (err) {
      const isAbort = err?.name === "AbortError" || err?.name === "TimeoutError";
      if (!isAbort && attempt === 0 && maxAttempts > 1) {
        await new Promise((r) => setTimeout(r, 220 + Math.floor(Math.random() * 140)));
        continue;
      }
      const isNowOffline = typeof navigator !== "undefined" && navigator.onLine === false;
      return {
        ok: false,
        offline: isNowOffline,
        status: 0,
        data: null,
        error: isNowOffline
          ? "You're offline. Reconnect and tap Retry."
          : isAbort
            ? "Request took too long. Your message is still here—tap Retry."
            : "Connection interrupted. Your message is still here—tap Retry.",
      };
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    ok: false,
    offline: false,
    status: 0,
    data: null,
    error: "Request failed. Please tap Retry.",
  };
}
