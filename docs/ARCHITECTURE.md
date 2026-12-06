# Architecture

Kural Vazhi is a static React + TypeScript site (Vite). By default there is no backend: speech, parsing, matching and storage all run in the browser. Optional server routes in `api/` (LLM turn understanding, Sarvam speech) are used only when keys are set; see the dialog section below and DEPLOY.md.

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

Schemes live in `data/schemes/<category>.json`; shared document and where-to-apply texts live in `data/schemes/_shared.json`. `src/schemes.ts` loads and resolves them.

1. Add an entry with `id`, `category`, `level`, `name` and `benefit` in en, ta and hi, `docs` and `howToApply` codes, `elig` rules (age, gender, occupation, land, income, state and so on), `sourceUrl` (an official page), `lastVerified` (the date you checked it) and `confidence`.
2. If you could not confirm a fact on the official page, set `needsVerification: true`. The app then tells the person to confirm at the office. Never add a fact you have not seen on the source.
3. Run `npm run validate:schemes` (add `--urls` to check the links). It regenerates `docs/SCHEMES.md`.
4. Run `npm test` and `npm run eval`.

## Add a language or state

- Language: add an entry to `LANGS` in `src/lang.ts` (`speech` is the BCP-47 code). Beta languages reuse English prompts (`ui: "en"`, `core: false`). A fully supported UI language needs a `UiLang` value in `src/types.ts`, a block in `src/uitext.ts`, prompts in `src/lang.ts`, `L3` text in every scheme, and parser vocabulary (numbers, yes/no, jobs, commands) in `src/parser.ts` and `src/jobs.ts`.
- State: states are currently `"TN" | "other"` in `Profile.state` (`src/types.ts`). Add the state code, teach `parseState` in `src/parser.ts` its names, add schemes with a matching `state` field, and extend the filter in `src/matcher.ts` that shows state schemes only to people of that state.

## Fonts

Inter, Noto Sans Tamil and Noto Sans Devanagari (weights 400 and 600) come from `@fontsource` packages, declared woff2-only in `src/fonts.css` (imported by `src/main.tsx`), so they are bundled and work offline. `main.tsx` keeps the loading screen up until fonts are ready (at least 700 ms, at most 2.5 s). The CSS font stack in `src/styles.css` falls back to system fonts.

## Service worker

`public/sw.js` (cache `kural-vazhi-v5`): on install it caches the shell, then reads `index.html` to find the built JS and CSS, and reads the CSS to find the `.woff2` fonts, so an offline first reload is not blank. Fetches are network-first; a request that takes over 3 s falls back to the cache, so a stalled connection still opens the app. Bump the cache name when changing this logic. Check it with `node tests/pwa.mjs`.

## Dialog layer and optional services

Each answer goes through `dialogTurn` (`src/dialog/`):

1. `ruleTurn` always runs. It handles stop and repeat, a question about a scheme (answered from the data by `answerFromData`, then the flow resumes), a choice by number or name, form details in any order, skips, facts in any order, and corrections. Words are mapped through `src/translit.ts` (loanwords and transliterations) first.
2. Only when the rules understand nothing (smalltalk) is the optional `ServerLLM` asked, through `POST /api/turn`. Its output must pass `validateTurn` (strict types, known intents and candidate ids) and `grounded` (no scheme names or numbers outside the data, at most two sentences); otherwise a template is used. Rules win any conflict over facts. Eligibility is always computed by `src/matcher.ts`, never by the model.
3. `turnLanguage` (in `src/parser.ts`) decides per turn whether the person switched language. A whole sentence switches; a single word, a number or a state name does not once the conversation is under way.

Speech goes through `src/engine.ts`: `BrowserEngine` (Web Speech, the default) or, when built with `VITE_SPEECH_ENGINE=sarvam`, `SarvamEngine`, which records audio and calls `POST /api/stt` and `POST /api/tts`. Any Sarvam failure switches the session back to the browser.

The routes in `api/` read keys only from server environment variables (`.env.example`). They return 501 without a key, cap request sizes, use short timeouts, and log only error names, never transcripts or audio.
