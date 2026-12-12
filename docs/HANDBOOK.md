# Kural Vazhi: Engineering Handbook

How the app works, how to build, test and ship it, and how to fix it when something breaks. Written so a developer can work on it without an AI assistant. Every file path is relative to the repository root.

Last updated: 8 December 2026.

---

## 1. What the product is

Kural Vazhi ("voice path") is a voice-first assistant that helps a person find Indian government welfare schemes they may qualify for, then prepares a filled help sheet to take to the office. The person talks in Tamil, Hindi or English, or a mix.

Fixed rules:

- It never submits an application. It prepares; the person applies at the office.
- It never asks for Aadhaar, bank details or OTP.
- Answers stay on the phone (localStorage). Nothing is stored on a server.
- Eligibility is decided only by code rules over verified scheme data (`src/matcher.ts`). No AI model ever decides eligibility or invents a scheme.
- The app runs with no API keys. Keys only improve speech and understanding.

Users it is designed for: elderly people, people who cannot read well, first-time smartphone users. Consequences: one big mic button, few buttons, big tap targets (at least 56 px), short spoken sentences, everything also shown as text.

---

## 2. The conversation, step by step

1. Welcome screen: the mic, a one-line caption ("Tap the mic and talk to me"), four language buttons (Tamil, Hindi, Hinglish, English), a one-time privacy note.
2. Tap the mic. The app says one warm greeting: "Hello, how are you? I am Kural Vazhi. Just talk to me, and I will find the government schemes for you and get the form ready."
3. Name: "What is your name?" It reads the name back and asks "Is that correct?", then "Nice to meet you, <name>."
4. Service: "What help do you need today? For example: pension, farming, health, or studies. Just tell me in your own words." If that is not understood, the second time it reads the full numbered list of 13 services. Seven big buttons are shown: Pension, Farming, Health, Education, Girls and women, Housing, Not sure.
5. Age, then work (occupation), then land (farmers only), income, state. Land, income and state can be skipped. Facts said earlier in any order are kept and not asked again.
6. Results: "I found N schemes for you. Here are the top 3." Then each one: number, name, the first sentence of its benefit, a short pause. The cards on screen show the full text.
7. "Which one should we fill a form for?" The person says a number or taps a card.
8. Form: name, district, mobile, each read back and confirmed.
9. Done: a printable help sheet with the person's details, the documents to carry and where to apply. Print, Share, Start over.

Spoken commands at any time: "repeat", "back", "stop" (in all three languages; see `parseCommand` in `src/parser.ts`).

Retries: silence is not an error. The app keeps listening for up to 15 s (`SILENCE_PATIENCE_MS` in `src/useKural.ts`). After 2 misses it stops listening automatically and waits for a tap, so it can never loop forever.

---

## 3. Architecture

Static React + TypeScript single-page app (Vite), installable as a PWA, wrapped as an Android app with Capacitor. Three optional serverless routes on Vercel.

```
Mic -> SpeechEngine (src/engine.ts) -> text + alternative guesses
     -> Dialogue controller (src/useKural.ts)
          -> dialogTurn (src/dialog/): rules first, optional LLM only for smalltalk
          -> parser (src/parser.ts, src/needs.ts, src/jobs.ts) -> Profile
          -> matcher (src/matcher.ts) over schemes (data/schemes/*.json via src/schemes.ts)
     -> screen (src/App.tsx, src/components.tsx) and voice (SpeechEngine.speak)
```

### 3.1 Source files

