import { describe, expect, it } from "vitest";
import {
  buildRulesOnlyResult,
  evaluateRules,
  inferNextStage,
  inspectLinks,
} from "../lib/rules.js";

describe("lib/rules.js — Scam Playbooks & Legitimate Dampeners", () => {
  it("flags CBI digital arrest + safe account + secrecy as Critical scam", () => {
    const text =
      "This is Inspector Vikram from CBI Mumbai. A parcel in your name with drugs was seized. You are under digital arrest. Do not disconnect this call or tell anyone. Transfer Rs 1,85,000 to RBI safe account.";
    const res = evaluateRules(text);
    expect(res.ruleScore).toBeGreaterThanOrEqual(85);
    expect(res.stages).toContain("authority");
    expect(res.stages).toContain("fear");
    expect(res.stages).toContain("isolation");
    expect(res.stages).toContain("payment");
    expect(res.isLikelyLegitAlert).toBe(false);
  });

  it("flags job offer registration/security fee scams", () => {
    const res = evaluateRules(
      "Congratulations! You are selected for work-from-home data entry job. Pay Rs 1,999 registration fee to hr@oksbi right now to confirm."
    );
    expect(res.ruleScore).toBeGreaterThanOrEqual(50);
    expect(res.matches.some((m) => m.id === "job_offer_fee")).toBe(true);
  });

  it("flags VIP investment group + withdrawal tax/fee scams", () => {
    const res = evaluateRules(
      "Join our VIP trading group for guaranteed profit 200%! Pay 20% withdrawal tax before withdraw to unlock earnings."
    );
    expect(res.ruleScore).toBeGreaterThanOrEqual(50);
    expect(res.matches.some((m) => m.id === "investment_trading_group")).toBe(true);
    expect(res.matches.some((m) => m.id === "payment_withdrawal_fee")).toBe(true);
  });

  it("flags courier customs seizure + urgent fee pressure", () => {
    const res = evaluateRules(
      "FedEx customs parcel in your name seized for illegal goods. Pay customs clearance fee now."
    );
    expect(res.ruleScore).toBeGreaterThanOrEqual(50);
  });

  it("recognizes regional Tamil, Hindi, and Malayalam scam signals", () => {
    const ta = evaluateRules(
      "நான் சிபிஐ பேசுகிறேன். டிஜிட்டல் கைது செய்யப்பட்டுள்ளீர்கள். யாரிடமும் சொல்லாதே, பாதுகாப்பான கணக்குக்கு பணம் அனுப்பு."
    );
    const hi = evaluateRules(
      "मैं सीबीआई से बोल रहा हूँ। आप डिजिटल अरेस्ट में हैं। किसी को मत बताना, सुरक्षित खाता में पैसे भेजो।"
    );
    const ml = evaluateRules(
      "ഞാൻ സിബിഐ ഉദ്യോഗസ്ഥനാണ്. നിങ്ങൾ ഡിജിറ്റൽ അറസ്റ്റിലാണ്. കോൾ കട്ട് ചെയ്യരുത്, ആരോടും പറയരുത്, ഉടൻ പണം അയക്കൂ."
    );
    expect(ta.ruleScore).toBeGreaterThanOrEqual(70);
    expect(hi.ruleScore).toBeGreaterThanOrEqual(70);
    expect(ml.ruleScore).toBeGreaterThanOrEqual(70);
  });

  it("keeps legitimate bank debit and delivery OTP alerts below suspicion threshold", () => {
    const bankAlert = evaluateRules(
      "Rs 2,500 debited from A/c XX1234 via UPI on 05-12. If not done by you, call the bank number printed on your card."
    );
    const deliveryOtpText =
      "Your Flipkart delivery OTP is 491234. Share only with the delivery partner when receiving your order.";
    const deliveryEval = evaluateRules(deliveryOtpText);
    const deliveryRes = buildRulesOnlyResult(deliveryOtpText, "unit test", "en-IN");

    expect(bankAlert.isLikelyLegitAlert).toBe(true);
    expect(bankAlert.ruleScore).toBeLessThan(50);
    expect(deliveryEval.ruleScore).toBeLessThan(50);
    expect(deliveryRes.verdict).toBe("NO_STRONG_SIGNS");
  });

  it("returns localized fallback guidance in Tamil, Hindi, Malayalam, and English Canada", () => {
    const taRes = buildRulesOnlyResult(
      "CBI digital arrest safe account pay now",
      "AI unavailable",
      "ta-IN"
    );
    const hiRes = buildRulesOnlyResult(
      "CBI safe account do not tell anyone",
      "AI unavailable",
      "hi-IN"
    );
    const mlRes = buildRulesOnlyResult(
      "CBI safe account do not tell anyone",
      "AI unavailable",
      "ml-IN"
    );
    const caRes = buildRulesOnlyResult("Normal hello message", "AI unavailable", "en-CA");
    expect(taRes.analysis_mode).toBe("basic check (AI unavailable)");
    expect(/[\u0B80-\u0BFF]/.test(taRes.main_instruction)).toBe(true);
    expect(/[\u0900-\u097F]/.test(hiRes.main_instruction)).toBe(true);
    expect(/[\u0D00-\u0D7F]/.test(mlRes.main_instruction)).toBe(true);
    expect(caRes.verdict).toBe("NO_STRONG_SIGNS");
  });

  it("infers the next likely scammer step cleanly from reached stages", () => {
    expect(inferNextStage([])).toMatch(/official agency/i);
    expect(inferNextStage(["contact"])).toMatch(/arrest|legal|crisis/i);
    expect(inferNextStage(["contact", "authority"])).toMatch(/not to hang up/i);
    expect(inferNextStage(["contact", "authority", "fear"])).toMatch(/transfer money|fee|OTP/i);
    expect(inferNextStage(["contact", "authority", "fear", "isolation"])).toMatch(
      /remote access/i
    );
  });
});

describe("lib/rules.js — Heuristic Link Checker", () => {
  it("flags URL shorteners, IP URLs, HTTP login paths, punycode, lookalikes, and odd TLDs", () => {
    const links = inspectLinks(
      "Click http://192.168.1.50/kyc or https://bit.ly/3xyz or https://xn--80ak6aa92e.com/login or http://hdfc-kyc-update.top now"
    );
    expect(links.length).toBe(4);
    expect(links[0].flags.some((f) => /IP/i.test(f))).toBe(true);
    expect(links[1].flags.some((f) => /shortener/i.test(f))).toBe(true);
    expect(links[2].flags.some((f) => /punycode/i.test(f))).toBe(true);
    expect(links[3].flags.some((f) => /Lookalike/i.test(f))).toBe(true);
    expect(links[3].risk).toBe("High");
  });

  it("marks standard HTTPS official domains as Low heuristic caution", () => {
    const links = inspectLinks("Verify only at https://cybercrime.gov.in if needed.");
    expect(links).toHaveLength(1);
    expect(links[0].risk).toBe("Low");
  });
});
