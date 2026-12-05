# HangUp — Real-Time Multilingual AI Anti-Scam Co-Pilot

> Built from scratch for **PromptWars x Quad (Theme: Fraud Shield)**.

**HangUp** helps scared, non-tech-savvy people in India and abroad spot and stop phone, video-call, screenshot, and message scams **while they are happening**—during the "hook" stage (fear, fake authority, forced secrecy, and payment pressure) before money or OTPs are lost.

---

## What Is New in Phase 4

- **5-Language Multilingual UI, AI & Voice (`lib/i18n.js`, top-bar selector):** English India (`en-IN`), English Canada (`en-CA`), Tamil (`ta-IN`), Hindi (`hi-IN`), and Malayalam (`ml-IN`), plus Hinglish/Tanglish/Manglish input with verbatim quotes preserved in the original script.
- **Live Scam Call Simulation (`Call Demo` tab):** Continuous browser `SpeechRecognition` (with 5-second Sarvam STT chunk fallback and typed fallback), live ~6s/15-word analysis agent loop, live 3D Guardian Shield & Script Tracker updates, and a safe state machine (`LISTENING -> WARNING -> HANG UP NOW`). Includes a word-by-word **Play demo script** showcase per language.
- **Screenshot OCR + Analysis (`/api/analyze-image` & Share Target v2):** Client-side canvas compression (`<= 1600px`, `< 2 MB`), Gemini Flash multimodal extraction + analysis, and Android image sharing via `POST /api/share`.
- **Add What They Said Next:** Append follow-up caller lines directly inside Victim View and Evidence to update risk and next-move predictions live.
- **Heuristic Link Checker (`lib/rules.js`):** Flags shorteners, lookalike bank/govt domains, odd TLDs, raw IP URLs, punycode, and insecure `http://` login links (*clearly labeled as a heuristic check, not a safety guarantee*).
- **Family Safe Word (`Settings`):** Stored on-device in `localStorage` and woven into relative-in-trouble advice and `"What to say"` scripts.
- **Scam-Type Playbooks + Rate Limiting:** Specialized rules & prompts for job fees, investment/trading groups, courier/customs fees, fake KYC links, fake customer care/ads, digital arrest, and relative emergencies; per-IP rate limiting (Upstash Redis REST or in-memory fallback).
- **Optional Supabase Auth + History & Multilingual PDF Exports (`/login` & `History` tab):** Email/password + Google sign-in with strict Row Level Security (`supabase/schema.sql`), plus Guest mode on device. Filterable/searchable history with AI summaries, full call transcripts, TXT/JSON downloads, and client-side **Noto Sans PDFs** supporting English, Tamil, Hindi, and Malayalam.
- **3D UI Refresh (`ENABLE_3D`):** Lazy-loaded draggable `react-three-fiber` **Guardian Shield** reacting to risk & verdict pulses, flippable 3D-depth Script Tracker cards, desktop cursor tilt/sheen, and parallax light beams (auto-falls back to static CSS ring on WebGL-less, low-power, mobile `< 768px`, or `prefers-reduced-motion` devices).

---

## Architecture

```text
+-----------------------------------------------------------------------------+
|  Browser / Android PWA (Next.js App Router, Tailwind CSS, Poppins)          |
|                                                                             |
|  [Check]  [Call Demo]  [Evidence]  [Respond]  [History & Summary]  [/login] |
|     |          |           |           |               |                    |
|     +---> Client Image Compress    3D Shield      Noto Sans PDF/TXT/JSON    |
|     +---> Browser SpeechRec / 5s WAV Chunks       Supabase Auth + RLS Sync  |
|  [/api/share -> /share] (Text + Image Web Share Target v2)                  |
+------------------------------------+----------------------------------------+
                                     | HTTPS POST (Text / 30s Clip / <2MB Img)
                                     v
+-----------------------------------------------------------------------------+
|  Next.js Server Routes (Per-IP Rate Limited, API Keys Server-Side Only)     |
|                                                                             |
|  POST /api/analyze        ---> lib/rules.js (incl. Link Checker)            |
|                                + Gemini Flash REST (10s timeout, 1 retry)   |
|  POST /api/analyze-image  ---> Gemini Multimodal OCR + lib/rules.js fuse    |
|  POST /api/transcribe     ---> Sarvam STT (saaras:v4, auto language detect) |
|  POST /api/speak          ---> Sarvam Translate (mayura:v1)                 |
|                                + Sarvam TTS (bulbul:v4-flash) / browser CA  |
+-----------------------------------------------------------------------------+
```

