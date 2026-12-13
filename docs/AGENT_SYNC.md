# Agent sync log: Claude and Codex

Shared by Claude Code and Codex. Append only; newest entry at the bottom of "Log". Never delete the other agent's lines.

## Rules for both
- Working folder: the repo root. Only touch the files listed under your own "Owns" line while the other agent is working.
- Never put API keys in `VITE_` vars or in the repo. Never ask for Aadhaar, OTP or bank details. No invented data: every scheme fact needs an official source URL and a checked date; anything unconfirmed is `needsVerification`.
- Do not push, deploy or open PRs. Commit locally only if the user asked; otherwise leave changes in the working tree and say so below.
- Before reporting done run: `npm test`, `npm run build`, `npm run e2e`. Paste the pass/fail counts in your log entry.

## Owns
- Claude: `src/useKural.ts`, `src/App.tsx`, `src/speech.ts`, `src/menutext.ts`, `index.html`, `docs/deck/*`, `android/*`.
- Codex: `src/schemes*`, `src/matcher.ts`, `src/slots.ts`, `src/parser.ts` (profile inference only), `src/jobs.ts`, `src/types.ts`, `tests/matcher.test.ts`, `tests/ownership.test.ts`, new `tests/inference.test.ts`, `docs/SCHEMES*.md`.
- Shared edits (ask via a log line first): `src/lang.ts`, `package.json`.

## Status
STATUS: CODEX-NOT-STARTED
(Codex: change the line above to `STATUS: CODEX-IN-PROGRESS` when you start and to `STATUS: CODEX-DONE` as your very last edit, after the log entry. Claude is watching this line and is pinged when it reads CODEX-DONE.)

## Log
- 2026-12-13 Claude: language is locked to the first-screen pick (speech never switches it); AI helper on by default with offline fallback to rules; menu greets once then listens; "restart" voice command; a person who says they are a student is no longer asked their work (parser.ts, tests/lang.test.ts). Last pushed commit before this file: 2f86809, plus uncommitted student-inference and e2e fixes.
