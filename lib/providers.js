/**
 * External AI provider clients (Gemini Flash & Sarvam AI) wrapped with:
 * - Strict AbortController timeouts (Gemini 10s, Sarvam 8s)
 * - 1 jittered retry on 429/5xx/network errors
 * - Per-provider circuit breakers (open for 60s after 3 consecutive failures)
 * - Model & secondary-key fallback chain (primary -> secondary model -> GEMINI_API_KEY_2 -> rules)
 * Never logs user message content, audio bytes, or API keys.
 */

import {
  GEMINI_API_BASE,
  GEMINI_MODEL,
  GEMINI_SECONDARY_MODEL,
  GEMINI_TIMEOUT_MS,
  SARVAM_API_BASE,
  SARVAM_STT_MODEL,
  SARVAM_TIMEOUT_MS,
  SARVAM_TRANSLATE_MODEL,
  SARVAM_TTS_FALLBACK_MODEL,
  SARVAM_TTS_MODEL,
} from "./config.js";
import { CircuitOpenError, getProviderBreaker, withJitteredRetry } from "./resilience.js";
import { stripJsonFences } from "./schema.js";

let roundRobinCursor = 0;

export function getGeminiKeys() {
  return [process.env.GEMINI_API_KEY, process.env.GEMINI_API_KEY_2]
    .map((k) => (typeof k === "string" ? k.trim() : ""))
    .filter(Boolean);
}

export function getGeminiModels() {
  const models = [GEMINI_MODEL, GEMINI_SECONDARY_MODEL]
    .map((m) => (typeof m === "string" ? m.trim() : ""))
    .filter(Boolean);
  return [...new Set(models)];
}

