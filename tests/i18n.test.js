import { describe, expect, it } from "vitest";
import { SUPPORTED_LANGUAGES } from "../lib/config.js";
import { getDictionary, t } from "../lib/i18n.js";

describe("lib/i18n.js — 5-Language Parity & Fallbacks", () => {
  const expectedCodes = ["en-IN", "en-CA", "ta-IN", "hi-IN", "ml-IN"];

  it("matches SUPPORTED_LANGUAGES config codes", () => {
    expect(SUPPORTED_LANGUAGES.map((l) => l.code)).toEqual(expectedCodes);
  });

  it("every language has identical non-empty UI keys and localized core CTA strings", () => {
    const baseDict = getDictionary("en-IN");
    const baseKeys = Object.keys(baseDict).sort();
    expect(baseKeys.length).toBeGreaterThan(50);

    for (const code of expectedCodes) {
      const dict = getDictionary(code);
      expect(Object.keys(dict).sort()).toEqual(baseKeys);
      for (const key of baseKeys) {
        expect(typeof dict[key]).toBe("string");
        expect(dict[key].trim().length).toBeGreaterThan(0);
      }
    }

    expect(/[\u0B80-\u0BFF]/.test(t("ta-IN", "checkNow"))).toBe(true);
    expect(/[\u0900-\u097F]/.test(t("hi-IN", "checkNow"))).toBe(true);
    expect(/[\u0D00-\u0D7F]/.test(t("ml-IN", "checkNow"))).toBe(true);
    expect(t("xx-UNKNOWN", "checkNow")).toBe(t("en-IN", "checkNow"));
  });
});
