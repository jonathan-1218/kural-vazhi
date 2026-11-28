# Kural Vazhi (குரல் வழி) — speak, find your government scheme, get a filled form

Voice-first prototype for the Scaler x Wispr Flow **Build for Bharat** hackathon.
Theme: **Public infrastructure and civic services.**

**Core flow (end to end):** it greets you and asks your name, then your age, then your work (it reads out the options and accepts any other work you name, in Tamil, Hindi or English) → asks only what is still missing, and skips anything you already said → shows matching schemes → you pick one → it fills the application form by voice with read-back confirmation → print / save as PDF.

## Competition rule: no secret keys
This prototype uses **only the browser's built-in speech recognition (`SpeechRecognition` / `webkitSpeechRecognition`) and speech synthesis (`window.speechSynthesis`)** — the Web Speech API. There are **no API keys, no backend, no paid services**. Clone, `npm install`, `npm run dev`, done.

## Run
```
npm install
npm run dev        # open the shown URL in Chrome (Android or desktop)
npm test           # parser + matcher tests
npm run e2e        # Playwright end-to-end (typed flow EN, Tamil parse, no-speech retry cap)
npm run shots      # 360x740 screenshots to docs/screenshots/
npm run build      # static site in dist/
```
First e2e run needs `npx playwright install chromium`.

**Demo mode:** open `?demo=1` (or tap "Demo mode" on the welcome screen). No mic needed: the whole conversation (name, age, work, state, scheme, district, mobile) is typed and answered for you, ending with the printable form. Combine with `?lang=ta|hi|en`.
**Optional mic meter:** `?meter=1` opens getUserMedia for a noise estimate. Off by default because on Android it can compete with SpeechRecognition; by default noise handling uses the recognizer's confidence.

Docs: `docs/DEMO_SCRIPT.md`, `docs/PITCH_OUTLINE.md`, `docs/SCHEMES.md`, and the draft pitch deck in `docs/deck/` (`node docs/deck/build.mjs` rebuilds the PDF from `deck.html`).
Microphone needs HTTPS or `localhost`.

**One command (Docker):** `docker compose up --build`, then open http://localhost:8080. No keys or setup needed.

## What is real / what is sample
- Real: voice loop, up to 5 recognizer guesses parsed per answer (the best one for the question wins), spelling-tolerant matching for Tamil, Hindi and Roman text (e.g. ந/ன/ண, ழ/ள/ல, long/short vowels, kisaan/kisan), multilingual rule-based parser (one sentence fills several details), read-back confirmation, noise / misheard / silence handling (retries capped: after 2 misses it waits for a tap), "say back / repeat / stop", tap-to-correct chips, "Almost eligible" explanations, a "Where to apply" line on the printed sheet (the app never submits anything for you), button and typed fallback, print-to-PDF form, on-device storage (nothing leaves the device; Aadhaar is never asked or stored).
- Data: 25 schemes (23 central plus 2 Tamil Nadu ones, chosen by a state question) (farmers, pensions, health, children, insurance, Jan Dhan and post office savings), each checked against an official page with a source link and date, listed in `docs/SCHEMES.md`. Interest rates and state-specific schemes are left out on purpose. Tamil and Hindi wording still needs native-speaker review. It is a prototype, not official advice: always confirm at the local office.
- Wispr Flow: not integrated via API. It can be used to dictate into the typed-fallback box.

## Honest limits
- Chrome (Android/desktop) works best. Safari/iOS speech recognition is limited; the typed/button fallback keeps the flow usable.
- Recognition and voices depend on the browser/OS. Tamil/Hindi voices must be installed on the device; the app warns if missing. Chrome may send audio to Google for recognition (browser behaviour, not this app).
- Interrupting is by tapping the mic, not true voice barge-in.
- Languages beyond Tamil, Hindi, Hinglish, English are beta (English prompts).

## Structure
`src/parser.ts` language parser · `src/matcher.ts` + `src/schemes.ts` matching · `src/useKural.ts` dialogue controller · `src/speech.ts` Web Speech wrapper · `src/lang.ts` prompts · `tests/` unit tests.
