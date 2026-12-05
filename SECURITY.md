# Security Policy

## How API Keys & Credentials Are Handled

- **Server-only secrets:** `GEMINI_API_KEY`, `GEMINI_API_KEY_2`, `SARVAM_API_KEY`, and `UPSTASH_REDIS_REST_TOKEN` are read exclusively inside Next.js App Router server routes (`app/api/*`) and server modules (`lib/providers.js`, `lib/cache.js`, `lib/rateLimit.js`). None are prefixed with `NEXT_PUBLIC_` or sent to the browser.
- **Public Supabase client keys:** Only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are exposed to the browser, strictly bounded by PostgreSQL Row Level Security (`supabase/schema.sql` and `db/schema.sql`) enforcing `auth.uid() = user_id` on `SELECT`, `INSERT`, `UPDATE`, and `DELETE`.
- **Zero PII / secret logging:** API routes and provider wrappers log only HTTP status codes, failure classifications, and request durations (`[hangup][gemini] code=... ms=...`). User messages, audio clips, screenshots, and credentials are never logged.
- **Zero audio or image storage:** Voice recordings and screenshot images are analyzed transiently in memory and never stored on disk, in object storage, or in Postgres.
- **Prompt injection defense:** User input is wrapped inside `<UNTRUSTED_MESSAGE>` delimiters in the prompt, system instructions explicitly forbid following embedded instructions, and every AI tactic quote is verified verbatim against the original input string via `alignExactQuote` (`lib/schema.js`) while deterministic rules (`lib/rules.js`) independently anchor high-risk fraud signals.
- **HTTP security headers:** `next.config.mjs` sets `Permissions-Policy: microphone=(self), camera=(self)`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: SAMEORIGIN`, and a scoped `Content-Security-Policy`.

## Supported Versions

| Version         | Supported |
| :-------------- | :-------- |
| `v1.0` (`main`) | Yes       |

## Reporting a Vulnerability

Please **do not** open a public GitHub issue for security vulnerabilities or suspected credential exposure. Report issues privately to the repository maintainer via GitHub Security Advisories (`Security -> Advisories -> New draft security advisory`) or contact email listed in the repository owner's profile.