| File | What it does |
|---|---|
| `src/main.tsx` | Entry. Holds the loading screen until fonts are ready (0.7 to 2.5 s), registers the service worker. |
| `src/App.tsx` | All screens: home (welcome, conversation, results, form, finished sheet), settings, profile, help, legal, feedback. Decides what is visible per phase. |
| `src/components.tsx` | Presentational parts: Hero, Stage (mic orb and caption), Options, YesNo, Schemes cards, Chips, Sheet, Tools (Repeat, Back), TypeBox. |
| `src/useKural.ts` | The dialogue state machine. Phases: welcome, problem, followup, results, form, done. Functions: `say`, `ask`, `askSlot`, `resultsStep`, `formStep`, `runFlow`. Saves state under localStorage key `kural-vazhi-v1`. |
| `src/engine.ts` | Speech engines behind one interface (`SpeechEngine`): BrowserEngine (Web Speech API), NativeEngine (Android plugins), SarvamEngine (cloud listening, wraps one of the other two). |
| `src/speech.ts` | Web Speech recogniser (`Listener`), `speak` (voice choice, sentence chunks, safety timers), `ensureVoices`, optional mic level meter. |
| `src/parser.ts` | Turns words into facts: numbers in 3 languages and Romanised Tamil, age, land, income, yes/no, commands, state, name (including misheard "en peyar"), mobile, language detection per turn. |
| `src/needs.ts` | The 13 services, the words that mean each, `parseNeed`, `needSpoken`. |
| `src/jobs.ts` | Known occupations and their words; any other work is accepted as free text. |
| `src/slots.ts` | Question order: name, need, age, occupation, land (farmers only), income, state. Which are optional. |
| `src/schemes.ts` | Loads `data/schemes/*.json`, resolves shared documents and "where to apply" texts. |
| `src/matcher.ts` | `matchSchemes`, `explainMisses` (near misses), `whyMatch`. Pure functions. |
| `src/plan.ts` | One-trip document plan across several schemes. |
| `src/dialog/` | `rules.ts` (rule-based turn understanding), `llm.ts` (client for `/api/turn`), `ground.ts` (rejects model text that names schemes or numbers not in the data), `answer.ts` (answers questions about a scheme from the data), `index.ts` (`dialogTurn`). |
| `src/translit.ts` | Loanwords and transliterations mapped before parsing. |
| `src/lang.ts` | Language list (speech codes) and every spoken prompt in en, ta, hi. |
| `src/uitext.ts` | On-screen text (settings, privacy, help) in en, ta, hi. |
| `src/feedback.ts` | Opt-in feedback stored on the phone only. |
| `src/styles.css` | All styles. Themes: light, dark, auto, high contrast. Text size: normal, large, XL (prefs key `kv-prefs`). |
| `public/sw.js` | Service worker, cache `kural-vazhi-v5`, network first with a 3 s fallback to cache. |

### 3.2 Server routes (`api/`, Vercel Node functions, ESM)

| Route | Purpose | Limits | Without a key |
|---|---|---|---|
| `POST /api/stt?lang=unknown` | Sarvam speech-to-text, model `saaras:v4`, mode codemix, language auto-detected | audio 1 byte to 2 MB, 9 s timeout | 501, app uses the phone recogniser |
| `POST /api/tts` | Sarvam text-to-speech, model `bulbul:v3`, pace 0.9 | text up to 1500 chars, 9 s timeout | 501, app uses phone voices |
| `POST /api/turn` | Optional LLM turn understanding (anthropic, gemini or sarvam via `LLM_PROVIDER`) | body up to 20 000 chars | 501, rules only |
| `api/_cors.ts` | Not a route (underscore). Origin allowlist and CORS. | | |

All three routes return 403 to any origin other than the same host or the Android app origins (`https://localhost`, `capacitor://localhost`, `http://localhost`). They log only error names, never audio or text.

Important: relative imports inside `api/` must end in `.js` (for example `./_cors.js`). Without it the function crashes on Vercel with FUNCTION_INVOCATION_FAILED.

### 3.3 Speech engines and when each is used

| Build | Listening | Speaking |
|---|---|---|
| Website, `npm run build` (default, keyless) | Browser Web Speech recogniser | Browser voice for the language; if none is installed, no sound and the caption is shown |
| Android app, `npm run android:apk` (uses `build:sarvam`) | Sarvam cloud (records with MediaRecorder, sends to `/api/stt` on `https://kural-vazhi.vercel.app`) | The phone's own Android TTS voice; Sarvam voice only if the phone has no voice for the language |

