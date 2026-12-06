# Testing

## Commands

```
npm run check        # everything below in order: unit tests, eval, scheme validation, build, e2e, PWA
npm test             # parser, corpus, ux, dialog, language and feedback unit tests (68 tests + corpus rows)
npm run eval         # 69 mixed-language sentences -> docs/EVAL.md (fails under 90%)
npm run validate:schemes   # scheme data checks -> docs/SCHEMES.md (add --urls to check source links)
npm run e2e          # npm run build, then node tests/e2e.mjs (Playwright, Chromium)
ONLY="Hindi" node tests/e2e.mjs   # run only e2e tests whose name contains the text
node tests/pwa.mjs   # offline PWA check against vite preview (run npm run build first)
npm run shots        # build, then 360x740 screenshots into docs/screenshots/ (Tamil and English)
```

First Playwright run: `npx playwright install chromium`.

## What each file covers

| File | Covers |
|---|---|
| `tests/parser.test.ts` | parser units (age, income, land, numbers, yes/no, commands, state, jobs, names, language detection) and scheme eligibility, near misses, and data checks on `SCHEMES` |
| `tests/corpus.test.ts` | a table of realistic utterances in English, Tamil and Hindi (ages, land, income, yes/no, digits, choices, districts, classes, mobile numbers) with the expected parse. It prints a `MISS` line per failure |
| `tests/dialog.test.ts` | dialog rules (stop, repeat, questions mid-flow, corrections, form details in any order), grounding of AI replies, strict validation, fallback when the AI fails |
| `tests/lang.test.ts` | per-turn language switching, loanwords, income filler words, scheme names across scripts, opt-in feedback storage |
| `scripts/eval.ts` | mixed-language understanding (Tamil, Tanglish, Hindi, Hinglish, English, switching, intents) with a report in `docs/EVAL.md` |
| `tests/ux.test.ts` | skip phrases, next-question order and step counts (`slots.ts`), "why you match" text |
| `tests/e2e.mjs` | in a real browser: English, Tamil and Hindi flows to results or the printable form; switching language by speaking it; noise and no-speech retries; a question mid-flow and a correction; a tap interrupting speech; microphone blocked; no speech API; no Tamil/Hindi voice installed; high-contrast theme; 56 px buttons with labels; opt-in feedback and JSON export; overflow at 320–1280 px; demo mode |
| `tests/pwa.mjs` | manifest, service worker registration and offline reload from the built site |
| `tests/screenshots.mjs` | 360x740 screenshots (not an assertion test) |

## Add a corpus utterance after a mishear

When a phone test shows the recognizer returned something the parser mishandled:

1. Note the exact text the app displayed under "heard".
2. Open `tests/corpus.test.ts`, find the group that matches the question (`parseAge`, `parseIncome`, `parseYesNo`, ...) and add a row `["exact heard text", expected]`.
3. Run `npx tsx tests/corpus.test.ts`; it should now print a `MISS`.
4. Fix `src/parser.ts` (usually a vocabulary or spelling-fold entry) until it passes, then run `npm test` to check nothing else moved.

Prefer the real misheard text over a tidied version.
