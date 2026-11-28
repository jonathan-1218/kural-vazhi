# QA #2: non-functional audit (accessibility, responsive, compat, performance, PWA, robustness, future-proofing)

Build under test: `overnight-polish`, `npm run build` then `vite preview --port 4191`, 29 Nov 2026.
Harness: `tests/qa-quality.mjs` (Playwright, axe-core 4.x from a scratch dir, not in package.json).
Run: `AXE=<path>/axe.min.js QA_OUT=<dir> node tests/qa-quality.mjs a11y kbd extras scale motion print resp compat perf pwa robust synth`.
Evidence (screenshots, PDFs, JSON) is in `E = /private/tmp/claude-501/-Users-jonathanjeshua--claude-spares-spare-ml0dK2/e1c2b510-6254-40d8-9d1e-d5b09f956297/scratchpad/qa/` (session scratch: copy it if you need it after a reboot).
Nothing under `src/` or `public/` was touched.

## Summary table

| # | Sev | Area | Finding | Where |
|---|-----|------|---------|-------|
| 1 | major | Demo | Demo mode only works once per page load: after Start over, Demo link types nothing | useKural.ts:653, App.tsx:81-95 |
| 2 | major | PWA | Service worker is network-first with no timeout: on a stalled ("lie-fi") connection a repeat visit shows nothing for 20 s+ although the shell is cached | sw.js:34-45 |
| 3 | major | Responsive | "Extra large" text + Tamil on the results screen: caption overflows the card, page scrolls sideways (380 px in 360 px) | styles.css:73-74, :235 |
| 4 | major | Responsive | 320 px wide: form screen mobile-number digits run past the card, `scrollWidth` 367 in 320 (fails WCAG 1.4.10 reflow) | styles.css:124, App.tsx `Digits` |
| 5 | major | Robustness | If TTS never fires `onend` (no voices, Brave, headless, some WebViews) typing is blocked 8-30 s per question, longer on the scheme read-out | speech.ts:200-222 |
| 6 | major | Responsive/a11y | Header title collides with Help/Settings at <=330 px and at 200 % zoom on a 360 px phone (180 css px): overlap and 9 px horizontal scroll | styles.css:35 |
| 7 | minor | a11y | Dark mode input placeholder contrast 3.47:1 (needs 4.5) | styles.css:144 |
| 8 | minor | a11y | Delete dialog: closing it drops focus to `<body>`, not the opener | components.tsx:259,275 |
| 9 | minor | a11y | Focus ring on Settings rows is clipped by `.list{overflow:hidden}` | styles.css:166 |
| 10 | minor | a11y | Privacy and Terms pages jump h1 -> h3 (axe heading-order, 12 hits) | components.tsx:251 |
| 11 | minor | a11y | JS smooth scroll to the finished sheet ignores `prefers-reduced-motion` | App.tsx:103 |
| 12 | minor | a11y | Splash animations not disabled under reduced motion (rule sets `white-space` instead of `animation:none`) | index.html:35 |
| 13 | minor | a11y | "I heard: ..." text is not in a live region (only the next caption is announced) | components.tsx `Stage` |
| 14 | minor | Robustness | `speechSynthesis.speak()` throwing, or a `SpeechRecognition` constructor throwing, kills or pollutes the flow | speech.ts:216, Listener |
| 15 | minor | UX | Changing language while the app awaits "Is that correct?" re-asks "What is your name?" | useKural.ts:706 |
| 16 | minor | Responsive | Landscape phone 740x360: hero is taller than the screen, Yes/No sit 210 px below the fold | styles.css:278 |
| 17 | minor | a11y | All type is px (0 `rem` in CSS): root font-size 200 % changes nothing; in-app XL tops out at +37 % | styles.css:10-12, :248 |
| 18 | minor | Future | Hard-coded `verified` dates (2026-11-27, 2026-11-23) never shown in the UI and nothing fails when they go stale | schemes.ts:16-18 |
| 19 | minor | Future | State model is a closed `"TN"|"other"` pair spread over 8+ places | types.ts:22,50; parser.ts:494; App.tsx:125; useKural.ts:403; matcher.ts:56 |
| 20 | minor | Future | `L3` is a closed `{en,ta,hi}` type: every new UI language is a compile error in every scheme, doc and the demo label | types.ts, schemes.ts, App.tsx:19 |
| 21 | nit | a11y/Responsive | Tamil "Start over" tool label touches the button edge at 320 px | styles.css `.tools button` |
| 22 | nit | Responsive | 200x200 viewport scrolls sideways by 5 px (below any real device) | n/a |
| 23 | nit | Performance | ~87 DOM nodes and 3 event listeners are retained per completed conversation | useKural.ts |
| 24 | nit | Performance | Splash stays 1.4 s although the app is ready in 0.1 s; English users download Tamil + Devanagari 600 fonts (70 KB) for the splash | index.html, main.tsx |
| 25 | nit | PWA | Manifest: SVG-only icon with combined `"any maskable"`, no `id`/`scope`/PNG 192/512 (Chrome still reports installable) | manifest.webmanifest |
| 26 | nit | Deps | `npm audit` (dev only): vite <=6.4.3 high, esbuild <=0.24.2 moderate; prod: 0 | package.json |
| 27 | nit | Hygiene | 14 unused exports, 2 unused imports, `noUnusedLocals` off, no CI workflow, `npm test` omits e2e | see section 6 |
| 28 | nit | a11y | Static "use Chrome or Edge" notice uses `role="alert"` (assertive) on every load | App.tsx Notice |