async function fetchGeminiModelOnce({
  apiKey,
  model,
  systemInstruction,
  parts,
  responseSchema,
  validateFn,
  timeoutMs,
}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const endpoint = `${GEMINI_API_BASE}/models/${encodeURIComponent(model)}:generateContent`;
  const startedAt = Date.now();

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: "user", parts }],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema,
        },
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const err = new Error(`Gemini HTTP ${response.status} (${model})`);
      err.status = response.status;
      throw err;
    }

    const payload = await response.json();
    const rawContent = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawContent) {
      const emptyErr = new Error(`Empty Gemini response (${model})`);
      emptyErr.status = 502;
      throw emptyErr;
    }

    const parsed = JSON.parse(stripJsonFences(rawContent));
    if (!validateFn(parsed)) {
      const schemaErr = new Error(`Gemini JSON failed validation (${model})`);
      schemaErr.status = 422;
      throw schemaErr;
    }

    return parsed;
  } catch (err) {
    const elapsedMs = Date.now() - startedAt;
    console.warn(
      `[hangup][gemini] model=${model} code=${err?.status || err?.name || "error"} ms=${elapsedMs}`
    );
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Requests structured JSON from Gemini using the fallback chain:
 * Primary model -> Secondary model -> Optional GEMINI_API_KEY_2 -> caller rules fallback.
 */
export async function requestGeminiJson({
  systemInstruction,
  buildParts,
  responseSchema,
  validateFn,
  timeoutMs = GEMINI_TIMEOUT_MS,
}) {
  const keys = getGeminiKeys();
  if (keys.length === 0) {
    const noKeyErr = new Error("GEMINI_API_KEY not configured");
    noKeyErr.status = 503;
    throw noKeyErr;
  }

  const breaker = getProviderBreaker("gemini");
  if (!breaker.canRequest()) {
    const snap = breaker.getSnapshot();
    throw new CircuitOpenError("gemini", snap.reopenInSeconds * 1000);
  }

  const models = getGeminiModels();
  const startKeyIdx = roundRobinCursor % keys.length;
  roundRobinCursor = (roundRobinCursor + 1) % keys.length;
  const orderedKeys =
    keys.length > 1 ? [keys[startKeyIdx], ...keys.filter((_, i) => i !== startKeyIdx)] : keys;

  let lastError = null;
  let anyProviderSuccess = false;

  try {
    for (const apiKey of orderedKeys) {
      for (const model of models) {
        try {
          const parsed = await withJitteredRetry((attempt) =>
            fetchGeminiModelOnce({
              apiKey,
              model,
              systemInstruction,
              parts: buildParts(attempt === 1),
              responseSchema,
              validateFn,
              timeoutMs,
            })
          );
          anyProviderSuccess = true;
          breaker.recordSuccess();
          return { parsed, model };
        } catch (err) {
          lastError = err;
          // If response was unparseable JSON once, try strict JSON reminder on same model before moving on
          if (err?.status === 422 || err instanceof SyntaxError) {
            try {
              const retried = await fetchGeminiModelOnce({
                apiKey,
                model,
                systemInstruction,
                parts: buildParts(true),
                responseSchema,
                validateFn,
                timeoutMs,
              });
              anyProviderSuccess = true;
              breaker.recordSuccess();
              return { parsed: retried, model };
            } catch (jsonRetryErr) {
              lastError = jsonRetryErr;
            }
          }
        }
      }
    }

    if (!anyProviderSuccess) {
      breaker.recordFailure(lastError?.status || lastError?.name || "error");
    }
    throw lastError || new Error("Gemini fallback chain exhausted");
  } catch (err) {
    if (!anyProviderSuccess && breaker.getState() !== "open") {
      // Failure recorded cleanly above when chain ended without throwing early
    }
    throw err;
  }
}

async function fetchSarvamJson(path, { body, headers = {}, isForm = false }) {
  const apiKey = process.env.SARVAM_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error("SARVAM_API_KEY not configured");
    err.status = 503;
    throw err;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SARVAM_TIMEOUT_MS);
  const startedAt = Date.now();

  try {
    const res = await fetch(`${SARVAM_API_BASE}${path}`, {
      method: "POST",
      headers: {
        ...(isForm ? {} : { "Content-Type": "application/json" }),
        "api-subscription-key": apiKey,
        ...headers,
      },
      body: isForm ? body : JSON.stringify(body),
      signal: controller.signal,
    });

    if (!res.ok) {
      const err = new Error(`Sarvam HTTP ${res.status} on ${path}`);
      err.status = res.status;
      throw err;
    }

    return await res.json();
  } catch (err) {
    const elapsedMs = Date.now() - startedAt;
    console.warn(
      `[hangup][sarvam] path=${path} code=${err?.status || err?.name || "error"} ms=${elapsedMs}`
    );
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function callSarvamTranslate({ text, targetCode }) {
  const breaker = getProviderBreaker("sarvam");
  if (!breaker.canRequest()) {
    throw new CircuitOpenError("sarvam", breaker.getSnapshot().reopenInSeconds * 1000);
  }

  try {
    const data = await withJitteredRetry(() =>
      fetchSarvamJson("/translate", {
        body: {
          input: text.slice(0, 1000),
          source_language_code: "en-IN",
          target_language_code: targetCode,
          model: SARVAM_TRANSLATE_MODEL,
          mode: "modern-colloquial",
        },
      })
    );
    if (!data?.translated_text) {
      const err = new Error("Missing translated_text from Sarvam");
      err.status = 502;
      throw err;
    }
    breaker.recordSuccess();
    return data.translated_text;
  } catch (err) {
    breaker.recordFailure(err?.status || err?.name || "error");
    throw err;
  }
}

export async function callSarvamTts({ text, languageCode }) {
  const breaker = getProviderBreaker("sarvam");
  if (!breaker.canRequest()) {
    throw new CircuitOpenError("sarvam", breaker.getSnapshot().reopenInSeconds * 1000);
  }

  try {
    try {
      const primaryData = await withJitteredRetry(() =>
        fetchSarvamJson("/text-to-speech", {
          body: {
            text: text.slice(0, 2000),
            language_code: languageCode,
            model: SARVAM_TTS_MODEL,
            speech_sample_rate: 22050,
          },
        })
      );
      if (Array.isArray(primaryData?.audios) && primaryData.audios[0]) {
        breaker.recordSuccess();
        return primaryData.audios[0];
      }
    } catch {
      // Try fallback Sarvam speaker/model before opening breaker
    }

    const fallbackData = await withJitteredRetry(() =>
      fetchSarvamJson("/text-to-speech", {
        body: {
          text: text.slice(0, 2000),
          language_code: languageCode,
          model: SARVAM_TTS_FALLBACK_MODEL,
          speaker: "ritu",
          speech_sample_rate: 22050,
        },
      })
    );
    if (!Array.isArray(fallbackData?.audios) || !fallbackData.audios[0]) {
      const err = new Error("Missing audio payload from Sarvam TTS");
      err.status = 502;
      throw err;
    }
    breaker.recordSuccess();
    return fallbackData.audios[0];
  } catch (err) {
    breaker.recordFailure(err?.status || err?.name || "error");
    throw err;
  }
}

export async function callSarvamStt({ audioFile }) {
  const breaker = getProviderBreaker("sarvam");
  if (!breaker.canRequest()) {
    throw new CircuitOpenError("sarvam", breaker.getSnapshot().reopenInSeconds * 1000);
  }

  try {
    const data = await withJitteredRetry(() => {
      const upstreamForm = new FormData();
      upstreamForm.append("file", audioFile, audioFile.name || "clip.wav");
      upstreamForm.append("model", SARVAM_STT_MODEL);
      upstreamForm.append("mode", "transcribe");
      upstreamForm.append("language_code", "unknown");
      return fetchSarvamJson("/speech-to-text", {
        body: upstreamForm,
        isForm: true,
      });
    });
    breaker.recordSuccess();
    return data;
  } catch (err) {
    breaker.recordFailure(err?.status || err?.name || "error");
    throw err;
  }
}
