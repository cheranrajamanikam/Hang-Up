# Changelog

## v1.0.0 — Phase 5 Release (Production Hardening, Android PWA & Verification)

### Added

- Server resilience & fallback layer (`lib/resilience.js`, `lib/providers.js`, `lib/cache.js`, `lib/schema.js`):
  - Per-provider `AbortController` timeouts (Gemini 10s, Sarvam 8s, Supabase 5s).
  - Single jittered retry for transient `429`/`5xx`/network errors only.
  - Per-provider circuit breakers (3 consecutive failures open for 60s, half-open probe recovery).
  - Fallback chain: `gemini-3.5-flash-lite` -> `gemini-3.8-flash` -> optional `GEMINI_API_KEY_2` round-robin -> rules-only `"basic check (AI unavailable)"`.
  - Real AI result cache (1h TTL, SHA-256 keyed by normalized input + language, Upstash Redis REST or bounded memory).
  - Unthrottled 30s-cached `/api/health` readiness endpoint and UI footer mode chip (`Online` / `Basic mode`).
- Android & mobile compatibility:
  - `100dvh`, `viewport-fit=cover`, safe-area insets, `touch-action: manipulation`, `overscroll-behavior: contain` on modals/interventions, and `16px` mobile inputs to avoid zoom-on-focus.
  - Android Back button support (`lib/useBackClose.js`) for closing modals and interventions instead of leaving the app.
  - `visualViewport` soft-keyboard detection on `CheckTab.js` so sticky primary CTAs never cover input fields.
  - Persistent unlocked `HTMLAudioElement`, tab-hide cleanup (`visibilitychange`), `MediaRecorder` MIME fallback + client 16kHz PCM WAV fallback, Screen Wake Lock (`navigator.wakeLock`), HEIC/oversized photo handling, Blob + Web Share + new-tab download fallback (`lib/export.js`).
  - Static-only versioned Service Worker (`public/sw.js`) with kill switch (`public/sw-kill.json`) that never caches `/api/*`.
  - WebGL `webglcontextlost` and 3-second `<30 FPS` runtime monitor on `GuardianShieldCanvas.js`.
- Security & Engineering Hygiene:
  - CSP, `Permissions-Policy`, `X-Content-Type-Options`, `Referrer-Policy`, and `X-Frame-Options` headers in `next.config.mjs`.
  - `vercel.json` (`bom1` Mumbai region), `render.yaml`, `.nvmrc` / `.node-version` (`22`), `eslint.config.mjs`, `.prettierrc`, `vitest.config.mjs`, 23 Vitest unit tests (`tests/*.test.js`), GitHub Actions CI (`.github/workflows/ci.yml`), `db/schema.sql`, `SECURITY.md`, and complete `docs/`.

## v0.4.0 — Phase 4 Upgrade

- 5-language UI & multilingual analysis (`en-IN`, `en-CA`, `ta-IN`, `hi-IN`, `ml-IN`).
- Live Call Demo simulation with SpeechRecognition, 5s Sarvam chunk fallback, ~3 words/s prewritten demo script, live Script Tracker, and state machine (`LISTENING` -> `WARNING` -> `HANG UP NOW`).
- Supabase Auth (email/password + Google OAuth) & RLS-protected `analyses` History, Guest fallback, and client-side Noto Sans Indic PDF/TXT/JSON exports.
- Multimodal screenshot OCR (`/api/analyze-image`), Web Share Target v2 image bridge (`/api/share`), "Add what they said next", heuristic Link Checker (`inspectLinks`), Family Safe Word, and lazy-loaded 3D Guardian Shield.
