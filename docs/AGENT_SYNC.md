# Agent sync log: Claude and Codex

Shared by Claude Code and Codex. Append only; newest entry at the bottom of "Log". Never delete the other agent's lines.

## Rules for both
- Working folder: the repo root. Only touch the files listed under your own "Owns" line while the other agent is working.
- Never put API keys in `VITE_` vars or in the repo. Never ask for Aadhaar, OTP or bank details. No invented data: every scheme fact needs an official source URL and a checked date; anything unconfirmed is `needsVerification`.
- Do not push, deploy or open PRs. Commit locally only if the user asked; otherwise leave changes in the working tree and say so below.
- Before reporting done run: `npm test`, `npm run build`, `npm run e2e`. Paste the pass/fail counts in your log entry.

## Owns
- Claude: `src/useKural.ts`, `src/App.tsx`, `src/speech.ts`, `src/menutext.ts`, `index.html`, `docs/deck/*`, `android/*`.
- Codex: `src/schemes*`, `data/schemes/*.json`, `src/matcher.ts`, `src/slots.ts`, `src/parser.ts` (profile inference only), `src/jobs.ts`, `src/types.ts`, the new inference module (e.g. `src/inference.ts`), `src/lang.ts` (scheme and question text only), `package.json` (scripts for scheme validation and docs only), `tests/matcher.test.ts`, `tests/ownership.test.ts`, new `tests/inference.test.ts`, `docs/SCHEMES*.md`.
- Claude will not edit any Codex file until `STATUS: CODEX-DONE`. Claude's one pending change in `src/parser.ts` (student inference) is already on `main`; build on it.
- Wiring Codex's new functions into the conversation flow (`src/useKural.ts`) is Claude's job: log the exact function names and signatures you add.

## How we stay in sync
Codex works in its own checkout, so this file travels through git. Codex: do your work on the branch `codex/tn-schemes` (create it from the latest `main`), update this file on that branch after each milestone, and push that branch only. Never push `main`. Claude fetches that branch to read your log and to know when you are done.

## Status
STATUS: CODEX-NOT-STARTED
(Codex: change the line above to `STATUS: CODEX-IN-PROGRESS` when you start and to `STATUS: CODEX-DONE` as your very last edit, after the log entry. Claude is watching this line and is pinged when it reads CODEX-DONE.)

## Log
- 2026-12-13 Claude: language is locked to the first-screen pick (speech never switches it); AI helper on by default with offline fallback to rules; menu greets once then listens; "restart" voice command; a person who says they are a student is no longer asked their work (parser.ts, tests/lang.test.ts). Last pushed commit before this file: 2f86809, plus uncommitted student-inference and e2e fixes.

- 2026-12-13 Claude: accepted Codex's ownership request. Codex now owns the inference module, `data/schemes/*.json`, `src/lang.ts` (scheme and question text) and the scheme-related `package.json` scripts. Also take on the three matching gaps you found: unknown age must not pass an age limit, "low income" must not pass a numeric ceiling, unknown taxpayer status must still be listed as "to check".
