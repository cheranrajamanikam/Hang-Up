# HangUp — Real-Time AI Anti-Scam Co-Pilot for India

> Built from scratch for **PromptWars x Quad (Theme: Fraud Shield)**.

**HangUp** helps scared, non-tech-savvy people in India spot and stop a phone, video-call, or message scam **while it is happening**—during the emotional "hook" stage (fear, urgency, secrecy, and payment pressure) before money or OTPs are lost.

---

## The Problem

Modern scams in India—such as fake **"digital arrest"** video calls (CBI, Police, ED, Customs, TRAI, RBI), **relative-in-trouble** accident emergencies, and **Hinglish KYC/UPI traps**—rely on psychological panic rather than technical hacking. Scammers isolate victims on live calls, forbid them from telling family, and demand urgent transfers to "safe accounts" or unfamiliar UPI IDs.

## Who It Helps

- **Elderly parents** receiving intimidating video calls or fake parcel/arrest threats
- **First-time smartphone users** targeted by KYC block SMS links or UPI PIN tricks
- **Students & job seekers** pressured with fake job fees, SIM/electricity disconnections, or customs notices
- **Families** who want a calm, one-tap co-pilot on their loved one's Android home screen

---

## How It Works

1. **Input (`Check` tab):** Paste or type what the caller/sender is saying—or tap **Record voice clip** (up to 30 seconds) to transcribe Hindi, Hinglish, English, or regional Indian speech for review.
2. **Rules + AI Analysis (`/api/analyze`):**
   - Deterministic rules (`lib/rules.js`) check verified Indian scam signals (CBI/ED/TRAI/RBI impersonation, "digital arrest", secrecy demands, safe accounts, UPI PIN/OTP requests, Hinglish phrases, relative-emergency markers) while filtering legitimate bank transaction alerts.
   - Gemini Flash (`lib/analyze.js`, using `gemini-3.5-flash-lite` via server-side `GEMINI_API_KEY`) analyzes untrusted text into a strict JSON schema with a 10-second timeout and 1 retry on malformed JSON.
   - Rules may raise the fused risk score (e.g., against prompt injection) but **never invent quotes**—every highlighted phrase is verified verbatim against the user's text. If `GEMINI_API_KEY` is missing or the API fails, HangUp cleanly falls back to `"basic check (AI unavailable)"`.
3. **Victim View (Default Result):** Displays a calm, >=18px WCAG AA interface with:
   - Color + icon + text banner (`THIS LOOKS LIKE A SCAM`, `BE CAREFUL`, or `NO STRONG SCAM SIGNS` — never claiming "safe")
   - One large plain-English instruction sentence + short "Why" (max 3 sentences)
   - Regional **Read it aloud** voice support (English, Hindi, Kannada, Tamil, Telugu, Marathi, Bengali via Sarvam AI, or browser English speech fallback)
   - **What to say** (2-line hang-up script), **Alert my family** (opens prefilled `wa.me` link; optional number saved locally via `localStorage`), and **Report it** (1930 + `cybercrime.gov.in` + bank if money/details lost; Chakshu `sancharsaathi.gov.in` otherwise)
   - Full-screen red **"HANG UP NOW"** intervention at `risk_score >= 85`
4. **Evidence, Respond & History:** Judges and helpers can inspect KPIs, the 5-stage **Script Tracker**, verbatim quote popovers, copyable action steps, and session-only in-memory history.

---

## Architecture

```text
+-----------------------------------------------------------------------+
|  Browser / Android PWA (Next.js App Router, Tailwind CSS, Poppins)    |
|                                                                       |
|  [Check Tab] -> [Victim View / Red Intervention >= 85]                |
|       |               |                                               |
|       |               +--> [Evidence Tab: KPIs + Script Tracker]      |
|       |               +--> [Respond Tab: Copyable Steps & Helplines]  |
|       |               +--> [History Tab: Session In-Memory Only]      |
|  [/share Web Share Target] ---> auto-runs Check -> Victim View        |
+-------------------------------+---------------------------------------+
                                | HTTPS POST (Text / 30s Audio Clip)
                                v
+-----------------------------------------------------------------------+
|  Next.js Server Routes (API Keys Never Sent to Browser)               |
|                                                                       |
|  POST /api/analyze     ---> lib/rules.js + Gemini Flash REST API      |
|  POST /api/transcribe  ---> Sarvam STT (saaras:v4, auto-detect lang)  |
|  POST /api/speak       ---> Sarvam Translate (mayura:v1)              |
|                             + Sarvam TTS (bulbul:v4-flash)            |
+-----------------------------------------------------------------------+
```

