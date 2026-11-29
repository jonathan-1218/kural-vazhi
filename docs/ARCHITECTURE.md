# Architecture

Kural Vazhi is a static React + TypeScript site (Vite). There is no backend: speech, parsing, matching and storage all run in the browser.

## Data flow

```mermaid
flowchart LR
  Mic[Microphone] --> L[Listener<br/>src/speech.ts]
  Typed[Typed box / buttons] --> C
  L -->|up to 5 guesses + confidence| C[Dialogue controller<br/>src/useKural.ts]
  C --> P[Parser<br/>src/parser.ts]
  P -->|Profile| C
  C --> M[Matcher<br/>src/matcher.ts]
  S[Schemes<br/>src/schemes.ts] --> M
  M -->|matches, near misses, why| UI[App.tsx / components.tsx]
  UI --> Sheet[Help sheet: print, PDF, share]
  C -->|speak| T[speak<br/>src/speech.ts]
```

1. `Listener.start()` runs one recognition turn and resolves with the text, the alternative guesses, a confidence and an error code (`no-speech`, `not-allowed`, `unsupported`...). Typed text and button presses enter the controller as if they had been spoken.
2. `useKural` owns the phase (`welcome`, `problem`, `followup`, `results`, `form`, `done`), asks the next question, caps retries (after 2 misses it waits for a tap), and applies commands such as repeat, back, skip and stop.
3. `parser.ts` turns each answer into a `Profile` update. The question being asked decides how the answer is read, and all alternative guesses are tried so the best one wins.
4. `matcher.ts` runs each scheme's `eligible(profile)` and returns the top matches, `explainMisses` for near misses and `whyMatch` for the one-line reason.
5. The sheet shows the person's details, documents and "Where to apply". Nothing is sent anywhere.

## Modules

| File | Responsibility |
|---|---|
| `src/speech.ts` | `Listener` (Web Speech recognition, watchdog timers, interim-only answers), `speak` (voice choice, chunking, never speaks Tamil/Hindi without a matching voice), optional mic meter (`?meter=1`) |
| `src/useKural.ts` | dialogue state machine, retries, history for the Back button, saved state (`localStorage` key `kural-vazhi-v1`), demo mode |
| `src/parser.ts` | language detection, numbers (digits, words, Roman-letter Tamil), age, land, income, yes/no, commands, choices, state, name, mobile, profile extraction |
| `src/slots.ts` | which question is next, which are optional, step progress |
| `src/jobs.ts` | known professions with words per language; any other work is accepted as free text |
| `src/schemes.ts` | scheme data and rules (see below) |
| `src/matcher.ts` | matching, near misses, "why you match" |
| `src/lang.ts` | language list (speech codes) and spoken prompts |
| `src/uitext.ts` | on-screen strings in `ta`, `hi`, `en` |
| `src/App.tsx`, `src/components.tsx`, `src/styles.css` | views (home, settings, profile, help, legal), theme and text size (`kv-prefs`), sheet, share |
| `src/types.ts` | `Profile`, `Scheme`, `Basis`, `L3` and other shared types |

## Add a scheme

All in `src/schemes.ts`:

1. Add an entry to `BASE` with `id`, `priority` (display order), `name`, `benefit` and `docs` as `L3` (en, ta, hi), `source` (official page), `verified` (date you checked it) and `eligible(profile)`. Set `state: "TN"` only for state schemes.
2. Add a line to `APPLY` under the same `id`: where and how to apply.
3. If the scheme has a near-miss reason (age, income, class), add a function to `WHY`. Return `undefined` when the scheme is simply not relevant.
4. Add the facts the rule reads to `BASIS` (`"farmer"`, `"low"`, `["age", 18, 40]`, and so on). These drive "why you match" and only show facts the person actually gave.
5. Add the row to `docs/SCHEMES.md` and a test in `tests/parser.test.ts`. Keep interest rates and unverified numbers out.

Run `npm test`.

## Add a language or state

- Language: add an entry to `LANGS` in `src/lang.ts` (`speech` is the BCP-47 code). Beta languages reuse English prompts (`ui: "en"`, `core: false`). A fully supported UI language needs a `UiLang` value in `src/types.ts`, a block in `src/uitext.ts`, prompts in `src/lang.ts`, `L3` text in every scheme, and parser vocabulary (numbers, yes/no, jobs, commands) in `src/parser.ts` and `src/jobs.ts`.
- State: states are currently `"TN" | "other"` in `Profile.state` (`src/types.ts`). Add the state code, teach `parseState` in `src/parser.ts` its names, add schemes with a matching `state` field, and extend the filter in `src/matcher.ts` that shows state schemes only to people of that state.

## Fonts

Inter, Noto Sans Tamil and Noto Sans Devanagari (weights 400 and 600) come from `@fontsource` packages, declared woff2-only in `src/fonts.css` (imported by `src/main.tsx`), so they are bundled and work offline. `main.tsx` keeps the loading screen up until fonts are ready (at least 700 ms, at most 2.5 s). The CSS font stack in `src/styles.css` falls back to system fonts.

## Service worker

`public/sw.js` (cache `kural-vazhi-v5`): on install it caches the shell, then reads `index.html` to find the built JS and CSS, and reads the CSS to find the `.woff2` fonts, so an offline first reload is not blank. Fetches are network-first; a request that takes over 3 s falls back to the cache, so a stalled connection still opens the app. Bump the cache name when changing this logic. Check it with `node tests/pwa.mjs`.

## Upgrade path: API keys (placeholders only, not implemented)

`.env.example` lists empty `VITE_*` placeholders for better speech-to-text (BHASHINI, Sarvam, Google, Azure, AI4Bharat), text-to-speech voices and an optional LLM. `src/providers.ts` exposes `activeSpeechProvider()`, which returns `"browser"` when none is set (always, today). Nothing calls the network. When a provider is implemented, `speech.ts` and the slot parser would branch on it and keep the browser path as the fallback. Browser (`VITE_*`) keys are public, so a real key belongs behind a small server proxy that adds the key, caps spend and rate-limits per user; the app would only know the proxy URL.
