/**
 * Supabase browser client & RLS-protected `analyses` helpers.
 * All queries are guarded with a 5s timeout and circuit breaker; gracefully falls back to
 * guest mode whenever Supabase env vars are missing, invalid, or unreachable.
 */

import { createClient } from "@supabase/supabase-js";
import { FEATURES, SUPABASE_TIMEOUT_MS } from "./config.js";
import { CircuitOpenError, getProviderBreaker, withTimeout } from "./resilience.js";

let cachedClient = null;

export function isSupabaseConfigured() {
  if (!FEATURES.SUPABASE_HISTORY) return false;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !key) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function getSupabaseClient() {
  if (!isSupabaseConfigured()) return null;
  if (!cachedClient) {
    cachedClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL.trim(),
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY.trim(),
      {
        auth: {
          persistSession: true,
          detectSessionInUrl: true,
        },
      }
    );
  }
  return cachedClient;
}

async function runSupabaseOp(label, opFn) {
  const breaker = getProviderBreaker("supabase");
  if (!breaker.canRequest()) {
    throw new CircuitOpenError("supabase", breaker.getSnapshot().reopenInSeconds * 1000);
  }

  try {
    const res = await withTimeout(opFn(), SUPABASE_TIMEOUT_MS, label);
    breaker.recordSuccess();
    return res;
  } catch (err) {
    breaker.recordFailure(err?.status || err?.code || err?.name || "error");
    throw err;
  }
}

/**
 * Converts a Supabase `analyses` row into HangUp's local History entry format.
 */
export function rowToHistoryEntry(row) {
  const created = row.created_at ? new Date(row.created_at) : new Date();
  const actions = row.actions && typeof row.actions === "object" ? row.actions : {};
  const summaryObj = row.summary && typeof row.summary === "object" ? row.summary : {};

  return {
    id: row.id,
    remoteId: row.id,
    type: row.type || "message",
    title: row.title || row.scam_type || "Scam check",
    language: row.language || "en-IN",
    text: row.transcript_or_text || "",
    createdAt: created.toISOString(),
    timestamp: created.toLocaleString([], {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }),
    result: {
      verdict: row.verdict || "NO_STRONG_SIGNS",
      risk_score: Number(row.risk_score ?? 0),
      confidence: Number(actions.confidence ?? 70),
      scam_type: row.scam_type || row.title || "Scam check",
      stage_reached: Array.isArray(row.stage_reached) ? row.stage_reached : [],
      predicted_next: actions.predicted_next || "",
      tactics: Array.isArray(actions.tactics) ? actions.tactics : [],
      links: Array.isArray(actions.links) ? actions.links : [],
      main_instruction: actions.main_instruction || summaryObj.what_to_do || "",
      why_simple: actions.why_simple || summaryObj.what_happened || "",
      say_this: actions.say_this || "",
      family_alert: actions.family_alert || "",
      uncertainty: actions.uncertainty || "",
      do_not: Array.isArray(actions.do_not) ? actions.do_not : [],
      summary: summaryObj,
      language: row.language || "en-IN",
      analysis_mode: actions.analysis_mode || "AI + rules",
    },
  };
}

export function historyEntryToRow(userId, entry) {
  const r = entry.result || {};
  return {
    user_id: userId,
    type: entry.type || "message",
    title: entry.title || r.scam_type || "Scam check",
    language: entry.language || r.language || "en-IN",
    verdict: r.verdict || "NO_STRONG_SIGNS",
    risk_score: Math.max(0, Math.min(100, Math.round(Number(r.risk_score ?? 0)))),
    scam_type: r.scam_type || "Scam check",
    stage_reached: Array.isArray(r.stage_reached) ? r.stage_reached : [],
    transcript_or_text: String(entry.text || ""),
    summary: r.summary || {
      what_happened: r.scam_type || "",
      tactics_summary: "",
      verdict_summary: `${r.verdict || ""} (${r.risk_score ?? 0}/100)`,
      what_to_do: r.main_instruction || "",
    },
    actions: {
      confidence: r.confidence,
      predicted_next: r.predicted_next,
      tactics: r.tactics || [],
      links: r.links || [],
      main_instruction: r.main_instruction || "",
      why_simple: r.why_simple || "",
      say_this: r.say_this || "",
      family_alert: r.family_alert || "",
      uncertainty: r.uncertainty || "",
      do_not: r.do_not || [],
      analysis_mode: r.analysis_mode || "AI + rules",
    },
  };
}

export async function fetchUserAnalyses(userId) {
  const client = getSupabaseClient();
  if (!client || !userId) return [];
  return runSupabaseOp("supabase:fetch", async () => {
    const { data, error } = await client
      .from("analyses")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw error;
    return (data || []).map(rowToHistoryEntry);
  });
}

export async function insertUserAnalysis(userId, entry) {
  const client = getSupabaseClient();
  if (!client || !userId) return null;
  const payload = historyEntryToRow(userId, entry);
  return runSupabaseOp("supabase:insert", async () => {
    const { data, error } = await client.from("analyses").insert(payload).select("*").single();
    if (error) throw error;
    return rowToHistoryEntry(data);
  });
}

export async function updateUserAnalysis(userId, rowId, entry) {
  const client = getSupabaseClient();
  if (!client || !userId || !rowId) return null;
  const payload = historyEntryToRow(userId, entry);
  return runSupabaseOp("supabase:update", async () => {
    const { data, error } = await client
      .from("analyses")
      .update(payload)
      .eq("id", rowId)
      .eq("user_id", userId)
      .select("*")
      .single();
    if (error) throw error;
    return rowToHistoryEntry(data);
  });
}

export async function deleteUserAnalysis(userId, rowId) {
  const client = getSupabaseClient();
  if (!client || !userId || !rowId) return;
  return runSupabaseOp("supabase:delete", async () => {
    const { error } = await client
      .from("analyses")
      .delete()
      .eq("id", rowId)
      .eq("user_id", userId);
    if (error) throw error;
  });
}

export async function deleteAllUserAnalyses(userId) {
  const client = getSupabaseClient();
  if (!client || !userId) return;
  return runSupabaseOp("supabase:deleteAll", async () => {
    const { error } = await client.from("analyses").delete().eq("user_id", userId);
    if (error) throw error;
  });
}
