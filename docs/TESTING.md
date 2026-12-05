# Testing & Reliability Verification Guide

## Automated Test Suites

| Command          | Tool                                  | What It Verifies                                                                                                                                                                                                                                                                                                                  |
| :--------------- | :------------------------------------ | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run lint`   | ESLint 9 + `eslint-config-next`       | Code correctness, React Hooks rules, Next.js best practices, JSX accessibility rules (`--max-warnings=0`).                                                                                                                                                                                                                        |
| `npm test`       | Vitest (`tests/*.test.js`)            | Deterministic rules (`lib/rules.js`), link heuristics (`inspectLinks`), JSON schema validation, verbatim quote enforcement (`alignExactQuote`), score fusion (`fuseResult`), circuit breaker (`CircuitBreaker`), retry policy (`withJitteredRetry`), per-IP rate limiting, real-AI-only 1h cache, and 5-language i18n key parity. |
| `npm run eval`   | Node harness (`evals/run.js`)         | End-to-end 24 scenarios (16 scams across all playbooks & 5 languages + Tanglish/Manglish; 8 legitimate bank/family/delivery alerts) plus empty, 10k-char, and prompt-injection edge checks. Outputs saved to `docs/EVAL_RESULTS.md`.                                                                                              |
| `npm run build`  | Next.js (`--webpack`)                 | Full production bundle, static generation, CSS compilation, and route compilation.                                                                                                                                                                                                                                                |
| `npm run health` | Node CLI (`scripts/health-check.mjs`) | Verifies `/api/health` readiness, mode (`online`/`basic`), and non-secret provider diagnostics.                                                                                                                                                                                                                                   |

## Manual Real Android Phone Checklist

Verify these on an actual Android device (Chrome, Samsung Internet, and Firefox for Android):

1. **Installability & Back Button:** Visit deployed HTTPS URL -> Chrome menu shows **Install app** -> Install -> Open modal (`Settings` or `Sign in`) or trigger `HANG UP NOW` -> Tap Android hardware/gesture **Back** -> Confirm overlay closes instead of exiting PWA.
2. **Android Share Sheet:** Select suspicious WhatsApp/SMS text OR open a screenshot in Google Photos/Gallery -> **Share -> HangUp** -> Verify `/share` receives text or screenshot and opens Victim View automatically.
3. **Viewport & Soft Keyboard:** Rotate portrait/landscape on a narrow width -> Confirm zero horizontal scrolling, crisp safe-area spacing above gesture bar, and tapping the message input scrolls cleanly without the sticky button blocking text.
4. **Mic & Read Aloud:** Test `Record voice clip` and `Call Demo -> Start call simulation` with mic allowed (live transcription) and mic denied (permission banner + smooth fallback to typed input). Test `Read it aloud` -> press Android Home/lock button -> confirm playback stops immediately.
5. **Downloads:** In History, tap **Download PDF** in Tamil/Hindi/Malayalam -> Confirm native Android download notification (or Share Sheet fallback in restricted webviews) and readable script rendering.
6. **Offline Drill:** Enable Airplane Mode -> Confirm yellow **"You're offline"** banner appears immediately with Retry, typed text stays intact, and reconnecting allows retrying cleanly.

## Known Audit Notes

- `npm audit --audit-level=high` reports **0 vulnerabilities** (`found 0 vulnerabilities` across all 553 installed packages on `next@16.5.0` and `vitest@4.1.12`).