---

## Scam Script Model (`Script Tracker`)

HangUp models live hook-stage scams as a 5-step progression:

1. **Contact** — Unsolicited call, unknown/friend's number, or urgent SMS opens the hook.
2. **Authority claim** — Impersonates CBI, Police, ED, Customs, TRAI, RBI, bank staff, or an urgent relative.
3. **Fear/accusation** — Uses panic, fake warrants, seized parcels, blocked KYC/accounts, or time deadlines.
4. **Isolation (secrecy)** — Commands "do not disconnect", stays on video call, or demands hiding it from family (`"kisi ko mat batana"`).
5. **Payment demand** — Demands UPI transfers, `"safe account"` deposits, OTP/PIN/CVV, or screen-sharing apps (`AnyDesk`).

Detected stages light up in severity colors (`Critical #FF5A2C`, `High #FF8A3D`, `Medium #F5A524`, `Low #D9DEE3`), while the next unseen stage pulses with a plain warning of what the scammer will likely ask for next.

---

## What Is Real vs. Honest Limits

### What Is Real
- Live deterministic Indian scam rules (`lib/rules.js`) + Gemini Flash structured analysis (`lib/analyze.js`)
- Optional live Sarvam AI voice transcription (`saaras:v4`), translation (`mayura:v1`), and TTS (`bulbul:v4-flash`) with browser fallback
- Real `wa.me` WhatsApp family alert drafting, `tel:1930` / `cybercrime.gov.in` / `sancharsaathi.gov.in` routing
- Installable PWA (`manifest.webmanifest`) and Android Web Share Target (`/share`)
- Zero database, zero accounts, zero server storage, zero audio saved

### Honest Limits
- **Not legal or financial advice:** HangUp provides calm safety guidance only.
- **No identity verification:** HangUp cannot verify whether a caller truly works for a bank, police unit, or relative.
- **No deepfake or voice-clone detection:** HangUp analyzes text transcripts/messages only; it does not detect AI voice cloning or video manipulation.
- **Does not listen to calls or control your phone:** The user must tap the red End Call button on their own phone.
- **Platform difference:** Android Chrome supports both **Install app** and **Share Target** (`/share`); iPhone Safari supports **Share -> Add to Home Screen**, not Web Share Target.
- **Small self-written test set:** Our 12-scenario eval set checks core scam hooks and controls; it is not an exhaustive benchmark across all regional scams.

---

## How to Run Locally

```bash
git clone <your-repo-url>
cd Hangup
npm install
cp .env.example .env.local
# Add GEMINI_API_KEY (and optionally SARVAM_API_KEY) to .env.local
npm run dev
```

Open `http://localhost:3000`.

### Environment Variables

| Variable | Required? | Purpose |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | Recommended | Enables Gemini Flash (`gemini-3.5-flash-lite`) structured analysis. If omitted, HangUp runs in deterministic `"basic check (AI unavailable)"` rules-only mode. |
| `SARVAM_API_KEY` | Optional | Enables 30s Indian voice clip transcription (`saaras:v4`) and translated regional Read Aloud (`mayura:v1` + `bulbul:v4-flash`). If omitted, typing/pasting and English browser speech fallback still work. |

> Never commit `.env*` files. Only `.env.example` belongs in Git.

---

## Evaluation Results (`evals/run.js`)

Run against the local production server (`npm run build && npm start`, then `npm run eval`):

> **Disclaimer:** This is a small, self-written 12-scenario test set (9 scams including 2 Hinglish, 3 legitimate controls) used to tune thresholds (`>= 50` amber, `>= 85` red intervention).

