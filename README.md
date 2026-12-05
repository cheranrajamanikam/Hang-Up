# HangUp — AI Anti-Scam Co-Pilot (Fraud Shield)

Spot and stop Indian phone, video-call, and message scams **during the hook stage** before sending money or sharing an OTP.

[![CI](https://github.com/cheranrajamanikam/Hang-Up/actions/workflows/ci.yml/badge.svg)](https://github.com/cheranrajamanikam/Hang-Up/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-white.svg)](LICENSE)

- **Repository:** https://github.com/cheranrajamanikam/Hang-Up
- **Live Demo:** _Add your Render/Vercel URL after deploying_ (`render.yaml` & `vercel.json` included)
- **Demo Video:** _Add your walkthrough link here_ (see [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md))

---

## The Problem & Who It Helps

Modern digital scams in India—such as fake **"digital arrest"** video calls by "CBI / TRAI / Customs", urgent KYC expiry links, courier customs fees, prepaid job tasks, VIP trading groups, and distressed relative impersonations—succeed by triggering **fear, urgency, secrecy, and isolation** inside the first 60 seconds.

HangUp is designed first for:

- **Elderly parents** who need calm, `18px+`, high-contrast instructions (`HANG UP NOW`, `What to say`, `Alert my family`, `1930 / cybercrime.gov.in`) instead of technical jargon.
- **First-time smartphone users** on budget Android devices with Tamil, Hindi, Malayalam, or English guidance and Read Aloud voice support.
- **Students & job seekers** targeted by prepaid work-from-home offers, fake courier fees, and investment groups.

---

## Challenge Coverage Matrix

| Scam Challenge / Vector                            | How HangUp Covers It                                                                                                                                                            | Where Implemented                                             |
| :------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :------------------------------------------------------------ |
| **"Hook stage" escalation**                        | Models progressive stages (`Contact` -> `Authority` -> `Fear` -> `Isolation` -> `Payment`) and predicts what the caller will ask next.                                          | `lib/config.js`, `components/EvidenceTab.js`                  |
| **Digital Arrest & Fake Police / CBI / ED / TRAI** | Explicitly debunks fake video-call arrests (_"digital arrest does not exist in law"_), rejects "RBI safe account" claims, and triggers full-screen intervention (`risk >= 85`). | `lib/rules.js`, `lib/analyze.js`, `components/VictimView.js`  |
| **Fake KYC / Bank Block Links**                    | Detects lookalike bank/govt domains, HTTP login paths, raw IPs, URL shorteners, punycode, and odd TLDs alongside OTP/APK asks.                                                  | `inspectLinks` in `lib/rules.js`, `components/LinksCard.js`   |
| **Courier / Customs / Utility Scams**              | Flags FedEx/DHL/India Post customs fee hooks and AnyDesk/TeamViewer remote-access traps.                                                                                        | `lib/rules.js`, `lib/analyze.js`                              |
| **Job Offers & VIP Investment Groups**             | Warns against upfront registration/training deposits, task fees, guaranteed trading returns, and withdrawal "taxes".                                                            | `lib/rules.js`, `lib/analyze.js`                              |
| **Fake Customer Care Websites / Ads**              | Flags search-ad refund helplines, support-app downloads, and QR/PIN-to-receive traps.                                                                                           | `lib/rules.js`, `lib/analyze.js`                              |
| **Relative in Trouble**                            | Guides callers to hang up, call the saved family number directly, and verify using their on-device **Family Safe Word**.                                                        | `components/SettingsModal.js`, `components/VictimView.js`     |
| **Urgency & Secrecy Tactics**                      | Detects regional isolation phrases (_"kisi ko mat batana"_, _"yarukkum sollatha"_, _"aarodum parayaruthu"_) in live calls & text.                                               | `lib/rules.js`, `lib/analyze.js`, `components/CallDemoTab.js` |

---

## Key Features

- **Victim View & `>= 85` Intervention:** High-contrast plain instruction (`18px+`), `Read it aloud` (Sarvam TTS / browser speech), `What to say` 2-line script, `Alert my family` WhatsApp prefill, and `1930` / `cybercrime.gov.in` / `Chakshu` reporting routing.
- **Live Call Simulation (`Call Demo`):** Analyzes speech supplied by the user via Web Speech API or 5s `MediaRecorder` -> Sarvam STT clips (plus a ~3 words/sec **Play demo script** across all 5 languages) updating risk, 5-stage **Script Tracker**, and 3D **Guardian Shield** live.
- **Evidence Console:** KPIs, interactive flippable 5-stage **Scam Script Tracker**, clickable verbatim quote highlights (_every quote verified as a literal substring_), heuristic **Links** card, and **"Add what they said next"** multi-turn append.
- **Multimodal Screenshot OCR & Android Share Target:** Compresses Android camera/gallery screenshots (`<= 1600px`, `< 2 MB`), extracts visible text via Gemini, and accepts text/images from the Android Share sheet via `/api/share` -> `/share`.
- **Cloud Auth or Zero-Setup Guest History & PDFs:** Optional Supabase email/Google login (`analyses` table with RLS) or local Guest history, filterable search, TXT/JSON downloads, and Noto Sans Indic PDFs (English, Tamil, Hindi, Malayalam).

---

## How It Works & Fallback Chain

```mermaid
flowchart LR
    U[User: Text / Voice / Screenshot / Share] --> R["1. Deterministic Indian Rules\n(lib/rules.js)"]
    U --> C["2. 1h AI Cache\n(SHA-256 of input+lang)"]
    R --> G1["3a. Gemini Primary\n(gemini-3.5-flash-lite, 10s timeout)"]
    G1 -->|fail/429/5xx| G2["3b. Gemini Secondary\n(gemini-3.8-flash)"]
    G2 -->|fail + key 2| G3["3c. GEMINI_API_KEY_2\n(round-robin)"]
    G3 -->|open circuit / offline| RB["3d. Rules-Only Mode\n('basic check (AI unavailable)')"]
    G1 & G2 & G3 --> F["4. Safe Score & Verbatim Quote Fusion\n(lib/analyze.js)"]
    F --> UI[Victim View / Evidence / Respond / History]
```

Full architectural details and engineering trade-offs live in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/DECISIONS.md](docs/DECISIONS.md).

### The Scam Script Model

HangUp tracks five observable escalation stages:

1. **Contact** — Unsolicited call, new number, or urgent message opens the hook.
2. **Authority claim** — Impersonates CBI, Police, TRAI, RBI, bank staff, or an urgent relative.
3. **Fear / accusation** — Drugs/passport parcels, fake warrants, electricity cutoffs, or emergencies.
4. **Isolation (secrecy)** — Pressure not to disconnect or tell family.
5. **Payment demand** — UPI transfers, "RBI safe accounts", OTP/PIN/CVV, or screen-sharing apps.

---

## Tech Stack & Choices

| Layer                 | Choice                                                                | Why Chosen                                                                                                                            |
| :-------------------- | :-------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------ |
| **Framework & UI**    | Next.js 16 (App Router, JS), Tailwind CSS v4, Poppins                 | Fast SSR/API routes, clean PWA static routing, minimal first-load bundle with lazy 3D & PDF chunks.                                   |
| **Reasoning & OCR**   | Google Gemini Flash (`gemini-3.5-flash-lite` -> `gemini-3.8-flash`)   | Fast structured JSON responses + native multimodal screenshot OCR across Indian scripts & Hinglish/Tanglish/Manglish.                 |
| **Indian Voice**      | Sarvam AI (`saaras:v4`, `mayura:v1`, `bulbul:v4-flash` / `bulbul:v3`) | Built specifically for Indian regional languages (`ta-IN`, `hi-IN`, `ml-IN`, `en-IN`), with browser speech fallback when unavailable. |
| **Auth & Cloud Sync** | Supabase Auth & PostgreSQL (RLS)                                      | Optional zero-backend-boilerplate per-user storage (`auth.uid() = user_id`), falling back smoothly to device Guest mode.              |
| **3D & Exports**      | `@react-three/fiber`, Three.js, lazy `jsPDF` + Noto Sans TTFs         | Progressive 3D Guardian Shield (auto-disables `< 30 FPS` or mobile) and crisp Indic glyph shaping in PDFs.                            |

---

## Multilingual Matrix

| Language         | Code    | UI Dictionary | Gemini Analysis       | Read Aloud Provider                 | PDF Font             |
| :--------------- | :------ | :------------ | :-------------------- | :---------------------------------- | :------------------- |
| English (India)  | `en-IN` | Included      | Included              | Sarvam TTS (Browser fallback)       | Noto Sans            |
| English (Canada) | `en-CA` | Included      | Included              | Browser `speechSynthesis` (`en-CA`) | Noto Sans            |
| Tamil            | `ta-IN` | Included      | Included (+ Tanglish) | Sarvam Translate + TTS              | Noto Sans Tamil      |
| Hindi            | `hi-IN` | Included      | Included (+ Hinglish) | Sarvam Translate + TTS              | Noto Sans Devanagari |
| Malayalam        | `ml-IN` | Included      | Included (+ Manglish) | Sarvam Translate + TTS              | Noto Sans Malayalam  |

---

## Quick Start & Deployment

### Local Development

```bash
git clone https://github.com/cheranrajamanikam/Hang-Up.git
cd Hang-Up
npm install
cp .env.example .env.local
# Add GEMINI_API_KEY (and optional keys) to .env.local — never commit .env files
npm run dev
```

### Verification Commands

```bash
npm run lint       # ESLint (--max-warnings=0)
npm test           # 23 Vitest unit tests (rules, schema, fusion, rate limit, breaker, cache, i18n)
npm run build      # Next.js production webpack build
npm run health     # Check /api/health readiness (while server is running)
npm run eval       # 24-scenario end-to-end eval harness (while server is running)
```

### Deploy on Render or Vercel

- **Render:** Connect `cheranrajamanikam/Hang-Up` via **New -> Blueprint** (`render.yaml`, Node `22`, health check `/api/health`) or **Manual Web Service** (`Build: npm install --include=dev && npm run build`, `Start: npm start`).
- **Vercel:** Region configured in `vercel.json` (`bom1` Mumbai) with `maxDuration` set on all API routes. Ensure `GEMINI_API_KEY` and any optional keys are set in Production environment variables.

### Environment Variables

| Variable                        | Required?   | Purpose                                                                                                 |
| :------------------------------ | :---------- | :------------------------------------------------------------------------------------------------------ |
| `GEMINI_API_KEY`                | Recommended | Gemini Flash text & screenshot OCR analysis (falls back to `"basic check (AI unavailable)"` if absent). |
| `GEMINI_API_KEY_2`              | Optional    | Secondary Gemini key rotated round-robin on failover.                                                   |
| `SARVAM_API_KEY`                | Optional    | Voice clip STT and regional Read Aloud (falls back to typing & browser speech).                         |
| `NEXT_PUBLIC_SUPABASE_URL`      | Optional    | Enables email/Google sign-in and cloud text history (`supabase/schema.sql` & `db/schema.sql`).          |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Optional    | Public Supabase anon key enforced by Row Level Security.                                                |
| `UPSTASH_REDIS_REST_URL`        | Optional    | Distributed per-IP rate limiting + 1h AI result cache (memory fallback if absent).                      |
| `UPSTASH_REDIS_REST_TOKEN`      | Optional    | Upstash Redis REST token.                                                                               |

---

## Reliability, Accessibility & Mobile Compatibility

- **Timeouts & Circuit Breakers:** `AbortController` caps Gemini (`10s`), Sarvam (`8s`), and Supabase (`5s`); 1 jittered retry handles `429`/`5xx`/network drops; 3 consecutive failures open each provider circuit breaker for `60s` with half-open recovery.
- **PWA & Caching Safety:** Static-only Service Worker (`public/sw.js`) with kill switch (`public/sw-kill.json`) never caches `/api/*` calls; versioned caches replace cleanly on deploy.
- **Mobile & Accessibility:** Verified `0px` horizontal overflow across `320px`, `360px`, `412px`, `768px`, and `1440px`; `100dvh`; `viewport-fit=cover`; `>= 48px` touch targets; `visualViewport` soft-keyboard CTA adjustment; Android Back button modal closing; WebGL FPS auto-degradation (`< 30 FPS` for 3s); and `0` critical/serious `axe-core` WCAG AA issues.
- **Measured Lighthouse Mobile Scores:** Performance `98`, Accessibility `100`, Best Practices `100`, SEO `100`, LCP `766ms`.

---

## Results Summary

> **Note:** Tested against a **small self-written 24-scenario test set** (`16` scams across all playbooks & languages + `8` legitimate alerts) in `evals/run.js`. Full breakdown in [docs/EVAL_RESULTS.md](docs/EVAL_RESULTS.md).

- **Unit Tests (`npm test`):** `23 / 23` PASS
- **Evals (`npm run eval`):** `24 / 24` PASS + `3 / 3` edge checks PASS
- **Load Test (`40` concurrent `POST /api/analyze`):** `40 / 40` HTTP `200`, `0` errors
- **Failure Drills:** Confirmed graceful fallback with unset keys and blocked Gemini domain (`8ms` open-circuit response).

---

## Privacy & Honest Limits

- **Text-only architecture:** Audio clips and screenshot images are analyzed transiently in memory and never saved on disk or in Supabase. Server logs exclude message contents and API keys.
- **Simulation only:** `Call Demo` analyzes speech you supply; HangUp **never intercepts or ends real phone calls**—the user taps End Call themselves.
- **No identity / deepfake guarantee:** Text/heuristic checks cannot verify who a caller really is, detect AI voice clones, or replace bank/cybercrime legal advice (`1930` / `cybercrime.gov.in`).
- **Heuristic Links card:** Pattern checks highlight suspicious URLs only and are explicitly marked _"Heuristic check, not a safety guarantee."_

---

## Screenshots

|           Check Tab + 3D Guardian Shield            |                    Red Intervention (`>= 85`)                     |
| :-------------------------------------------------: | :---------------------------------------------------------------: |
| ![Check Tab](docs/screenshots/01-desktop-check.png) | ![Red Intervention](docs/screenshots/02-desktop-intervention.png) |

|                  Victim View + Links Card                   |            Evidence + Flippable Script Tracker            |
| :---------------------------------------------------------: | :-------------------------------------------------------: |
| ![Victim View](docs/screenshots/03-desktop-victim-view.png) | ![Evidence Tab](docs/screenshots/04-desktop-evidence.png) |

|               Live Call Demo Intervention               |                History & Summary Export                 |
| :-----------------------------------------------------: | :-----------------------------------------------------: |
| ![Call Demo](docs/screenshots/07-desktop-call-demo.png) | ![History Tab](docs/screenshots/08-desktop-history.png) |

|                   Mobile Intervention (`360px`)                    |                  Mobile Evidence (`360px`)                  |
| :----------------------------------------------------------------: | :---------------------------------------------------------: |
| ![Mobile Intervention](docs/screenshots/05-mobile-victim-view.png) | ![Mobile Evidence](docs/screenshots/06-mobile-evidence.png) |

---

## Roadmap & License

- **Roadmap:** Automated Chromium verification inside GitHub Actions CI, optional caregiver push alerts, and community-contributed regional dialect phrases reviewed against false-positive controls.
- **License:** Released under the [MIT License](LICENSE). See [SECURITY.md](SECURITY.md) and [CONTRIBUTING.md](CONTRIBUTING.md).
