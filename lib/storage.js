/**
 * Safe client-side localStorage helpers wrapped in try/catch.
 * HangUp always works smoothly even when storage is blocked or unavailable.
 */

import { VALID_LANGUAGE_CODES } from "./config";

const KEYS = {
  language: "hangup_ui_language",
  familyPhone: "hangup_family_whatsapp_number",
  safeWord: "hangup_family_safe_word",
  guestHistory: "hangup_guest_history_v1",
};

function safeGet(key, fallback = "") {
  try {
    if (typeof window === "undefined") return fallback;
    const val = window.localStorage.getItem(key);
    return val !== null ? val : fallback;
  } catch {
    return fallback;
  }
}

function safeSet(key, value) {
  try {
    if (typeof window === "undefined") return;
    if (value) {
      window.localStorage.setItem(key, value);
    } else {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage quota or private mode blocks
  }
}

export function getStoredLanguage() {
  const val = safeGet(KEYS.language, "en-IN");
  return VALID_LANGUAGE_CODES.has(val) ? val : "en-IN";
}

export function saveStoredLanguage(code) {
  if (VALID_LANGUAGE_CODES.has(code)) {
    safeSet(KEYS.language, code);
  }
}

export function getFamilyPhone() {
  return safeGet(KEYS.familyPhone, "");
}

export function saveFamilyPhone(value) {
  const cleaned = String(value || "").replace(/[^\d]/g, "");
  safeSet(KEYS.familyPhone, cleaned);
}

export function getFamilySafeWord() {
  return safeGet(KEYS.safeWord, "");
}

export function saveFamilySafeWord(value) {
  safeSet(
    KEYS.safeWord,
    String(value || "")
      .trim()
      .slice(0, 60)
  );
}

export function getGuestHistory() {
  try {
    const raw = safeGet(KEYS.guestHistory, "");
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveGuestHistory(items) {
  try {
    if (typeof window === "undefined") return;
    if (!Array.isArray(items) || items.length === 0) {
      window.localStorage.removeItem(KEYS.guestHistory);
      return;
    }
    // Keep only text & analysis JSON (never audio/images)
    window.localStorage.setItem(KEYS.guestHistory, JSON.stringify(items.slice(0, 40)));
  } catch {
    // Ignore storage errors
  }
}
