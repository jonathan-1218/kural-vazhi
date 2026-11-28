# QA functional sweep (tester #1)

Branch `overnight-polish`, build of 29 Nov. Harness: `tests/qa-functional.mjs` (Playwright, own `vite preview` on a random port, fake speechSynthesis, SpeechRecognition removed or faked). Full run is long (about 25 min, TTS minimum-read delays); use `ONLY="pwa|settings" node tests/qa-functional.mjs` to run a subset. Screenshots and raw JSON: `/private/tmp/qa1/` (`results.json`, `*.png`). No file under `src/` or `public/` was changed.

Every bug below was reproduced at least twice (harness run plus an independent debug script, or two harness runs).

**Totals: blockers 0, majors 1, minors 8.** Console: no `console.error`, no page error, no unhandled rejection in any scenario. Failed requests: none from the app (the only `ERR_ABORTED` entries are font preloads cancelled when the test closes its context).

## Bugs

### 1. MAJOR: taps on scheme cards (and Repeat / Back) are silently dropped while the app is speaking
- Steps: `/` -> mic -> answer Ravi, yes, 55, yes, farmer, 2, yes, low, Tamil Nadu. The five cards appear while "You may qualify for 5 schemes. Number 1..." is read aloud. Tap card 1 straight away.
- Expected: card highlights and the form step starts (or at least a visible response).
- Actual: nothing happens, no highlight, no message. After the app finishes reading (`typebox data-waiting=true`) the same tap works. With real TTS the reading takes 15 to 30 s, so a user who taps the card they want is ignored.
- Same cause: Repeat and Back in the tools bar do nothing while the app is speaking (type "Ravi", click Repeat 100 ms later: the question is spoken once, not twice; click Back while "Nice to meet you" is spoken: chip stays). The Yes/No and option buttons are only rendered after speech, so they are unaffected.
- Evidence: `/private/tmp/qa1/tap-during-speech-1.png`, `-2.png`; debug scripts `dbg4.mjs`, `dbg6.mjs` (both runs identical); harness `RES-TAP-SPEECH`.
- Suspect: `src/useKural.ts` `inject()` (about line 701) and `selectScheme()` (about line 756) return/ignore when `injectRef.current` is null (it is only set while waiting in `getInput`); `App.tsx` ignores the boolean (`Tools onRepeat/onBack`, `Schemes onPick`). Fix idea: tap = cancel speech then inject, or queue the pending tap.

### 2. MINOR: finished sheet shows dead controls
- Steps: complete any flow to the sheet. Type "hello" and press Send; tap Repeat; tap Back.
- Actual: all three do nothing (text stays in the box, no feedback). The flow has ended, but the type box and the Repeat/Back/Start over bar are still shown; "Start over" also appears twice (sheet button and tools bar).
- Evidence: `sheet-back-1.png`, `sheet-back-2.png`, `sheet-en.png`; harness `SHEET-BACK-DEAD`; `dbg5.mjs` run twice.
- Suspect: `App.tsx` renders `TypeBox` and `Tools` whenever `started`, including `phase === "done"`.

### 3. MINOR: any text is accepted as a name, including "I don't know", "skip", "x", emoji
- Steps: mic, answer name question with `I don't know` (also `skip`, `x`, `😀😀`).
- Actual: "Name: I don't know. Is that correct?"; on Yes it becomes the chip and is pre-filled on the printed form. `?!?!...` and `123456` are correctly rejected.
- Evidence: scenarios "I don't know as a name" and `dbg5.mjs`, both runs.
- Suspect: `src/parser.ts` `cleanName` / `parseNameAnswer` (about lines 567-591): no stop-word list for skip/idk phrases.

### 4. MINOR: age parsing edge cases
- `-5` is accepted as age 5; `12.5` as 13; `naan naalu patthu` (Tanglish "I am 40") as 4; `onnu rendu moonu` as 1. `0`, `150`, `200` are correctly rejected. `forty five`, Hindi digits `४५` and Tamil digits `௪௫` correctly give 45.
- Evidence: runs 3, 4 and 5 (same output each time).
- Suspect: `src/parser.ts` `parseAge` / `findAge` / `numberFromTokens` (sign and decimal not rejected; Tanglish tens words not combined).

### 5. MINOR: very long free-text occupation causes massive horizontal overflow
- Steps: mic, name Ravi Kumar, 55, then answer the work question with 3000 characters without spaces (`xxxx...`), finish to results.
- Actual: occupation chip is one unbreakable line; page `scrollWidth - clientWidth` = 27045 px at 360 px width (horizontal scroll across the whole page). A 5000-char name is rejected, so only the occupation path is affected.
- Evidence: `conv-long_input.png`; harness `LONG-OVERFLOW` in runs 3, 4, 5.
- Suspect: `src/styles.css` `.chip` (line 99) has no `overflow-wrap:anywhere` / `min-width:0`; free text enters via `jobText` shown in `Chips`.