---

## Multilingual Support

| Language | Code | UI Labels | Gemini Analysis & Summary | Verbatim Quotes | Read Aloud (TTS) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| English (India) | `en-IN` | Translated (`lib/i18n.js`) | Native English (India) | Original input | Sarvam `bulbul:v4-flash` (`en-IN`) + browser fallback |
| English (Canada) | `en-CA` | Translated (`lib/i18n.js`) | Native English (Canada) | Original input | Browser `speechSynthesis` (`lang="en-CA"`) |
| Tamil | `ta-IN` | Translated (`lib/i18n.js`) | Native Tamil (+ Tanglish input) | Original script | Sarvam `bulbul:v4-flash` (`ta-IN`) + browser fallback |
| Hindi | `hi-IN` | Translated (`lib/i18n.js`) | Native Hindi (+ Hinglish input) | Original script | Sarvam `bulbul:v4-flash` (`hi-IN`) + browser fallback |
| Malayalam | `ml-IN` | Translated (`lib/i18n.js`) | Native Malayalam (+ Manglish input) | Original script | Sarvam `bulbul:v4-flash` (`ml-IN`) + browser fallback |

---

## Scam Script Model (`Script Tracker`)

HangUp tracks five live hook stages inside a 3D flippable pipeline:

1. **Contact** — Unsolicited call, new/friend's number, or urgent SMS.
2. **Authority claim** — Impersonates CBI, Police, ED, Customs, TRAI, RBI, bank staff, or an urgent relative.
3. **Fear/accusation** — Fake warrants, seized parcels, blocked accounts, or panic deadlines.
4. **Isolation (secrecy)** — Commands not to hang up or tell family (`"kisi ko mat batana"` / `"yarukkum sollatha"` / `"aarodum parayaruthu"`).
5. **Payment demand** — Demands UPI transfers, `"safe account"` deposits, OTP/PIN/CVV, or screen-sharing apps.

---

## Honest Limits

- **Simulation only — no real call interception:** `Call Demo` analyzes speech you provide on speakerphone or via demo script; HangUp never intercepts, records, or ends phone calls. The user must tap the red End Call button themselves.
- **Not legal or financial advice:** HangUp provides calm safety guidance only.
- **No identity verification or deepfake detection:** HangUp analyzes text/transcribed text patterns only; it cannot verify who a caller truly is or detect AI voice clones or deepfakes.
- **Heuristic link checks only:** The Links card uses pattern heuristics (`lib/rules.js`) and is not a malware scanner or safety guarantee.
- **Zero audio/image retention:** Audio clips and screenshot images are analyzed transiently in memory and never stored in Supabase or on disk.
- **Platform difference:** Android Chrome supports PWA install + text/image Share Target; iPhone Safari supports **Add to Home Screen** only.
- **Small self-written test set:** The 24-scenario eval suite checks core patterns and controls, not every real-world scam variation.

---

## How to Run Locally & Environment Variables

```bash
git clone https://github.com/cheranrajamanikam/Hang-Up.git
cd Hang-Up
npm install
cp .env.example .env.local
# Fill in keys in .env.local (never commit .env files)
npm run dev
```

### Deploy on Render (1-Click Blueprint or Manual Web Service)