Why the phone voice speaks: Sarvam TTS took 1.7 to 2.8 s per sentence in measurements. The phone voice is instant. Sarvam listening is far better than the phone's for Tamil accents and mixed speech, so it is used for listening only.

Sarvam recording stops when: 1.2 s of quiet after speech (level below an adaptive gate, 0.02 to 0.15), or 8 s in total, or 7 s with no speech at all (`src/engine.ts`, `record`). Any Sarvam failure switches the session back to the phone engine (`this.off = true`).

---

## 4. Timing and animation (what the user sees)

| Moment | What happens | Where |
|---|---|---|
| App starts speaking | The orb turns to "speaking" only when sound actually starts (the engine's start event), not while a voice loads | `say()` in `src/useKural.ts`, `onStart` in `src/engine.ts` and `src/speech.ts` |
| Sound ends | Speaking state ends; 200 ms gap before the mic opens so the app does not hear itself (100 ms if nothing was spoken) | `say()` |
| No voice for the language | No sound; the caption stays and the orb shows speaking for about 35 ms per character, at most 3 s, so there is time to read | `say()` |
| Mic open | Listening state is shown only while the recogniser runs | `getInput()` |
| Between result items | 300 ms pause | `resultsStep()` |
| Speech rate | Browser 0.9 (Settings: slow, normal, fast); Android 0.95 | `src/speech.ts`, `NativeEngine.speak` |

---

## 5. Data: schemes

- 106 schemes in `data/schemes/<category>.json`, shared texts in `data/schemes/_shared.json`.
- Each has `id`, `category`, `level`, name and benefit in en/ta/hi, `docs`, `howToApply`, `elig` rules, `sourceUrl` (official page), `lastVerified`, `confidence`, and `needsVerification` when a fact was not confirmed.
- Never add a fact that is not on the official source page.
- After any edit: `npm run validate:schemes` (regenerates `docs/SCHEMES.md`; add `--urls` to check links), then `npm test` and `npm run eval`.

---

## 6. Running, building, shipping

Requirements: Node 22, npm. For Android: JDK 21 and Android SDK (Android Studio).

```bash
npm ci
npm run dev          # local dev server
npm run build        # keyless production build into dist/
npm run build:sarvam # build with Sarvam listening switched on
npm run check        # every test (see section 7)
npm run android:apk  # Sarvam build, cap sync, Gradle debug APK
```

APK output: `android/app/build/outputs/apk/debug/app-debug.apk`. Install on a phone with USB debugging: `adb install -r android/app/build/outputs/apk/debug/app-debug.apk`.

Docker (keyless, for judges): `docker build -t kural-vazhi . && docker run -p 8080:8080 kural-vazhi`, then open http://localhost:8080. The image never contains `.env` files or the `android/` folder (`.dockerignore`).

Vercel production deploy: `vercel deploy --prod --yes`. Environment variables in the Vercel project:

| Variable | Type | Effect |
|---|---|---|
| `SARVAM_API_KEY` | Secret | Enables `/api/stt` and `/api/tts` (needed by the Android app) |
| `VITE_SPEECH_ENGINE=sarvam` | Plain | Turns Sarvam listening on for the website too. Currently NOT set: the website is keyless. |
| `LLM_PROVIDER` and a provider key | Secret | Enables `/api/turn` |

Local keys go only in `.env.local` (git-ignored). Never commit a key, never put a key in a `VITE_` variable (those are baked into the public JavaScript).

---

## 7. Tests

| Command | Covers |
|---|---|
| `npm test` | Unit tests: parser, corpus of real utterances, UX order, dialog rules, language switching, matcher, LLM client, per-module edges, API security, meta tags |
| `npm run eval` | 78 authored mixed-language cases, must stay at or above 90% (currently 100%; a regression baseline, not a field accuracy claim) |
| `npm run validate:schemes` | Scheme data checks |
| `node tests/e2e.mjs` | Real browser (Playwright, Chromium): full flows in 3 languages, retries, noise, corrections, taps during speech, mic blocked, no voices, themes, overflow 320 to 1280 px, demo |
| `node tests/a11y.mjs` | axe accessibility on every page, 44 px targets, no sideways scroll |
| `node tests/pwa.mjs` | Manifest, service worker, offline reload |
| `node tests/artifact.mjs`, `node tests/links.mjs` | No source maps or `.env` in `dist/`; every referenced file exists |
| `npm run coverage` | Coverage gate: 95% lines, 90% branches on business logic |

First run of Playwright: `npx playwright install chromium`. Run one e2e test: `ONLY="Hindi" node tests/e2e.mjs`.

Do not run `npm run check` and an APK build at the same time: both rebuild `dist/`.

---

## 8. Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| App on phone neither talks nor listens | Android WebView has no Web Speech API | The app must use NativeEngine (Capacitor plugins). Check `isNativeApp` in `src/speech.ts` and that `npx cap sync android` ran |
| Stuck on "Speaking..." on Android | Android TTS never settles after stop | `NativeEngine.cancel()` resolves the pending promise; a length-based cap timer also ends it |
| Name misheard, e.g. "MP Jonathan" | English recogniser hearing Tamil "en peyar" | Sarvam listening (auto language). Add the exact misheard text to `tests/corpus.test.ts` or `tests/parser.test.ts`, then extend `TA_NAME_ROMAN` in `src/parser.ts` |
| Language jumps to Hindi | Probing other recognition languages | Probing is off under Sarvam and stops once the name is known (`canProbe` in `ask`) |
| Tamil text read as "dot dot" | No Tamil voice; an English voice reading Tamil | `speak` refuses to speak without a matching voice. User installs the Tamil voice (Settings > Text-to-speech) |
| Vercel function FUNCTION_INVOCATION_FAILED | Import without `.js` in `api/` | Use `./_cors.js` |
| Android app gets 403 from `/api/stt` | Origin not in `APP_ORIGINS` | `api/_cors.ts` |
| e2e fails only on your machine | `.env.local` has `VITE_SPEECH_ENGINE` | Remove it; use `npm run build:sarvam` explicitly |
| Website slow when speaking | Sarvam TTS on | Keep the phone voice first (current code) |

Adding a misheard phrase (the standard fix for recognition problems):

1. Note the exact text shown under "Heard".
2. Add it to the right group in `tests/corpus.test.ts` with the expected parse.
3. `npx tsx tests/corpus.test.ts` prints MISS.
4. Fix the vocabulary in `src/parser.ts` until it passes; run `npm test`.

---

## 9. Security

- Content Security Policy, X-Frame-Options DENY, nosniff, no-referrer, HSTS, microphone allowed only for the site itself (`vercel.json`).
- API routes: origin allowlist, size caps, timeouts, no logging of content, 501 without keys. Tested in `tests/security.test.ts`.
- Model replies are validated (`validateTurn`) and grounded (`grounded`): they cannot add schemes, numbers or Aadhaar-like digits.
- `npm audit --omit=dev`: 0 vulnerabilities (8 December 2026).
- No keys in the repository; `.env.local` is ignored.

---

## 10. For the presentation

One line: Kural Vazhi lets anyone find the government schemes they qualify for just by talking, in Tamil, Hindi or English, and walks out with a filled help sheet.

Talking points:

1. The problem: schemes exist, but forms, English menus and literacy keep people out. Voice removes the reading barrier.
2. Voice first: one button. It greets, asks the name, asks what help is needed, and reads back everything before saving it.
3. Trust: no Aadhaar, no OTP, no bank details, nothing stored on a server, never submits for you.
4. Accuracy where it matters: eligibility from verified rules over 106 schemes with official sources; AI only helps understand speech.
5. Works without keys (judges can run Docker); with a Sarvam key, listening handles Tamil accents and mixed speech much better.
6. Built for elderly users: big targets, few buttons, short sentences, slow pace, read-back confirmation, never loops forever.

Live demo script (2 minutes):

1. Open the app, tap the mic. Let the greeting play.
2. Say your name in Tamil ("en peyar ..."). Confirm.
3. Say "pension" or a sentence like "enakku 65 vayasu, naan vivasayi" (age and work together).
4. Answer or skip the rest. Listen to the top 3 results.
5. Say "one". Give district and mobile. Show the finished sheet, then Print or Share.

Backup: if the network fails, use `?demo=1` (demo mode replays a full conversation) or type answers in the box.

Known limits to state honestly: real-voice accuracy depends on the phone and noise; Sarvam needs a network; scheme data is a verified sample, not every scheme in India.

---

## 11. Finale facts (from the official FAQ email)

- Sunday 13 December 2026, Scaler's new campus, Electronic City, Bengaluru. Check-in opens 7:30 AM, event ends 8:00 PM. A specific check-in slot is emailed 1 to 2 days before.
- 500 teams were shortlisted. All get Wispr Flow Pro, Emergent AI credits, merch, mentor feedback and a chance at interviews and a Singapore trip. The 30 lakh rupee prize pool goes to the top 15 teams.
- Round 3 continues Round 2: keep building on the submitted prototype. Detailed instructions come later. The rules on API keys and Docker for this round are not stated: ask wispr.support@scaler.com.
- Bring: laptop and charger, government photo ID, the acknowledgement email (due by end of Wednesday 9 December). A headset with a built-in mic is recommended.
- Food is provided. Travel and stay are not covered. Teams are locked.

Finale checklist:

1. Laptop charged, charger, ID, acknowledgement email saved offline.
2. Headset with mic. In a noisy hall the app's listening gate adapts, but a close mic helps most.
3. Run `npm run check` and `npm run android:apk` the night before; keep the APK on the phone and the website open on the laptop.
4. Backups: typed box, `?demo=1` replay, the Docker keyless build.
5. Phone: Tamil text-to-speech voice installed, mic permission granted, data on.


## 12. Menu, saved sheets, AI helper (added 8 Dec, evening)

- **First screen** (`src/App.tsx`, `stage`): no language chosen yet shows the language buttons; the tap sets the language (`pickLanguage` in `useKural.ts`), says the menu question in it, and shows the menu. `?lang=` or `?demo=` or an earlier pick (`kv-langset`) skips the picker.
- **Menu:** two big buttons (find a scheme, my saved help sheets), "Change language", demo link. The first button stays disabled until the agreement notice is accepted (`kv-trust`).
- **Saved sheets** (`src/history.ts`, key `kv-history`): the finished sheet is saved once per run on this phone (max 30, same scheme + name + mobile replaces the older copy). Opened from the menu, Settings or Profile; print, share and delete work there. "Delete my data" clears them.
- **Language follows the speaker** (`adoptSpokenLanguage`): the language of each reply decides the next prompts, within a conversation and between conversations.
- **AI helper** (`api/turn.ts`): the model (default `sarvam-105b-conversations`, about 0.3 s; plain `sarvam-105b` thinks first and takes 1 to 6 s and often returns no JSON) only turns speech into facts. `dialogTurn` drops `false`/empty values (not said). It runs only when the rules found nothing. Turn it on with `LLM_PROVIDER=sarvam` in the server environment.
- **Tamil everyday speech:** the rules know the spoken number forms (எம்பது, எழுவது, அறுபத்தஞ்சு), "வீட்டுக்காரர் போயிட்டாரு", "முழுகாம", "வேணாம்", "தினக்கூலி", spoken class ordinals (பன்னெண்டாவது படிக்கறா), and "நாப்பது சதவீதம்". The model prompt has the same glossary. Tests: `tests/parser.test.ts` ("Tamil everyday speech").
- **Privacy pages:** `src/menutext.ts` (AI page) and `src/uitext.ts` (privacy and terms). Contracts and Sarvam settings the owner must do: `docs/DATA_AGREEMENTS.md`.