### 6. MINOR: after two unparseable answers the question disappears from the screen
- Steps: reach the mobile question, send `98765`, then `abcdefghij`.
- Actual: first miss re-asks. After the second miss the caption becomes "That is okay. You can tap an answer, type, or tap the mic and speak whenever you are ready." and the question ("What is your mobile number?") is no longer on screen (only the form progress highlight remains). Same for the age question (`I don't know` twice). Typing a valid answer afterwards still works.
- Evidence: `form1.png`/`form2.png`, `dbg3.mjs` run twice.
- Suspect: `src/useKural.ts` `ask()` speaks `gentle2` without `needPrompt = true`, so `setCaption` keeps the soothing text. Could keep the question as a sub-caption.

### 7. MINOR: browser Back after a reload on a sub-view shows stale pages
- Steps: Settings -> Legal -> Privacy policy; reload (lands on home, correct); press browser Back.
- Actual: shows Legal, Back again shows Settings, from a fresh home screen (old history entries still carry `state.kv`).
- Evidence: `dbg5.mjs` twice; harness note.
- Suspect: `App.tsx` history effect (`replaceState(null)` only on the current entry).

### 8. MINOR: spoken and caption prompt says "Say 1, 2 or 3" while up to five cards are shown
- `askWhichForm` (en/ta/hi in `src/lang.ts` lines 152, 248 and Hindi equivalent). Typing 4 or 5 works (verified "5" selects card 5), the text is just misleading.

### 9. MINOR: "beta" badge not localised
- In Tamil and Hindi settings the trial-language rows and the beta notice say `beta` in English (`S.beta`, `src/lang.ts` line 185 only English).

## Verified OK
- Welcome in en/ta/hi at 360 and 1280: 4 core chips plus 3 trial chips, no horizontal overflow. Every chip (தமிழ், हिन्दी, Hinglish, English, తెలుగు, ಕನ್ನಡ, മലയാളം) starts a conversation; ta/hi chips switch `html lang` and caption to the right script; trial chips and Hinglish keep English prompts.
- Demo mode runs to the printable sheet in en, ta, hi; URL gets `?demo=1`.
- Mic: starts typed conversation when SpeechRecognition is missing (with notice); aria-label changes between "Tap to speak" and "Speaking... tap to interrupt".
- Trust card shows, dismisses, stays dismissed after reload.
- Settings gear and help button open distinct pages with content in all three languages.
- Theme light/dark changes body background (rgb(241,243,245) vs rgb(18,23,30)) and persists after reload; "Phone" (system) follows OS colour scheme. Text size normal/large/xl = 16/22/24 px, persists, no overflow on welcome, settings, chat or sheet at 360 or 1280, also in dark. Voice speed stored.
- Language switch inside settings (ta, hi, en, trial te) updates the whole UI; mid-conversation switch to Tamil re-asks in Tamil.
- My details shows saved name and age; Legal -> Privacy -> Terms, each Back lands on the right page (three Backs return to welcome in en/ta/hi).
- Delete my data: alertdialog, Keep focused first, Tab/Shift+Tab trapped, Esc closes, Keep keeps data, Delete empties profile (`{"profile":{}}`), lands on welcome, no Resume, still empty after reload. Theme/prefs/trust flags are intentionally left.
- History: browser Back/Forward through settings, legal, privacy; Back from help; settings round-trip mid-conversation keeps the question pending; reload on a sub-view lands on home.
- Conversations: farmer with land; tailor, street vendor, student, retired, unemployed, teacher, homemaker, daily worker, and "astronaut" (free text, shown as Astronaut) all reach 5 results max with why-lines ("Because: ..."); near-miss section appears (3 for the farmer, 2 for retired); empty and whitespace input ignored; punctuation-only name rejected; typed text is kept while the app is speaking; Tamil answer in an English session switches the UI to Tamil; Hindi and Tamil digits, "forty five" parse; ages 0, 150, 200 rejected.
- Results/form: tap or type a scheme name or number selects it (9 and 0 do not); mobile `98765`, `abcdefghij`, `987654321`, `00000000000`, `12345678901234` rejected, `9876543210` accepted with spaced read-back; sheet has rows, documents, apply line; Print calls `window.print` once; Share hidden without `navigator.share`, shown and calls `navigator.share` with scheme, documents and apply line when stubbed; Start over after done returns to welcome with sheet gone.
- Tools: Repeat re-speaks, Skip on land/state/income advances, Back undoes a skip and re-asks the same question, Back x10 stays on the name question, Start over mid-conversation clears chips; Resume after reload restores chips.
- Localised full flows (en/ta/hi at 360 XL dark, 1280 large light, 360 normal light) reach the sheet with labels in the right script, mobile number present, Print works, no overflow.
- PWA: service worker registers, page loads offline after first visit (fonts included), typed conversation works offline, offline notice appears and clears when back online; manifest valid (standalone, start_url `./`).
- Deep paths (`/settings`, `/foo/bar`) return the app shell (200); unknown `?lang=xx` does not break.

## Not covered
Real SpeechRecognition and real TTS timing (faked), full flows in Hinglish and trial languages beyond the first question, installability prompts, Safari/Firefox.
