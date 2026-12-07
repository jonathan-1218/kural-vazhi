# Ironclad audit report

Branch `ironclad-audit`. Scope: static PWA plus three optional serverless routes (`api/turn`, `api/stt`, `api/tts`). No database, no accounts, no SMS, no payments, so the DB, auth, JWT, discount, account-takeover and load phases are N/A.

## Critical
None found.

## High
| Item | Status | Proof |
|---|---|---|
| API routes callable from any site (key spend) | FIXED: Origin host must match the request host, else 403 | `tests/security.test.ts` |
| Malformed bodies to `api/turn` / `api/tts` (crash on null body) | FIXED: schema checks, size caps, 400 | `tests/security.test.ts` |
| Model output could carry unknown schemes or Aadhaar-like numbers | FIXED: `validateTurn` drops them | `tests/security.test.ts` |
| No rate limit or spend cap on keyed routes | NEEDS-USER: Vercel Firewall rate rule on `/api/*` and a provider spend cap | — |

## Medium
| Item | Status | Proof |
|---|---|---|
| No CSP / clickjacking / nosniff / referrer / HSTS headers | FIXED: `vercel.json` (inline-script sha256, `frame-ancestors 'none'`) | `tests/security.test.ts` |
| Service worker cached cross-origin and `/api/` responses | FIXED: skipped | `tests/pwa.mjs` |
| Source maps, `.env`, `.git` in the build | PASS: absent | `tests/artifact.mjs` |
| No CI | FIXED: `.github/workflows/ci.yml` (types, coverage gate, full check) | — |
| 3 dev-only `npm audit` findings (esbuild via vite 5, tar) | NEEDS-USER: fixed only by a vite major upgrade; not shipped to users | — |

## Low
| Item | Status |
|---|---|
| Secrets in repo/history | PASS: none; keys only from server env, `.env.example` committed |
| Logs | PASS: routes log error names only, never transcripts, audio or keys |
| SEO/OG/JSON-LD, robots, sitemap | FIXED (web-quality pass), `tests/meta.test.ts` |
| Accessibility, tap targets, responsive 320–1440 | FIXED/PASS (web-quality pass), `tests/a11y.mjs` |
| APK "mic blocked" text mentions the browser lock icon | NEEDS-USER: wording choice |

## Coverage
Business logic (parser, matcher, needs, slots, plan, schemes, translit, feedback, dialog): lines 99.4%, branches 95.3%; gate 95/90 in `npm run coverage`.

## Not tested
Live Sarvam STT (no key), real Android phone speech, OWASP ZAP and load tests against a staging URL (none exists).
