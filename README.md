<p align="center"><img src="public/icon-192.png" width="96" alt="Kural Vazhi logo" /></p>

# Kural Vazhi (குரல் வழி)

Kural Vazhi is a voice-first helper for people in India who want to know which government schemes they may qualify for. You speak (or type) in Tamil, Hindi, Hinglish or English; it asks a few short questions, shows the schemes you appear to match and why, and prepares a printable sheet with your details, the documents to bring and where to apply. It was built for the Scaler x Wispr Flow Build for Bharat hackathon (theme: public infrastructure and civic services).

Live: https://kural-vazhi.vercel.app · Repo: https://github.com/jonathan-1218/kural-vazhi

> **For evaluators:** please open the live link in **Chrome on an Android phone** for the best voice experience (Tamil, Hindi and English). Chrome or Edge on a laptop also works; other browsers fall back to typing and buttons.

## What it does, and never does

- It does: ask your name, age and work, then only what is still missing; answer questions about a scheme mid-conversation from its data; accept corrections; match 106 schemes; explain near misses ("Almost eligible"); fill a help sheet with read-back confirmation; let you print it, save it as PDF or share it.
- It never: submits an application to any government system, asks for or stores Aadhaar, or stores your answers on a server. By default nothing leaves the phone except what the browser's own speech service hears; the optional AI and Sarvam routes, if you switch them on, process a turn and keep nothing. It is a first stop, not an official service: confirm everything at the local office.

## No keys needed

By default speech uses only the browser's built-in Web Speech API, and understanding uses built-in multilingual rules. No API keys, paid services or environment variables are needed. `docker compose up --build` works with no `.env` file. The container also serves the three API routes: to turn the optional AI helper on, copy `.env.example` to `.env` and fill only the placeholders you need. Keys are read at run time and are never in the image.

## Optional upgrades with a key (server-side only)

Every key is read on the server from environment variables (see `.env.example`); none is ever sent to the browser or committed. Without a key, each route returns 501 and the app carries on as above.

- **LLM** (`api/turn.ts`): Anthropic, Gemini or Sarvam, chosen by `LLM_PROVIDER`. It only turns messy speech into facts and an intent, phrases short replies, and explains schemes from the data it is given. It never decides eligibility and never names a scheme or number outside our data; each reply is validated and grounded, otherwise a template is used. Short timeout, one retry.
- **Sarvam speech** (`api/stt.ts`, `api/tts.ts`, `src/engine.ts`): `saaras:v4` speech-to-text in codemix mode and `bulbul:v3` voices. Build with `VITE_SPEECH_ENGINE=sarvam`. Any failure switches the session back to browser speech.

Deployment (GitHub Pages, Vercel, Render, Docker): [docs/DEPLOY.md](docs/DEPLOY.md). Android APK: [docs/ANDROID.md](docs/ANDROID.md).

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
- Conversation: name, age, then work (options are read out; any other work is accepted), then land (farmers), income and state. One sentence can fill several details, in any order and in mixed languages ("எனக்கு டூ ஏக்கர் லேண்ட் இருக்கு"). Questions asked mid-flow are answered from the data, then the flow resumes. Corrections ("no, I am 50") update the fact. Optional questions can be skipped ("skip", "I don't know").
- Language per turn: a whole sentence in another language switches the replies and the recogniser; a single word or a state name does not.
- 106 schemes in 11 categories (central and Tamil Nadu), each with an official source link, a check date and a confidence level; 10 are marked "needs verification" and the app says to confirm them at the office. See [docs/SCHEMES.md](docs/SCHEMES.md).
- Near misses: "Almost eligible" explains why a scheme does not apply yet (age, income, class). Each match shows a one-line "why you match".
- Mishear handling: up to 5 recognizer guesses are parsed, spelling-tolerant matching for Tamil, Hindi and Roman text, capped retries, tap-to-correct chips, "repeat" and "stop".
- Accessibility: buttons at least 56 px with labels for screen readers, three text sizes, a high-contrast theme (plus light, dark and phone setting), Back button history, step progress.
- Opt-in feedback (Settings → Feedback): only after consent, kept on the phone, exportable as JSON, deleted when consent is withdrawn.
- Sheet: details, documents to bring, "Where to apply"; print or save as PDF, and share where the browser supports it.
- Offline PWA: installable, the app shell and fonts are cached by a service worker (speech recognition may still need a network).
- Privacy: answers stay on the device (localStorage); no analytics, no server. Aadhaar is never asked for.

## Tests

```
npm run check        # unit tests, eval, scheme validation, build, Playwright e2e and the PWA check
npm test             # 68 unit tests plus the utterance corpus
npm run eval         # mixed-language eval, writes docs/EVAL.md
```

First Playwright run: `npx playwright install chromium`.

Details in [docs/TESTING.md](docs/TESTING.md).

## Project layout

```
src/speech.ts     Web Speech wrapper (Listener, speak, voices)
src/engine.ts     speech engine choice: browser (default) or Sarvam via api/stt, api/tts
src/dialog/       dialog layer: rules, optional server LLM client, grounding, answers from data
src/translit.ts   loanwords and transliterations mapped to parser keywords
src/feedback.ts   opt-in local feedback
api/              optional server routes (turn, stt, tts); 501 without keys
data/schemes/     scheme data (JSON) with sources and check dates
scripts/          scheme validator and mixed-language eval
android/          Capacitor Android project
src/useKural.ts   dialogue controller (phases, retries, demo mode)
src/parser.ts     multilingual rule-based parser
src/matcher.ts    matching, near misses, "why you match"
src/schemes.ts    loads data/schemes/*.json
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

[Architecture](docs/ARCHITECTURE.md) · [Deploying](docs/DEPLOY.md) · [Android](docs/ANDROID.md) · [Eval](docs/EVAL.md) · [User test plan](docs/USER_TEST_PLAN.md) · [Testing](docs/TESTING.md) · [Roadmap](docs/ROADMAP.md) · [Schemes and sources](docs/SCHEMES.md) · [Contributing](CONTRIBUTING.md) · [Demo script](docs/DEMO_SCRIPT.md) · [Pitch outline](docs/PITCH_OUTLINE.md) · [Competitors](docs/COMPETITORS.md)

## Limits

- It is a prototype, not official advice. Income is asked as a yearly figure and compared with each scheme's recorded ceiling; BPL status is only accepted when a card is mentioned, and each ceiling is only as current as that scheme's check date.
- Tamil and Hindi wording still needs native-speaker review.
- 17 of the 106 schemes have details we could not fully confirm; they are marked and the app says to confirm at the office.
- Only Tamil Nadu has state schemes. Other states see the central ones.
- Interrupting is by tapping the mic, not voice barge-in.
- The Android APK has been checked on an emulator only; speech inside it needs a real-phone test.
- Wispr Flow is not integrated through an API; it can be used to dictate into the typed box.

## Licence

Copyright © 2026 Jonathan Jeshua S. All rights reserved. The source is published for hackathon review; no licence to reuse it is granted.
