<p align="center"><img src="public/icon-192.png" width="96" alt="Kural Vazhi logo" /></p>

# Kural Vazhi (குரல் வழி)

Kural Vazhi is a voice-first helper for people in India who want to know which government schemes they may qualify for. You speak (or type) in Tamil, Hindi, Hinglish or English; it asks a few short questions, shows the schemes you appear to match and why, and prepares a printable sheet with your details, the documents to bring and where to apply. It was built for the Scaler x Wispr Flow Build for Bharat hackathon (theme: public infrastructure and civic services).

Live: https://kural-vazhi.vercel.app · Repo: https://github.com/jonathan-1218/kural-vazhi

> **For evaluators:** please open the live link in **Chrome on an Android phone** for the best voice experience (Tamil, Hindi and English). Chrome or Edge on a laptop also works; other browsers fall back to typing and buttons.

## What it does, and never does

- It does: ask your name, age and work, then only what is still missing; match 25 schemes; explain near misses ("Almost eligible"); fill a help sheet with read-back confirmation; let you print it, save it as PDF or share it.
- It never: submits an application to any government system, asks for or stores Aadhaar, or sends your answers to a server of ours. There is no backend. It is a first stop, not an official service: confirm everything at the local office.

## No keys needed

Speech uses only the browser's built-in Web Speech API (recognition and synthesis). There are no API keys, no paid services and no environment variables. `docker compose up --build` works with no `.env` file.

## Future: API-key upgrade (placeholders only)

Optional server-side upgrades: an LLM for free-form answers (`api/turn.ts`) and Sarvam speech-to-text and voices (`api/stt.ts`, `api/tts.ts`, `src/engine.ts`). All are off unless keys are set (see `.env.example`); without them the app uses the browser's speech and built-in rules. Browser keys are public, so real keys belong behind a small server proxy with a spending cap and a per-user rate limit. See `docs/ARCHITECTURE.md`.

## Quick start

```
docker compose up --build        # then open http://localhost:8080
```

or, without Docker (Node 22 recommended):

```
npm ci
npm run dev                      # open the URL Vite prints
```

The microphone needs HTTPS or `localhost`. Add `?demo=1` to the URL (or tap "Demo mode") to run the whole conversation without a microphone; combine with `?lang=ta|hi|en`.

## Supported browsers

| Browser | Voice | Notes |
|---|---|---|
| Chrome, Edge (desktop and Android) | Full | Best experience. Chrome may send audio to Google for recognition (browser behaviour). |
| Safari (macOS, iOS) | Limited | Speech recognition is partial; typed answers and buttons keep the flow usable. |
| Brave, Firefox | Typed and Demo mode | Speech recognition is often blocked or missing; the app falls back to typing and buttons. |

Tamil and Hindi spoken replies need a Tamil or Hindi voice installed on the device. If none is found the app shows a notice and stays silent in that language rather than mispronouncing it.

## Features

- Languages: Tamil, Hindi, Hinglish and English are fully written (prompts, on-screen text, spoken replies). Telugu, Kannada, Malayalam, Bengali, Marathi, Gujarati, Punjabi, Assamese and Urdu are listed as beta: speech recognition uses that language but prompts are English.
- Conversation: name, age, then work (options are read out; any other work is accepted), then land (farmers), income and state. One sentence can fill several details. Optional questions can be skipped ("skip", "I don't know").
- 25 schemes: 23 central and 2 Tamil Nadu (chosen by a state question), each with a source link. See [docs/SCHEMES.md](docs/SCHEMES.md).
- Near misses: "Almost eligible" explains why a scheme does not apply yet (age, income, class). Each match shows a one-line "why you match".
- Mishear handling: up to 5 recognizer guesses are parsed, spelling-tolerant matching for Tamil, Hindi and Roman text, capped retries, tap-to-correct chips, "repeat" and "stop".
- Help page, settings (theme: auto, light, dark; text size), Back button history, step progress.
- Sheet: details, documents to bring, "Where to apply"; print or save as PDF, and share where the browser supports it.
- Offline PWA: installable, the app shell and fonts are cached by a service worker (speech recognition may still need a network).
- Privacy: answers stay on the device (localStorage); no analytics, no server. Aadhaar is never asked for.

## Tests

```
npm test             # parser, corpus and UX unit tests (tsx)
npm run e2e          # builds, then Playwright end-to-end (first run: npx playwright install chromium)
node tests/pwa.mjs   # manifest, service worker and offline reload (needs a prior npm run build)
```

Details in [docs/TESTING.md](docs/TESTING.md).

## Project layout

```
src/speech.ts     Web Speech wrapper (Listener, speak, voices)
src/useKural.ts   dialogue controller (phases, retries, demo mode)
src/parser.ts     multilingual rule-based parser
src/matcher.ts    matching, near misses, "why you match"
src/schemes.ts    scheme data and eligibility rules
src/slots.ts      which question comes next
src/jobs.ts       known professions and their words
src/lang.ts       languages and spoken prompts
src/uitext.ts     on-screen text in ta, hi, en
src/App.tsx, components.tsx, styles.css   UI
public/           service worker, manifest, icon
tests/            unit, corpus, e2e and PWA tests
docs/             documentation, pitch deck, research
```

## Documentation

[Architecture](docs/ARCHITECTURE.md) · [Testing](docs/TESTING.md) · [Roadmap](docs/ROADMAP.md) · [Schemes and sources](docs/SCHEMES.md) · [Contributing](CONTRIBUTING.md) · [Demo script](docs/DEMO_SCRIPT.md) · [Pitch outline](docs/PITCH_OUTLINE.md) · [Competitors](docs/COMPETITORS.md)

## Limits

- It is a prototype, not official advice. Income is only low, medium or high, whereas real schemes use exact limits or BPL lists.
- Tamil and Hindi wording still needs native-speaker review.
- 6 of the 25 schemes were adapted from a third-party data set and not re-checked by us against official pages (see SCHEMES.md).
- Only Tamil Nadu has state schemes. Other states see the central ones.
- Interrupting is by tapping the mic, not voice barge-in.
- Wispr Flow is not integrated through an API; it can be used to dictate into the typed box.

## Licence

Copyright © 2026 Jonathan Jeshua S. All rights reserved. The source is published for hackathon review; no licence to reuse it is granted. Six schemes were adapted from the Apache-2.0 Yojana Sahayak data set; that attribution stays (see [docs/SCHEMES.md](docs/SCHEMES.md)).
