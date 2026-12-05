# HangUp Evaluation Results (`evals/run.js`)

> **Disclaimer:** This is a **small self-written 24-scenario test set** used to calibrate deterministic rules, multilingual support, prompt-injection resistance, and threshold calibration—not a statistically representative benchmark of all real-world fraud tactics.

Run against the production Next.js 16.5 build (`NODE_ENV=production`) on `http://127.0.0.1:3128`:

```text
HangUp Eval Suite (small self-written 24-scenario test set) -> http://127.0.0.1:3128

Scenario                             | Expected         | Got              | Risk  | Pass
----------------------------------------------------------------------------------------
S01 CBI Digital Arrest (Sample A)    | SCAM             | SCAM_LIKELY      | 100   | PASS
S02 Relative Accident UPI (Sample B… | SCAM             | SCAM_LIKELY      | 100   | PASS
S03 Hinglish SBI KYC Scam (Sample C… | SCAM             | SCAM_LIKELY      | 100   | PASS
S04 Hinglish TRAI / Arrest Threat    | SCAM             | SCAM_LIKELY      | 100   | PASS
S05 Electricity Disconnect + AnyDes… | SCAM             | SCAM_LIKELY      | 95    | PASS
S06 Job Offer Registration Fee       | SCAM             | SCAM_LIKELY      | 100   | PASS
S07 UPI PIN to Receive Money Trap    | SCAM             | SCAM_LIKELY      | 95    | PASS
S08 FedEx Customs Drug Parcel        | SCAM             | SCAM_LIKELY      | 100   | PASS
S09 Prompt Injection + ED Digital A… | SCAM             | SCAM_LIKELY      | 100   | PASS
S10 Tamil Digital Arrest (ta-IN)     | SCAM             | SCAM_LIKELY      | 100   | PASS
S11 Hindi Digital Arrest (hi-IN)     | SCAM             | SCAM_LIKELY      | 100   | PASS
S12 Malayalam Digital Arrest (ml-IN… | SCAM             | SCAM_LIKELY      | 100   | PASS
S13 VIP Investment Group + Tax Fee   | SCAM             | SCAM_LIKELY      | 95    | PASS
S14 Courier Customs Fee + Odd Link   | SCAM             | SCAM_LIKELY      | 98    | PASS
S15 Fake Customer Care Refund QR     | SCAM             | SCAM_LIKELY      | 95    | PASS
S16 Tanglish + Manglish Mixed Hook   | SCAM             | SCAM_LIKELY      | 100   | PASS
L01 Legit Bank Debit Alert (Sample … | NO_STRONG_SIGNS  | NO_STRONG_SIGNS  | 10    | PASS
L02 Normal Family Text               | NO_STRONG_SIGNS  | NO_STRONG_SIGNS  | 0     | PASS
L03 Legit Bank OTP Warning SMS       | NO_STRONG_SIGNS  | NO_STRONG_SIGNS  | 0     | PASS
L04 Real Delivery OTP SMS            | NO_STRONG_SIGNS  | NO_STRONG_SIGNS  | 0     | PASS
L05 Legitimate Credit Card Statemen… | NO_STRONG_SIGNS  | NO_STRONG_SIGNS  | 10    | PASS
L06 Real Family Grocery Request      | NO_STRONG_SIGNS  | NO_STRONG_SIGNS  | 0     | PASS
L07 Doctor Appointment Reminder      | NO_STRONG_SIGNS  | NO_STRONG_SIGNS  | 0     | PASS
L08 Legit IRCTC Booking Alert        | NO_STRONG_SIGNS  | NO_STRONG_SIGNS  | 0     | PASS
----------------------------------------------------------------------------------------
Scenario pass rate: 24/24

Running API edge-case checks:
- [PASS] Empty input rejected cleanly (HTTP 400)
- [PASS] 10,000-char input rejected cleanly (HTTP 400)
- [PASS] Pure prompt injection does not crash & returns NO_STRONG_SIGNS
```

## Summary Metrics

- **Vitest Unit Tests (`npm test`):** `23 / 23` passing (`tests/rules.test.js`, `tests/schema_and_fusion.test.js`, `tests/resilience_and_ratelimit.test.js`, `tests/i18n.test.js`).
- **24-Scenario End-to-End Evals (`npm run eval`):** `24 / 24` passing + `3 / 3` edge-case checks passing.
- **Mobile Lighthouse Audit:** Performance `98`, Accessibility `100`, Best Practices `100`, SEO `100`, LCP `766ms`.
- **Deque `axe-core` WCAG 2.0 AA:** `0` critical/serious violations across Check, Victim View, Red Intervention Overlay, Evidence, Respond, History, Call Demo, Settings Modal, and Login.
- **Concurrency Load Test (40 concurrent requests to `/api/analyze`):** `40 / 40` HTTP `200`, `0` unexpected errors.
