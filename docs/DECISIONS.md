# Engineering Decisions & Trade-offs

## 1. Why HangUp Never Intercepts or Ends Phone Calls Automatically

Android OS and iOS strictly forbid third-party web apps (PWAs) and standard background apps from listening to carrier telephony streams or disconnecting an active cellular call (`MODIFY_PHONE_STATE` is restricted to system dialer apps). Attempting to promise "automatic call blocking" would mislead vulnerable users and fail store/OS security models. HangUp keeps the human in full control: on `risk_score >= 85` (and `>= 2` playbook stages in Call Demo), it shows an unmistakable full-screen **"HANG UP NOW"** alert with an excuse script so the user taps the red **End Call** button themselves.

## 2. Hybrid Fusion Instead of AI-Only or Regex-Only

- **Rules-only** (`lib/rules.js`) misses nuanced social engineering, Hinglish/Tanglish paraphrasing, and disguised screenshots.
- **AI-only** risks latency spikes, free-tier `429` limits, hallucinated quotes, or prompt-injection overrides inside scammer messages.
- **HangUp Fusion (`lib/analyze.js`):** Deterministic rules supply instant pattern signals; Gemini performs structured contextual reasoning inside `<UNTRUSTED_MESSAGE>` boundaries; `fuseResult()` discards any AI quote not literally present in the original input (`alignExactQuote`), prevents rules from overriding clearly genuine bank debit/card-number alerts unless hard scam triggers appear, and gracefully degrades to rules-only `"basic check (AI unavailable)"` if AI is offline.

## 3. Why Text-First Privacy Over Audio/Screenshot Storage

Scam screenshots and recordings frequently expose victim phone numbers, partial bank balances, UPI handles, or family photos. Forwarding media transiently in RAM for OCR/transcription and persisting only structured text summaries ensures Supabase and local device backups remain lightweight, compliant, and easy for users to inspect or delete cleanly.

## 4. Client-Side Rasterized Noto Sans PDFs Over Pure `jsPDF` Built-In Fonts

Standard `jsPDF` built-in Helvetica/Times fonts drop or scramble Tamil, Devanagari (Hindi), and Malayalam Unicode ligatures. Bundling static Noto Sans `.ttf` fonts under `public/fonts/`, shaping lines via browser `FontFace` + HarfBuzz Canvas, and embedding crisp A4 JPEG pages into lazy-loaded `jsPDF` produces reliable multilingual PDFs with zero server font binary overhead.

## 5. Standard Next.js Server (`next start -H 0.0.0.0`) + Dual Deployment Support

Rather than requiring custom native binaries or Docker tweaks, HangUp runs smoothly on both **Render** (`render.yaml`, `NODE_VERSION=22`, `/api/health`) and **Vercel** (`vercel.json` `bom1` Mumbai region, route `maxDuration`). Moving Tailwind CSS packages into `dependencies` prevents `NODE_ENV=production` container builds from failing.
