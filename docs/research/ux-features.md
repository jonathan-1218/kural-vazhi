# Kural Vazhi: UX feature research and gap analysis

Branch `overnight-polish`. Part 1 was written before reading the app. Part 2 comes from reading `src/App.tsx`, `components.tsx`, `useKural.ts`, `styles.css`, `sw.js`, and driving the built app with Playwright at 360x740 and 1280x800 in `?lang=en` and `?lang=ta`. In the automated run, speech recognition was removed to simulate a no-mic browser, so the live listening state was not exercised.

## 1. Generic checklist (what a voice-first civic helper needs)

E = essential, N = nice-to-have.

**Sources.** WCAG 2.2: [what's new](https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/), [Target Size (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html). GOV.UK: [Question pages](https://design-system.service.gov.uk/patterns/question-pages), [Check answers](https://design-system.service.gov.uk/patterns/check-answers), [Validation](https://design-system.service.gov.uk/patterns/validation), [Error summary](https://design-system.service.gov.uk/components/error-summary). Low-literacy and voice: [Microsoft Research text-free UIs](https://www.microsoft.com/en-us/research/project/uis-low-literate-users/), [voice vs form for Indian public services (HCINLP 2025)](https://preview.aclanthology.org/ingest-emnlp/2025.hcinlp-1.6.pdf), [CIS India voice design brief](https://voice.cis-india.org/docs/MozVoice_DesignBrief_02.pdf), [VideoKheti with Digital Green](https://www.academia.edu/77693713/VideoKheti). Benefits finder: [myScheme](https://www.myscheme.gov.in/about), a yes/no-style eligibility check across schemes.

Not verified (my searches returned nothing usable): Google Pay India, Kormo, Khan Academy Kids and IDEO specifics. Items below drawn from general PWA and mobile conventions rather than a fetched page are marked (conv.).

| Area | Feature | E/N | Source / note |
|---|---|---|---|
| Onboarding | One-screen "what this is, what it will ask, what it never asks" (no Aadhaar, bank, OTP) | E | GOV.UK question-page pattern; trust research (HCINLP) |
| Onboarding | Consent for mic and local storage, in plain words, before the browser prompt | E | HCINLP 2025 on trust; (conv.) pre-permission "priming" |
| Language | Language picker first, native-script names, switchable at any time | E | MS Research text-free UI |
| Language | Language fallback when a voice is not installed | E | (conv.) |
| Mic | Permission-denied state with how to fix, plus typed fallback | E | (conv.) |
| Mic | Mic-unavailable / unsupported browser state with typed fallback | E | (conv.) |
| Voice states | Listening, thinking, speaking each distinct by colour AND icon AND label | E | WCAG 1.4.1 use of colour |
| Voice states | Live transcript ("I heard: ...") so users can verify | E | Voice-first trust research |
| Voice states | Stop/interrupt speech, tap mic to barge in | E | (conv.) |
| Controls | Repeat, back, start over, skip (optional questions), "I don't know" | E | GOV.UK question pages: back link on every question |
| Controls | Undo last answer | N | (conv.) |
| Progress | "Question 3 of 6" or a bar | E | GOV.UK; text-free UI research |
| Edit | Edit any answer from a summary, without restarting | E | GOV.UK check answers |
| Results | List of matches with benefit in one line | E | myScheme |
| Results | Detail page: why you match, documents, where to apply, steps | E | myScheme scheme page |
| Results | Near misses with the exact reason and what would change it | N (differentiator) | GOV.UK "cannot use the service" vs fix-it errors |
| Results | Official link and "last verified" date per scheme | E | trust; avoids stale data |
| Output | Print / save as PDF | E | (conv.) |
| Output | Share (Web Share API, WhatsApp) | N | (conv.) |
| Output | Read the sheet aloud | N | MS Research: audio for low literacy |
| Settings | Text size, voice speed, theme, language | E | WCAG 1.4.4 |
| Data | "My data" screen with exactly what is stored | E | HCINLP trust; DPDP-style transparency |
| Data | Delete all data with confirmation | E | same |
| Help | How it works, example phrases, "what can I say" | E | MS Research |
| Help | Feedback / report wrong info | N | (conv.) |
| Errors | Friendly error, no jargon, tells what to do next | E | GOV.UK validation, error summary |
| Errors | Offline banner and offline-capable shell | E | (conv.) PWA |
| Empty | No matches state with next steps (nearest office, helpline) | E | GOV.UK |
| PWA | Manifest, icon, service worker | E | (conv.) |
| PWA | In-app install prompt (beforeinstallprompt, iOS hint) | N | (conv.) |
| PWA | Update-available toast | N | (conv.) |
| A11y | Targets at least 24x24 CSS px (44 recommended) | E | [WCAG 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) |
| A11y | Focus never fully hidden by sticky UI | E | WCAG 2.4.11 |
| A11y | Text scales to 200 percent, no horizontal scroll at 320px | E | WCAG 1.4.4, 1.4.10 |
| A11y | Contrast 4.5:1 text, 3:1 UI | E | WCAG 1.4.3, 1.4.11 |
| A11y | Names for all controls, live region for status, one h1 and landmarks | E | WCAG 4.1.2, 1.3.1 |
| A11y | Reduced motion honoured | E | WCAG 2.3.3 |
| A11y | Focus moves to new content on step change | E | WCAG 2.4.3 |
| Navigation | Keyboard operable, visible focus, logical order | E | WCAG 2.1.1, 2.4.7 |
| Navigation | Browser/hardware back moves one step, not off the site | E | (conv.) Android PWA behaviour |

## 2. What Kural Vazhi already has

| Area | Status | Where |
|---|---|---|
| Language picker first, native names, core vs "trial" languages, switch in Settings | Have | `.langs` in App.tsx, Settings > Language |
| Voice states with colour + icon + label (Speaking, Listening, Tap to retry, Tap to start) | Have | `Stage`, `Mic`, `statusLabel` |
| "I heard: ..." line and interim transcript | Have | `Stage heard=`, `interim` |
| Typed fallback box when no mic or mic blocked | Have | `TypeBox`, `buttonsOnly`, `notice` |
| Repeat, Back, Start over | Have | `Tools` nav |
| Voice commands repeat/stop/back | Have | `parser.ts` Command |
| Yes/No big buttons and option buttons | Have | `YesNo`, `Options` |
| Edit answer via chips | Have | `Chips` ("tap to correct") |
| Results list, selected scheme, near misses with reason | Have | `Schemes`, `nearMiss` |
| Help sheet: documents, where to apply, print/PDF | Have | `Sheet`, `window.print()` |
| Form progress bar (3 fields) | Have | `.progress` |
| Settings: theme, language, voice speed, text size (3 steps) | Have | Settings view |
| Profile page, delete data with confirm dialog (alertdialog) | Have | `profile`, `DeleteDialog` |
| Privacy and Terms pages | Have | `legal` view |
| Resume saved session | Have | `k.resume` |
| Demo mode (no mic) | Have | `DemoLink` |
| Dark mode, reduced motion, print stylesheet | Have | styles.css |
| Offline shell, manifest, SW precaching fonts | Have | `sw.js` |
| Tap targets: no control under 44px in my Playwright audit, no horizontal scroll at 360 or 1280, no unlabelled buttons | Have | audit |

## 3. Gaps (prioritised)

Observed in the live run: no `<h1>` on any screen; browser Back leaves the site (history is never pushed, only `useState`); the welcome DOM carries a hidden-looking "Loading... / ஏற்றுகிறது…" string; the 360px welcome shows the language grid below the fold on short phones.

Effort S/M/L. Risk to existing behaviour: Lo/Med/Hi. **Top 10 are marked with a number.**

| # | Gap | Why it matters | Touches | Effort | Risk |
|---|---|---|---|---|---|
| **1** | **Browser/hardware Back is not wired.** Android Back from Settings, Profile or mid-conversation exits the PWA or leaves the site. Push a history entry on `setView` and on phase change; handle `popstate` to call `setView(PARENT[view])` or `inject("back")`. | Judges will press Back on a phone within seconds; leaving the app reads as broken. | `App.tsx` view state, `useEffect` popstate | M | Med (demo URL `?demo=1` replaceState, resume) |
| **2** | **No first-run trust/consent screen.** Welcome goes straight to language and mic. Add one card above the language grid: "I ask name, age, work. I never ask Aadhaar, bank or OTP. Nothing leaves your phone except voice to your browser's speech service." with an OK/"Start" button. | Core to the positioning and to civic trust; judges grade on privacy and honesty. | `App.tsx` `!started` block, `UI_TEXT` (3 languages) | S | Lo |
| **3** | **Mic permission-denied and unsupported states are one generic notice.** Distinguish: blocked (show "Tap the lock icon, allow microphone, then Try again" + Try again button), unsupported browser (Chrome hint, already partly in `networkIssue`), no voice installed. | The first thing that fails on a judge's laptop or Brave. | `useKural.ts` error handling, `Notice` with action button (`.notice button` style already exists) | M | Med |
| **4** | **Step progress for the whole interview is missing** (only the 3-field form has one). Add "Step 2 of 5" or a thin bar under the hero, derived from missing slots. | Tells low-literacy users how long it takes; GOV.UK and MS research both show it reduces drop-off. | `Stage` / `Hero`, `useKural` slot list (`nextQuestion`) | M | Lo |
| **5** | **Semantic structure: no `<h1>`, no `<h2>` on the hero caption, focus is not moved on step change.** Make the app name or caption an h1 (sr-only if needed), the sheet title an h2, and `focus()` the sheet heading when phase becomes `done`. | WCAG 1.3.1, 2.4.3; screen-reader judges will notice instantly. | `Top`, `Stage`, `Sheet` | S | Lo |
| **6** | **Help / "How it works / what can I say"** is absent. Add a Settings row and a `?` icon button in `Top` opening a page with 3 example sentences per language and the 4 steps. | Cheapest answer to "I do not know what to say"; doubles as demo script. | `View` union (add `help`), `Top`, `UI_TEXT` | M | Lo |
| **7** | **Offline and online state is silent.** SW caches the shell, but the user never learns that voice needs a network. Add `navigator.onLine` listener showing the existing `Notice calm` ("You are offline. Typing works, voice may not.") | Judges test airplane mode. | `App.tsx` `Dock`, `Notice` | S | Lo |
| **8** | **Share / save the help sheet.** Only Print/PDF exists. Add a "Share" button using `navigator.share` with scheme name, documents and where to apply as text; hide where unsupported (desktop falls back to copy). | People forward to a family member on WhatsApp; no accounts or backend needed. | `Sheet` actions row, `.big.go` | S | Lo |
| **9** | **Results "why you match" is missing from the card.** Near-miss gets a reason; the matched scheme card only shows name and benefit. Add one line "Because: farmer, age 42, income low" built from the profile. | Explainability is the differentiator; matches the deck story. | `Schemes` items, `matcher.ts` output | M | Med |
| **10** | **"I don't know / skip" for optional questions** (land, income, state). Only Repeat/Back exist. Add a Skip button in `Options`/`Tools` when the current slot is optional. | Avoids people being stuck, and respects "ask only if needed". | `Tools`, `useKural` (inject "skip") | M | Med (parser) |
| 11 | Install prompt: handle `beforeinstallprompt` and show "Add to home screen" in Settings; iOS hint text. | Polish, shows PWA maturity. | Settings Group | S | Lo |
| 12 | Text-size test at 200 percent (browser zoom) and a 320px width check: only `data-text` steps exist (normal/large/xl). Verify no clipping in Tamil at xl. | WCAG 1.4.4 / 1.4.10 claim. | `styles.css` | S | Lo |
| 13 | Read the help sheet aloud ("Listen") using existing `speech.ts`. | Low-literacy users; strongly fits product. | `Sheet`, `speech.ts` | S | Lo |
| 14 | Feedback line: "Wrong? Tell us" mailto or GitHub issue link on the sheet and in Help. | Trust, honest data caveats (`sampleNote` already exists). | `Sheet` footer | S | Lo |
| 15 | Per-scheme official link and "last checked" date in the detail sheet, plus no-match empty state (nearest CSC/e-Seva, helpline). | Keeps the "access, not secret data" promise; avoids dead ends. | `schemes.ts` data, `Sheet` | M | Lo |
| 16 | Confirm the Settings "My data" screen shows exactly what is stored (keys and values, not only chips) and when it was saved. | Transparency. | `profile` view | S | Lo |
| 17 | Update-available toast when a new SW takes over. | Prevents stale demo build. | `main.tsx` | S | Med |
| 18 | Keyboard: a skip link and an explicit focus order test for the dock (mic, options, tools, typebox). Focus style already exists (`outline:4px`). | WCAG 2.4.1, 2.4.3. | `index.html`, `Shell` | S | Lo |
| 19 | Remove the "Loading... / ஏற்றுகிறது…" string from DOM text once React mounts (it appears in `innerText` at start; verify it is visually hidden). | Looks unfinished if it flashes. | `index.html` | S | Lo |
| 20 | Tap-to-undo toast after an edit or a wrong parse ("Changed age to 42. Undo"). `undoLast()` exists in `useKural`. | Reduces fear of error. | `useKural`, `Notice` | M | Med |

## 4. Suggested order (the top 10, as a build list)

1. Back-button history (1) with a regression check of demo and resume.
2. Trust card on first screen (2).
3. h1/h2 and focus management (5), as it is small and safe.
4. Offline notice (7).
5. Mic-denied / unsupported guided states (3).
6. Interview step progress (4).
7. Share button (8).
8. Help page (6).
9. Why-you-match line (9).
10. Skip for optional questions (10).

Items 2, 5, 7, 8 are safe to ship first; 1, 3, 9, 10 touch behaviour and should get a test each in `tests/`.

## 5. Out of scope (per brief)

Accounts, backend, paid APIs, push notifications, analytics, any submission or Aadhaar/bank/OTP flow.