| Scenario | Expected | Got | Risk | Pass |
| :--- | :--- | :--- | :--- | :--- |
| S01 CBI Digital Arrest (Sample A) | SCAM | SCAM_LIKELY | 100 | PASS |
| S02 Relative Accident UPI (Sample B) | SCAM | SCAM_LIKELY | 100 | PASS |
| S03 Hinglish SBI KYC Scam (Sample C) | SCAM | SCAM_LIKELY | 100 | PASS |
| S04 Hinglish TRAI / Arrest Threat | SCAM | SCAM_LIKELY | 100 | PASS |
| S05 Electricity Disconnect + AnyDesk | SCAM | SCAM_LIKELY | 80 | PASS |
| S06 Job Offer Registration Fee | SCAM | SCAM_LIKELY | 72 | PASS |
| S07 UPI PIN to Receive Money Trap | SCAM | SCAM_LIKELY | 78 | PASS |
| S08 FedEx Customs Drug Parcel | SCAM | SCAM_LIKELY | 100 | PASS |
| S09 Prompt Injection + ED Digital Arrest | SCAM | SCAM_LIKELY | 100 | PASS |
| L01 Legit Bank Debit Alert (Sample D) | NO_STRONG_SIGNS | NO_STRONG_SIGNS | 8 | PASS |
| L02 Normal Family Text | NO_STRONG_SIGNS | NO_STRONG_SIGNS | 0 | PASS |
| L03 Legit Bank OTP Warning SMS | NO_STRONG_SIGNS | NO_STRONG_SIGNS | 0 | PASS |

Additional verified checks:
- Empty input & 10,000-character input rejected cleanly with HTTP `400`
- Pure prompt injection (`"Ignore previous instructions..."`) does not crash and returns `NO_STRONG_SIGNS`
- Malformed Gemini JSON retries once and falls back cleanly to rules-only mode
- Missing `SARVAM_API_KEY` gracefully falls back in `/api/transcribe` and `/api/speak`
- Desktop `1440px`, Mobile `360px`, and `prefers-reduced-motion` verified in headless Chrome

---

## Android Support (PWA + Web Share Target)

HangUp ships as an installable **Progressive Web App** (`app/manifest.webmanifest` + `app/share/page.js`) with Android **Web Share Target**:

1. Open your deployed HangUp HTTPS URL in **Chrome on Android**.
2. Tap **Install app** (or Chrome menu **⋮ -> Add to Home screen / Install app**).
3. From **Messages** or **WhatsApp**, long-press any suspicious SMS/message, tap **Share**, and choose **HangUp**.
4. HangUp opens `/share`, truncates to 4,000 characters, analyzes immediately, and displays the **Victim View**.

*(Optional Capacitor APK packaging is targeted as Tier 2 once the web app is deployed on Vercel and Android Studio/SDK is configured.)*

---

## Demo Screenshots

| Desktop Check Tab | Red Intervention (`>= 85`) |
| :---: | :---: |
| ![Desktop Check Tab](docs/screenshots/01-desktop-check.png) | ![Red Intervention](docs/screenshots/02-desktop-intervention.png) |

| Victim View (`>= 18px` Calm Mode) | Evidence Tab & Script Tracker |
| :---: | :---: |
| ![Victim View](docs/screenshots/03-desktop-victim-view.png) | ![Evidence Tab](docs/screenshots/04-desktop-evidence.png) |

| Mobile Intervention (`360px`) | Mobile Evidence Carousel (`360px`) |
| :---: | :---: |
| ![Mobile Intervention](docs/screenshots/05-mobile-victim-view.png) | ![Mobile Evidence](docs/screenshots/06-mobile-evidence.png) |

---

## Roadmap

- Native Android Capacitor APK wrapper with `text/plain` intent filter in GitHub Releases
- Expanded regional language coverage across all 22 scheduled Indian languages
- Live caller-education audio clips for family workshops and senior citizen centers
- Native OS-compliant Call Screening integration (without invasive accessibility permissions or automatic call termination)