Counts: blocker 0, major 6, minor 14, nit 8.

What passed (reproduced, not assumed): axe-core found 0 violations of any impact on welcome, question, yes/no, options, form, results, sheet, settings, profile, help, legal and delete dialog in light and dark, en/ta/hi (only heading-order, #10). Exactly one `h1` on every screen. No icon-only button without an accessible name. 0 tap targets under 44 px and 0 text under 14 px on all 13 screens at 360x740. Focus ring is a solid 4 px `--text` outline, 15.1:1 (light) / 15.6:1 (dark) against the page, 5.4 to 7.5 against the hero. Dialog traps focus in both directions (9/9 Tab or Shift+Tab stayed inside), Esc closes. Enter and Space work on mic, Yes, dialog buttons; Enter submits the type box. No horizontal overflow on 360x740, 390x844, 412x915, 768x1024, 1024x768, 1280x800, 1920x1080 or 740x360 in en, ta, hi (the 3 x 8 grid, 24 combos). Print of the sheet is one clean A4 page in en/ta/hi (`E/print-*.pdf`, only `.paper` is printed). Reduced motion removes all running animations on the main screens. No layout shift (CLS 0 to 0.025). localStorage getter throwing, `setItem` quota error, speechSynthesis absent, SR start throwing, SR "service-not-allowed": the typed flow completes in all of them. Triple synchronous tap on Yes, on Send, and held Enter: exactly one step. Resize 360 -> 740x360 -> 1280 -> 320 -> 360 mid-question: no errors, no overflow (except #6). Offline reload, offline typed flow, offline Tamil, SW update (v4 -> v5 deleted old cache): all work. Chrome `Page.getInstallabilityErrors` is empty.

## 1. Accessibility

### Findings

**#7 Placeholder contrast in dark mode (minor).** Repro: dark scheme, tap the mic, inspect `.typebox input::placeholder`. Computed `rgb(117,117,117)` on `rgb(27,34,44)` = 3.47:1 (light mode 4.61:1, passes narrowly). axe does not test placeholders. Fix: `.typebox input::placeholder{color:var(--text-2)}`.

**#8 Focus is lost when the delete dialog closes (minor).** Repro: Settings, focus "Delete my data", Enter, Esc. `document.activeElement` is `<body>`; the opener was "Delete my data" (`E/kbd.json` dialog.focusReturnedTo). Cause: the `autoFocus` button (components.tsx:275) is focused during commit, before the effect at :259 reads `document.activeElement`, so `opener` is the Keep button itself, which is then unmounted. Fix: capture the opener in a `useRef` during render, or in `useLayoutEffect` before the autofocus, or pass the opener element in as a prop.

**#9 Focus ring clipped on Settings rows (minor).** Repro: Settings, Tab into any language or action row. Ring is 4 px + 3 px offset, rows fill `.list`, which has `overflow:hidden` (styles.css:166), so left and right edges of the ring are cut (`E/extras-settings-focus-ring-zoom.png`, `E/kbd.json` clippedBy `div.list`). All 13+4 rows affected. Fix: `outline-offset:-4px` for `.row:focus-visible`, or `overflow:clip` plus `overflow-clip-margin`.

**#10 Heading order on Privacy and Terms (minor).** Repro: Settings, Legal, Privacy. h1 "Privacy policy" is followed by `h3` sections (axe heading-order, moderate, 12 of 12 doc pages in 3 languages x 2 themes). Fix: render `DocSection` with `h2`.

**#11 Smooth scroll under reduced motion (minor).** Repro: `reducedMotion:"reduce"`, finish the flow; `scrollIntoView` is called with `{"behavior":"smooth","block":"start"}` (`E/extras.json`). CSS animations are off but this scroll is not. Fix: `behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"`.

**#12 Splash ignores reduced motion (minor).** Repro: `reducedMotion:"reduce"`, load `/`: 3 splash elements (`.sp-logo`, `.sp-name`, `.sp-sub`) still have a running `sp-pop` or `sp-rise` animation. The media rule at index.html:35 lists those selectors but sets `white-space:nowrap` rather than `animation:none`. Fix: replace the property.

**#13 Heard text not announced (minor).** Repro: fake recogniser returns "Ravi Kumar"; `.heard` ("I heard: ...") has no `aria-live`/`role=status` ancestor (`E/synth.json` heard.inLive false). The caption (`aria-live=polite`) does announce the next question, so the information arrives indirectly. Fix: put `.heard` inside the live caption wrapper or give it `role="status"`.

**#17 Fixed px typography (minor).** `grep -c rem src/styles.css` = 0. Setting `html{font-size:200%}` leaves body 16 px, caption 23.04 px, unchanged (`E/scale.json` baseFontPx vs rootFont200). On desktop browsers the user's default-font-size setting is ignored; Android Chrome's font scale was not tested. In-app "Extra large" raises body 16 -> 22 px (+37 %) and caption 23 -> 34 px, below 200 %. Browser zoom works (200 % zoom on desktop widths 640x400 and 320x200 had no overflow, see #6 for the phone case). Fix: express sizes in `rem` (`clamp(1rem,4.4vw,1.0625rem)`), keep the in-app toggle.

**#28 Persistent assertive notice (nit).** `Notice` defaults to `role="status"`, but the "use Chrome or Edge" notice is passed `role="alert"` and is present on every load in browsers without SpeechRecognition; screen readers interrupt for static text. Use `role="status"`.

### Keyboard and focus detail

Tab order is logical on every screen (`E/kbd.json`, `E/extras.json`): welcome = Help, Settings, Mic, trust "OK", languages, Demo; results = Help, Settings, Mic, 5 scheme cards, 6 chips, input, Send, Repeat, Back, Start over; sheet = Print, Start over, input, Send, tools. Visible focus on every stop (outline 4 px solid, never `none`). Ring contrast against its own parent background, light/dark: 7.53/5.40 on the hero buttons, 15.07/15.60 on the dock.

### Text scaling and zoom

In-app Extra large at 360 and 320 wide, en/ta/hi: clean except #3 (below) and the 5 px header touch (#6). Browser zoom emulation: 200 % on desktop (640x400) clean in en/ta/hi; 400 % on desktop (320x200) clean apart from the 5 px header touch; 200 % on a phone (180x370) fails (#6).

**#3 Extra large + Tamil, results screen (major).** Repro: `localStorage kv-prefs {"size":"xl"}`, `?lang=ta` at 360x740, run the demo answers to the "which form" question. The compact hero puts the 80 px mic beside the caption; "சொல்லுங்கள்." and "1," run to and past the right edge, `scrollWidth` 380 in 360 (`E/xl-ta-results-top.png`). Not seen in en or hi at XL. Fix: `overflow-wrap:anywhere` on `.stage.row .caption`, and when `[data-text="xl"]` stack the mic above the caption.

### Reduced motion and print

Reduced motion: 0 running animations on the main screen versus 1 (`kv-breathe`) without the preference (`E/motion.json`). Print: A4, 1 page, form rows, document checklist, "where to apply", sample-data footer, no UI chrome. Looked at `E/pt-ta-1.png`, `pt-en-1.png`, `pt-hi-1.png`.

## 2. Responsiveness

Grid run: 9 viewports (320x568, 360x740, 390x844, 412x915, 768x1024, 1024x768, 1280x800, 1920x1080, 740x360) x en/ta/hi x welcome/question/yes-no/options/form/results/sheet, with an automated check for horizontal scroll, elements outside the viewport, clipped overflow, ellipsis, text under 14 px, taps under 44 px, overlapping buttons, heading count. Screenshots `E/resp-<w>x<h>-<lang>-<state>.png` (+`-full.png`). Only 320x568 and 740x360 show issues.

**#4 Form screen at 320 px (major).** Repro: 320x568, any language, reach the form (answer the scheme choice, name known): the "Mobile number" card's 10 digit slots (`.digits span{width:24px}` x10 + gap) end at x=327, the dashes run out of the card edge and the page scrolls sideways (`scrollWidth` 367) (`E/resp-320-form-progress.png`, `E/resp.json` form entries for 320x568-en/ta/hi). Fix: `flex:1 1 0;min-width:0;width:auto` per digit, or `font-size`/`width` via `clamp()`.

**#6 Header collision at narrow width and zoom (major).** Repro A: 320x568 any language, `h1 "குரல் வழி"` overlaps the Help button by 5 px (`E/robust-resize-320x568.png`: the last glyph sits under the circle). Repro B: viewport 180x370 (a 360 px phone at 200 % zoom): title overlaps Help by 30 px and Settings by 56 px and the page is 189 px wide (`E/scale-en-zoom200-phone-180x370-welcome.png`). Cause: `.brand` is `white-space:nowrap` with no shrink or ellipsis. Fix: `.brand h1{min-width:0;overflow:hidden;text-overflow:ellipsis}` or hide the wordmark below ~340 px and keep the logo.

**#16 Landscape phone (minor).** 740x360 en and ta yes/no: hero bottom y=385/387 (taller than the 360 px screen), Yes button top y=570/607, type box y=687/724, document 868/932 px tall (`E/resp-landscape-en-yesno-top.png`). The user must scroll to answer. The `max-height:520px` rule only shrinks the mic. Fix: in that media query use the compact row hero.

**#21 Tamil "Start over" at 320 px (nit).** `E/resp-320x568-ta-form.png`: the third tool label "மீண்டும் தொடங்கு" wraps in a 90 px button and its last glyph touches the right edge. Fix: `overflow-wrap:anywhere` and 13 px horizontal padding.

**#22 Tiny viewport (nit).** 200x200 Tamil: 5 px sideways scroll ("மீண்டும் தொடங்கு"); 240x320 and 280x653 (Galaxy Fold folded) are clean.

Visual observations without defects: 1920x1080 and 1280x800 show a two-column card (hero left, dock right), nothing stretched, text 16 px+. 768x1024 single centred 600 px card with 24 px margin, readable. Tamil and Hindi strings wrap without clipping at 360 and above.

## 3. Browser compatibility

| Engine | Typed path (no SR, fake TTS) | Demo mode (ta) | Notes |
|---|---|---|---|
| Chromium 159 | pass, 11 answers, form complete | pass | no errors |
| WebKit 27.2 (Playwright) | pass, identical form rows | pass | Tamil/Devanagari fonts load; no errors |
| Firefox (Playwright firefox-1572) | NOT RUN | NOT RUN | installed but exits `Could not find profile folder` in this environment (same with `TMPDIR` in the scratch dir); not retried with the sandbox disabled |

With the real (not faked) `speechSynthesis` in headless Chromium and WebKit the typed flow stalled at the scheme read-out (> 40 s waiting at "Number 3: Kisan Credit Card ...", `E/compat.json` naturalTTS_noSR). That is finding #5, not a browser difference. Both report `hasSR:false`; the notice and typed path appear, no uncaught errors.

CSS features used: `:has()` (print rules, desktop two-column layout; both under media queries and the print rule has a plain `.app{display:block}` fallback), `clamp()` for all type sizes, `dvh` for `.app` min-height (no `vh` fallback: where unsupported the declaration is dropped and the card is simply as tall as its content), `inset` (build output lowers it: `dist` CSS has `top:0;right:0`; no fallback needed), `overflow:clip` on the desktop card, `color-mix`: not used. All seven supports checks return true in both engines. Older-browser risk is therefore low: `:has` needs Safari 15.4 / Chrome 105 / Firefox 121 for the desktop layout only; `clamp` needs Chrome 79 / Safari 13.1 (without it every `font-size:var(--t-*)` is invalid and text falls back to 16 px, still readable).

**#14 Throwing speech APIs (minor).** `speechSynthesis.speak` that throws synchronously ("synthesis-failed"): the flow dies on the first prompt, caption stays "Hello! I am Kural Vazhi", typebox never becomes ready (`E/robust.json` tts-speak-throws): `speak()` builds its `new Promise` around the call without try/catch (speech.ts:200-216) so the rejection propagates. A `SpeechRecognition` constructor that throws still lets the typed flow finish but raises 3 uncaught page errors. Fix: wrap `speak()` and `new SR()` in try/catch and resolve as "no voice".

## 4. Performance (Chromium, 360x740 mobile emulation, median of 3, vite preview serves gzip)

| Profile | FCP | LCP | DCL | load | app interactive (`button.mic`) | CLS | long tasks |
|---|---|---|---|---|---|---|---|
| none | 92 ms | 108 ms | 60 ms | 60 ms | 97 ms | 0 | 0 |
| CPU 4x | 260 ms | 260 ms | 197 ms | 199 ms | 290 ms | 0 | 1 x 61 ms (1 of 3 runs) |
| CPU 4x + slow 3G (500 kbit/s, 400 ms RTT) | 2.4 s | 3.2 s | 3.0 s | 4.7 s | 4.7 s | 0.003 | 0 |

(Tamil: same within 5 %: slow 3G load 4.9 s, CLS 0.025.) FCP is the inline splash, by design.

First load: 7 requests (8 in Tamil), 225 KB transferred (en), 240 KB (ta): HTML 2.1 KB, JS 98 KB, CSS 6.3 KB, fonts 119 KB (4 woff2). Whole `dist`: JS 321 KB raw / 97 KB gzip / 83 KB brotli; CSS 29 / 5.9 / 5.3 KB; woff2 fonts 14 to 54 KB each (already compressed); the legacy `.woff` copies are shipped but never requested by modern browsers (`E/perf.json`). Budget verdict: excellent for the target (a 3G phone interacts in under 5 s).

**#24 Splash and fonts (nit).** The app is interactive at 97 ms but the splash overlay stays until 1.4 s (700 ms minimum + 450 ms fade + font wait), and the splash text and Tamil wordmark make an English first load fetch Tamil 600 (16 KB) and Devanagari 600 (54 KB). It is `pointer-events:none`, so input is not blocked. Fix: skip the splash when `fonts.ready` already resolved and the page loaded under ~300 ms; subset the splash to the three words.

**#23 Memory (nit).** Six full typed conversations in one page, forced GC after each: heap 2.34 -> 3.85 -> 3.97 -> 4.04 -> 4.10 -> 4.25 -> 4.28 MB (about +0.09 MB per run after the first), DOM nodes 235 -> 670 (+87 per run), JS event listeners 171 -> 186 (+3 per run). Linear, so something per conversation is retained after Start over; irrelevant for a session of a few conversations.

## 5. PWA, offline and robustness

Manifest (`E/pwa.json`): name, short_name, start_url `./`, display standalone, theme and background `#E0B050`, one icon `icon.svg` sizes `any`, purpose `any maskable`. Chrome `getInstallabilityErrors`: none. The icon art is a full-bleed 512x512 square with the glyph inside the 80 % safe zone, so it genuinely works as maskable.

**#25 Manifest and icons (nit).** One SVG icon used for both purposes (the maskable spec wants a separate entry), no PNG 192/512, no `id`, no `scope`, no `screenshots`. `apple-touch-icon` also points at the SVG (iOS does not render SVG touch icons; not testable here, so unverified).

Service worker, tested on a copy of `dist/` served from port 4192 with the cache constant changed:
- First visit precaches 12 entries (shell, hashed JS/CSS, 6 woff2).
- Update flow: bumping `kural-vazhi-v4` to `v5` and `registration.update()` activates the new worker and deletes `v4` and a planted `kural-vazhi-v3`; only `v5` remains.
- Offline warm reload renders the app, shows the offline notice, the full typed flow completes offline (`E/pwa-offline.png`); `?lang=ta&x=1` also loads offline. Cold first visit offline fails (nothing cached), as expected.

**#2 Network-first with no timeout (major).** Repro: with the SW installed, make the origin accept connections but never answer (`stall` in the harness), open a new tab on the site: navigation times out at 20 s with nothing rendered, and the page is stuck loading (`E/pwa.json` lieFi). The fetch handler (sw.js:34-45) does `fetch(request).then(...).catch(cache)`: the cache is only used when the fetch rejects, never when it is slow. For the target audience (weak rural data) this is the common failure mode, and the reason to have a PWA. Fix: race the fetch against a ~3 s timer for navigations and fall back to the cache, or serve cache-first for hashed `/assets/*` and revalidate in the background.

Robustness matrix (`E/robust.json`, `E/synth.json`):

| Scenario | Result |
|---|---|
| localStorage getter throws `SecurityError` (cookies blocked) | typed flow completes, no errors |
| `setItem` throws `QuotaExceededError` | completes |
| App sets or reads cookies | none (`grep cookie src` empty) |
| `speechSynthesis` absent (`'speechSynthesis' in window` false) | completes (uses the timed fallback) |
| TTS present, zero voices, `speak()` never fires events | works but blocks typing, see #5 |
| `speechSynthesis.speak()` throws | flow dies, see #14 |
| SR `start()` throws `InvalidStateError` | completes |
| SR error `service-not-allowed` | clear "microphone blocked" notice with Try again, typing works |
| 3 synchronous clicks on Yes / on Send; Enter x3 | advances exactly one question, no duplicate chip |
| Language switch mid-question | page `lang` and prompts switch, chips kept ("பெயர் · Ravi Kumar"), step counter correct, flow resumes |
| Window resize 740x360, 1280x800, 320x568, 360x740 mid-conversation | no errors, no overflow (header touch at 320, #6) |
| 240x320, 280x653 | no overflow (200x200: #22) |

**#1 Demo mode second run (major).** Repro: open `/?lang=en`, tap "Demo mode (no mic)", wait for the form sheet (about 45 s with 120 ms fake TTS), tap "Start over", tap "Demo mode" again. The caption stays "What is your name?" and nothing is ever typed (40 s wait, en and ta). Cause: `startOver` (useKural.ts:653) does not clear `demoAnswers`, and `demoStep` in App.tsx stays at 11 after the first run; `demoAnswers.length` never returns to 0, so `setDemoStep(0)` at App.tsx:82 never fires and `demoAnswers[11]` is `undefined`. Judges who replay the demo will get a dead screen until they reload. Fix: reset `demoStep` in the Demo link handler (or `useEffect` on `k.demoAnswers` identity), and clear `demoAnswers` in `startOver`.

**#5 TTS that never ends (major).** Repro: replace `speechSynthesis` with `{speak(){}, cancel(){}, getVoices:()=>[], addEventListener(){}}` (what Chrome does with no installed voice, and what headless Chromium and WebKit did here with their real engines). Time from prompt to input accepted: name question 20.0 s, "is that right?" 8.3 s, age 10.4 s, confirm 8.4 s, work question 30.5 s (`E/synth.json` silentTtsWaitMsPerQuestion). During that time `inject()` refuses the text (the typebox has `data-waiting="false"`). Cause: the only safety net is a per-sentence timer of `max(4000, 200 ms x length)` (speech.ts:218-222) and prompts are 2 to 4 sentences. Fix: if the voice list is empty after the 1.2 s wait, treat it like "no voice" (the 2.5 s sleep path already used for non-English), and cap the total time of one prompt at about 6 s.

**#15 Language switch mid-confirmation (minor).** At "Name: Ravi Kumar. Is that correct?" switching to Tamil in Settings and returning asks "உங்கள் பெயர் என்ன?" again (`E/robust.json` langSwitch). When switched at the work question the same question is re-asked in the new language (correct). Fix: re-ask the pending confirmation instead of restarting the slot.

## 6. Future-proofing

- `npm audit --omit=dev`: 0 vulnerabilities. `npm audit` (all): 2 (esbuild <=0.24.2 moderate, dev-server cross-origin read; vite <=6.4.3 high), both dev-only and fixed by Vite 6+ (major).
- `npm outdated`: react and react-dom 18.3.1 -> 19.3.1, @types/react and -dom 18 -> 19, @vitejs/plugin-react 4.7.0 -> 6.3.0, typescript 5.9.3 -> 7.0.2, vite 5.4.21 -> 8.4.0. No `engines` field; Dockerfile builds on node 22, this machine runs 26.
- `knip`: unused files `docs/deck/build.mjs`, `docs/design/Components.jsx`, `public/sw.js` (registered at runtime, a false positive), `tests/pwa.mjs`; unused exports `Mic`, `Status`, `Logo`, `describeProfile`, `DEMO_SENTENCE`, `normalize`, `tokenize`, `fold`, `numberFromTokens`, `hasFacts`, `matchJob`, `OPTIONAL`, `ttsSupported`, `findVoice`. `depcheck`: clean (no unused or missing packages).
- TypeScript: `strict:true`, but `noUnusedLocals` off (with it on: unused `detectLanguage`, `parseDigits` imports at useKural.ts:7-8); `noUncheckedIndexedAccess` would raise 35 errors; 10 `any` / `eslint-disable` in src (mostly speech.ts, justified there). `tsc` covers `tests/*.ts` but not the `.mjs` e2e files.
- CI: no `.github`; `npm test` does not run `npm run e2e`.
- Env vars: none used (`import.meta.env`, `process.env` absent in `src`), `.env.example` says so and agrees.
- Birth-year age: `new Date().getFullYear()` (parser.ts:396), correct for any year; the regex `(19|20)\d\d` is fine until 2099. No hard-coded prices or amounts outside the scheme text.

**#18 Stale-by-design `verified` dates (minor).** `VERIFIED = "2026-11-27"` and `VERIFIED_YS = "2026-11-23"` (schemes.ts:16-18) are copied to every scheme but `scheme.verified` is read nowhere in the UI (`grep` shows only the type). Rupee amounts, ages and income limits will age silently; the sheet only says "sample data". Fix: show "checked on <date>" on the sheet and add a test that fails when a `verified` date is older than ~90 days.

**#19 Adding a state (minor).** The state is `"TN" | "other"` in `Profile`, `Scheme.state`, `parseState`, the chip and sheet label ternaries (`p.state === "TN" ? S.stateTN : S.stateOther`, App.tsx:125, :319), the state option buttons (useKural.ts:403), the matcher (matcher.ts:56), plus `stateTN` in each of three language packs. A second state is 8+ edits and UI that would mislabel it "Other state". Fix: `state?: StateCode` with a `STATES` table (`{code, names{en,ta,hi}, words[]}`) driving parser, buttons, labels, matcher.

**#20 Adding a language (minor).** `L3 = {en,ta,hi}` is used for every scheme name, benefit, apply text, document label; `UiLang` is the same triple; `DEMO_LABEL` and `DEMO_FLOW` are keyed by it (App.tsx:19, lang.ts:474). A fourth language breaks the build in roughly 17 documents + 25 schemes until all are translated; the 10 "beta" languages work only because they borrow English prompts. Fix: `Partial<Record<LangCode,string>>` with an `en` fallback helper, plus a test that reports missing translations per language.

### Observations from code that I did not reproduce

- `sw.js` bytes are identical across releases, so the install step (precache) never reruns after a deploy; new hashed assets are cached only when first fetched online and old ones are never evicted. Not measured.
- Dockerfile serves with stock `nginx:alpine`, which ships with gzip off: JS would be 321 KB instead of 97 KB. Only the vite preview server (which gzips) was tested.
- iOS Safari, real Android Chrome font scale, real screen readers (VoiceOver/TalkBack/NVDA) were not available; the a11y statements above are from axe, the accessibility tree, and keyboard tests.
