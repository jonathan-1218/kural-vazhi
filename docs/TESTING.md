# Testing

## Commands

```
npm test             # tsx tests/parser.test.ts && corpus.test.ts && ux.test.ts
npm run e2e          # npm run build, then node tests/e2e.mjs (Playwright, Chromium)
node tests/pwa.mjs   # offline PWA check against vite preview (run npm run build first)
npm run shots        # build, then screenshots into docs/screenshots/
```

First Playwright run: `npx playwright install chromium`.

## What each file covers

| File | Covers |
|---|---|
| `tests/parser.test.ts` | parser units (age, income, land, numbers, yes/no, commands, state, jobs, names, language detection) and scheme eligibility, near misses, and data checks on `SCHEMES` |
| `tests/corpus.test.ts` | a table of realistic utterances in English, Tamil and Hindi (ages, land, income, yes/no, digits, choices, districts, classes, mobile numbers) with the expected parse. It prints a `MISS` line per failure |
| `tests/ux.test.ts` | skip phrases, next-question order and step counts (`slots.ts`), "why you match" text |
| `tests/e2e.mjs` | in a real browser: typed English flow to the printable form; a Tamil sentence; a fake recognizer that always ends with no-speech, checking retries are capped and the mic never opens while speech is playing |
| `tests/pwa.mjs` | manifest, service worker registration and offline reload from the built site |
| `tests/screenshots.mjs` | 360x740 screenshots (not an assertion test) |

## Add a corpus utterance after a mishear

When a phone test shows the recognizer returned something the parser mishandled:

1. Note the exact text the app displayed under "heard".
2. Open `tests/corpus.test.ts`, find the group that matches the question (`parseAge`, `parseIncome`, `parseYesNo`, ...) and add a row `["exact heard text", expected]`.
3. Run `npx tsx tests/corpus.test.ts`; it should now print a `MISS`.
4. Fix `src/parser.ts` (usually a vocabulary or spelling-fold entry) until it passes, then run `npm test` to check nothing else moved.

Prefer the real misheard text over a tidied version.