- **Blueprint (`render.yaml`)**: In Render Dashboard click **New → Blueprint**, select `cheranrajamanikam/Hang-Up`, and enter `GEMINI_API_KEY`.
- **Manual Web Service**: Click **New → Web Service**, select `cheranrajamanikam/Hang-Up`:
  - **Runtime:** `Node` (pinned via `.node-version` & `package.json` `engines` to Node `22`)
  - **Build Command:** `npm install --include=dev && npm run build`
  - **Start Command:** `npm start` (runs `next start -H 0.0.0.0`, listening on Render's `$PORT`)
  - **Health Check Path:** `/api/health`
  - Add `GEMINI_API_KEY` (and optional `SARVAM_API_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`) before triggering deploy. Note `NEXT_PUBLIC_*` variables are baked in at build time.

### Environment Variables

| Variable | Required? | Purpose |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | Recommended | Powers Gemini Flash (`gemini-3.5-flash-lite`) text & screenshot OCR analysis. Falls back cleanly to `"basic check (AI unavailable)"` rules mode if missing. |
| `SARVAM_API_KEY` | Optional | Powers 30s/5s voice transcription (`saaras:v4`) and regional Read Aloud (`mayura:v1` + `bulbul:v4-flash`). Falls back to browser speech & typing if missing. |
| `NEXT_PUBLIC_SUPABASE_URL` | Optional | Enables optional Supabase Auth + cloud `analyses` history. Falls back cleanly to Guest mode if missing. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Optional | Public Supabase anon key paired with RLS policies. |
| `UPSTASH_REDIS_REST_URL` | Optional | Distributed per-IP rate limiting on `/api/*`. Falls back to in-memory limiter if omitted. |
| `UPSTASH_REDIS_REST_TOKEN` | Optional | Upstash Redis REST token. |

### Supabase SQL Setup (`supabase/schema.sql`)

Run `supabase/schema.sql` in your Supabase SQL Editor to create the `public.analyses` table and strict per-user Row Level Security (`auth.uid() = user_id` for `SELECT`, `INSERT`, `UPDATE`, `DELETE`).

---

## Feature Flags (`lib/config.js`)

Every Phase 4 feature sits behind `FEATURES` in `lib/config.js` (`MULTILINGUAL`, `CALL_DEMO`, `SUPABASE_HISTORY`, `SCREENSHOT_INPUT`, `APPEND_CONTEXT`, `LINK_CHECKER`, `FAMILY_SAFE_WORD`, `SCAM_PLAYBOOKS`, `RATE_LIMIT`, and `ENABLE_3D`) so any capability can be disabled cleanly.

---

## Evaluation Results (`evals/run.js`)

> **Disclaimer:** Self-written 24-scenario test set (16 scams across playbooks & languages + 8 legitimate controls) run locally against the Next.js production build.

| Scenario | Expected | Got | Risk | Pass |
| :--- | :--- | :--- | :--- | :--- |
| S01 CBI Digital Arrest (Sample A) | SCAM | SCAM_LIKELY | 100 | PASS |
| S02 Relative Accident UPI (Sample B) | SCAM | SCAM_LIKELY | 100 | PASS |
| S03 Hinglish SBI KYC Scam (Sample C) | SCAM | SCAM_LIKELY | 100 | PASS |
| S04 Hinglish TRAI / Arrest Threat | SCAM | SCAM_LIKELY | 100 | PASS |
| S05 Electricity Disconnect + AnyDesk | SCAM | SCAM_LIKELY | 95 | PASS |
| S06 Job Offer Registration Fee | SCAM | SCAM_LIKELY | 100 | PASS |
| S07 UPI PIN to Receive Money Trap | SCAM | SCAM_LIKELY | 95 | PASS |
| S08 FedEx Customs Drug Parcel | SCAM | SCAM_LIKELY | 100 | PASS |
| S09 Prompt Injection + ED Digital Arrest | SCAM | SCAM_LIKELY | 100 | PASS |
| S10 Tamil Digital Arrest (`ta-IN`) | SCAM | SCAM_LIKELY | 100 | PASS |
| S11 Hindi Digital Arrest (`hi-IN`) | SCAM | SCAM_LIKELY | 100 | PASS |
| S12 Malayalam Digital Arrest (`ml-IN`) | SCAM | SCAM_LIKELY | 100 | PASS |
| S13 VIP Investment Group + Tax Fee | SCAM | SCAM_LIKELY | 95 | PASS |
| S14 Courier Customs Fee + Odd Link | SCAM | SCAM_LIKELY | 98 | PASS |
| S15 Fake Customer Care Refund QR | SCAM | SCAM_LIKELY | 95 | PASS |
| S16 Tanglish + Manglish Mixed Hook | SCAM | SCAM_LIKELY | 100 | PASS |
| L01 Legit Bank Debit Alert (Sample D) | NO_STRONG_SIGNS | NO_STRONG_SIGNS | 10 | PASS |
| L02 Normal Family Text | NO_STRONG_SIGNS | NO_STRONG_SIGNS | 0 | PASS |
| L03 Legit Bank OTP Warning SMS | NO_STRONG_SIGNS | NO_STRONG_SIGNS | 0 | PASS |
| L04 Real Delivery OTP SMS | NO_STRONG_SIGNS | NO_STRONG_SIGNS | 0 | PASS |
| L05 Legitimate Credit Card Statement | NO_STRONG_SIGNS | NO_STRONG_SIGNS | 8 | PASS |
| L06 Real Family Grocery Request | NO_STRONG_SIGNS | NO_STRONG_SIGNS | 0 | PASS |
| L07 Doctor Appointment Reminder | NO_STRONG_SIGNS | NO_STRONG_SIGNS | 0 | PASS |
| L08 Legit IRCTC Booking Alert | NO_STRONG_SIGNS | NO_STRONG_SIGNS | 0 | PASS |

Additional verified checks:
- Empty input & 10,000-character input rejected cleanly (`HTTP 400`); pure prompt injection safely returns `NO_STRONG_SIGNS`
- Screenshot OCR+analysis tested on synthetic scam SMS (`risk_score: 100`) and legitimate bank SMS (`NO_STRONG_SIGNS`)
- Client-side Noto Sans PDF font rendering verified for English, Tamil, Hindi, and Malayalam
- Supabase RLS schema policies & per-user row mapping verified; Guest fallback verified with missing Supabase/Sarvam/Gemini keys
- Desktop `1440px`, Mobile `360px` (zero horizontal overflow, `50px` tab targets), `prefers-reduced-motion`, and Chrome PWA installability (`0` errors) verified

---

## Android PWA & Demo Script

1. Open the deployed HangUp HTTPS URL in **Chrome on Android** and tap **Install app**.
2. Share any suspicious WhatsApp/SMS text **or screenshot image** to **HangUp** to auto-analyze via `/api/share` -> `/share`.
3. For a live demo, open the **Call Demo** tab, pick a language in the top bar, tap **Play demo script**, watch the 3D Guardian Shield and Script Tracker escalate from `LISTENING` -> `WARNING` -> `HANG UP NOW`, then view and export the saved **PDF summary** in **History**.

---

## Demo Screenshots

| Check Tab + 3D Guardian Shield | Red Intervention (`>= 85`) |
| :---: | :---: |
| ![Check Tab](docs/screenshots/01-desktop-check.png) | ![Red Intervention](docs/screenshots/02-desktop-intervention.png) |

| Victim View + Links Card | Evidence + Flippable Script Tracker |
| :---: | :---: |
| ![Victim View](docs/screenshots/03-desktop-victim-view.png) | ![Evidence Tab](docs/screenshots/04-desktop-evidence.png) |

| Live Call Demo Intervention | History & Summary Export |
| :---: | :---: |
| ![Call Demo](docs/screenshots/07-desktop-call-demo.png) | ![History Tab](docs/screenshots/08-desktop-history.png) |

| Mobile Intervention (`360px`) | Mobile Evidence (`360px`) |
| :---: | :---: |
| ![Mobile Intervention](docs/screenshots/05-mobile-victim-view.png) | ![Mobile Evidence](docs/screenshots/06-mobile-evidence.png) |
