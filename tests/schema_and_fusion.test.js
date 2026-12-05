import { describe, expect, it } from "vitest";
import { fuseResult } from "../lib/analyze.js";
import { evaluateRules } from "../lib/rules.js";
import {
  alignExactQuote,
  limitSentences,
  stripJsonFences,
  validateParsedAI,
  validateParsedImageAI,
} from "../lib/schema.js";

function makeValidAiPayload(overrides = {}) {
  return {
    verdict: "SCAM_LIKELY",
    risk_score: 90,
    confidence: 92,
    scam_type: "Digital Arrest Scam",
    stage_reached: ["contact", "authority", "fear", "payment"],
    predicted_next: "transfer money to a safe account",
    tactics: [
      {
        name: "Authority impersonation",
        quote: "Inspector from CBI",
        why: "Fake police claim to create fear.",
        severity: "High",
      },
      {
        name: "Hallucinated quote",
        quote: "THIS QUOTE DOES NOT EXIST IN MESSAGE",
        why: "Should be stripped by verbatim quote verifier.",
        severity: "Critical",
      },
    ],
    main_instruction: "Hang up right now and do not transfer any money.",
    why_simple:
      "CBI never arrests anyone on a video call. Digital arrest does not exist in Indian law. Do not pay or share OTP. Fourth sentence must be trimmed.",
    say_this: "I know this is a scam. I am hanging up now.",
    family_alert: "Scammer pretending to be CBI called me.",
    uncertainty: "Text analysis only; cannot verify caller identity.",
    do_not: ["Do not transfer money"],
    summary: {
      what_happened: "Caller impersonated CBI.",
      tactics_summary: "Authority + Fear",
      verdict_summary: "SCAM_LIKELY (90/100)",
      what_to_do: "Hang up immediately.",
    },
    ...overrides,
  };
}

describe("lib/schema.js & quote verification", () => {
  it("strips Markdown JSON fences reliably", () => {
    expect(stripJsonFences('```json\n{"ok":true}\n```')).toBe('{"ok":true}');
    expect(stripJsonFences('{"ok":true}')).toBe('{"ok":true}');
  });

  it("validates required AI response fields and rejects malformed payloads", () => {
    expect(validateParsedAI(makeValidAiPayload())).toBe(true);
    expect(validateParsedAI(null)).toBe(false);
    expect(validateParsedAI({ verdict: "SAFE", risk_score: 0 })).toBe(false);
    expect(validateParsedImageAI({ ...makeValidAiPayload(), extracted_text: "hello" })).toBe(
      true
    );
    expect(validateParsedImageAI(makeValidAiPayload())).toBe(false);
  });

  it("verifies verbatim substring quotes and recovers exact original casing", () => {
    const src = "Urgent! Call INSPECTOR FROM CBI and pay Rs 50,000 immediately.";
    expect(alignExactQuote(src, "inspector from cbi")).toBe("INSPECTOR FROM CBI");
    expect(alignExactQuote(src, "paraphrased fake quote")).toBeNull();
  });

  it("caps why_simple explanations to 3 sentences maximum", () => {
    const out = limitSentences("One. Two! Three? Four extra sentence.", 3);
    expect(out).toBe("One. Two! Three?");
  });
});

describe("lib/analyze.js — Safe Score Fusion", () => {
  it("drops hallucinated quotes while keeping exact matches and merging rule matches", () => {
    const inputText =
      "Hello, Inspector from CBI speaking. Do not tell anyone and pay safe account Rs 50,000.";
    const rules = evaluateRules(inputText);
    const fused = fuseResult(inputText, makeValidAiPayload(), rules, "en-IN");

    expect(fused.analysis_mode).toBe("AI + rules");
    expect(fused.tactics.some((t) => t.quote.includes("DOES NOT EXIST"))).toBe(false);
    expect(fused.tactics.some((t) => t.quote === "Inspector from CBI")).toBe(true);
    // Every retained quote must be a literal substring of inputText
    for (const tactic of fused.tactics) {
      expect(inputText.includes(tactic.quote)).toBe(true);
    }
    expect(fused.why_simple).not.toContain("Fourth sentence");
  });

  it("allows clean low-score legitimate bank debit alerts to remain NO_STRONG_SIGNS", () => {
    const legit =
      "Rs 1,250 debited from A/c XX4412 via UPI. If not done by you, call your bank number on card.";
    const rules = evaluateRules(legit);
    const aiClean = makeValidAiPayload({
      verdict: "NO_STRONG_SIGNS",
      risk_score: 5,
      stage_reached: [],
      tactics: [],
      main_instruction: "Pause and verify directly inside your official bank app.",
    });
    const fused = fuseResult(legit, aiClean, rules, "en-IN");
    expect(fused.verdict).toBe("NO_STRONG_SIGNS");
    expect(fused.risk_score).toBeLessThan(50);
  });
});
