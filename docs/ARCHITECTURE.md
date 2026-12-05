# HangUp Architecture

## High-Level System Flow

```mermaid
flowchart TD
    User["User (Mobile PWA / Desktop Browser)"] -->|"Text, Mic/Voice, Camera/Screenshot, Share Sheet"| Client["Next.js App Router Client (Check, Call Demo, Victim, Evidence, Respond, History)"]
    Client -->|"resilient fetch + offline guard (lib/clientFetch.js)"| API["Next.js API Routes (maxDuration: 30s)"]

    API --> RL["Per-IP Rate Limiter (lib/rateLimit.js: Upstash or Memory)"]
    RL --> Rules["Deterministic Scam Rules & Link Checker (lib/rules.js)"]
    Rules --> Cache{"1h AI Cache (lib/cache.js)"}
    Cache -->|"Hit (AI + rules only)"| Fuse["Safe Score & Verbatim Quote Fusion (lib/analyze.js)"]
    Cache -->|"Miss"| CB{"Gemini Circuit Breaker (lib/resilience.js)"}

    CB -->|"Closed / Half-Open"| G1["1. gemini-3.5-flash-lite (10s timeout + 1 jittered retry)"]
    G1 -->|"Error"| G2["2. gemini-3.8-flash fallback"]
    G2 -->|"Error + GEMINI_API_KEY_2"| G3["3. Secondary API Key round-robin"]
    G3 -->|"Exhausted"| Fallback["Rules-Only Result ('basic check (AI unavailable)')"]
    CB -->|"Open (60s)"| Fallback

    G1 -->|"Valid JSON"| Fuse
    G2 -->|"Valid JSON"| Fuse
    G3 -->|"Valid JSON"| Fuse
    Fuse -->|"Cache AI+rules result"| Cache

    API -->|"Voice STT / TTS (8s timeout)"| Sarvam["Sarvam AI (saaras:v4, mayura:v1, bulbul:v4-flash/v3)"]
    Sarvam -->|"Circuit Open / Unavailable"| BrowserSpeech["Browser speechSynthesis / Typed Fallback"]

    Client <-->|"5s Timeout + Circuit Breaker (Text Only, RLS)"| Supabase["Supabase Auth + Postgres public.analyses"]
    Supabase -->|"Unavailable"| Guest["Device Guest History (localStorage / Memory)"]
```

## Directory Structure

| Path                | Responsibility                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| :------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `app/`              | Next.js App Router pages (`/`, `/login`, `/share`, `error.js`, `global-error.js`, `not-found.js`), global CSS, PWA manifest, and API routes (`analyze`, `analyze-image`, `speak`, `transcribe`, `share`, `health`).                                                                                                                                                                                                                                                             |
| `components/`       | Modular UI screens and resilient widgets (`CheckTab`, `VictimView`, `EvidenceTab`, `RespondTab`, `CallDemoTab`, `HistoryTab`, `GuardianShield3D`, `AuthModal`, `SettingsModal`, `SectionErrorBoundary`).                                                                                                                                                                                                                                                                        |
| `lib/`              | Core domain logic cleanly split into single-purpose modules: `config.js` (flags/constants), `rules.js` (scam playbooks + link heuristics), `schema.js` (JSON schemas + verbatim quote guard), `resilience.js` (circuit breaker + retries + timeouts), `providers.js` (Gemini & Sarvam clients), `cache.js` (SHA-256 1h cache), `analyze.js` (pipeline + fusion), `rateLimit.js`, `supabase.js`, `i18n.js`, `audio.js`, `image.js`, `export.js`, `clientFetch.js`, `storage.js`. |
| `tests/`            | Vitest unit test suite covering rules, link checker, schema validation, quote verification, score fusion, circuit breaker, retries, rate limiter, cache, and 5-language i18n parity.                                                                                                                                                                                                                                                                                            |
| `evals/`            | End-to-end 24-scenario evaluation script (`evals/run.js`) testing live `/api/analyze` across English, Hinglish, Tamil, Hindi, Malayalam, Tanglish/Manglish, plus prompt injection & API edge cases.                                                                                                                                                                                                                                                                             |
| `public/`           | Bundled static Noto Sans TTFs (`NotoSans*` for client PDF glyph shaping), PWA icons, and static-only service worker (`sw.js` + `sw-kill.json`).                                                                                                                                                                                                                                                                                                                                 |
| `db/` & `supabase/` | Canonical Postgres schema + RLS policies (`schema.sql`).                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `docs/`             | Architecture notes, engineering trade-offs, demo walkthrough script, evaluation outputs, and testing reports.                                                                                                                                                                                                                                                                                                                                                                   |

## Data & Privacy Boundaries

1. **Audio & Screenshots Never Stored:** Both `/api/transcribe` and `/api/analyze-image` process payloads transiently in memory and immediately discard bytes after returning text/analysis.
2. **Cache Isolation:** Only validated `"AI + rules"` JSON responses are stored under a SHA-256 hash (`text + language`) with a 1-hour TTL; raw messages without keys or user IDs are never indexed for analytics.
3. **Database RLS:** Authenticated Supabase records contain text transcripts/summaries only, isolated strictly by `auth.uid() = user_id`.
