# Task: Implement the Kural Vazhi (குரல் வழி) UI redesign

Kural Vazhi is a voice-first PWA that helps low-literacy and first-time smartphone users find government schemes and fill forms by speaking. Languages: Tamil, Hindi, Hinglish, English (+ Telugu, Kannada, Malayalam as "trial languages"). It must feel premium, calm and trustworthy, and be usable by someone who cannot read well.

The design is finished. **Your job is to apply it to the existing app, not to redesign it.** Do not change behaviour, routes, data flow or the voice/STT/TTS logic. Re-skin and restructure markup only where the design requires it.

## Inputs I'm giving you
- `kural-vazhi.css`: production stylesheet (design tokens, light + dark themes, all components). Use the class names exactly as written.
- `Components.jsx`: reference React components that use those class names (Icon, Mic, Status, Stage, Top, Hero, Dock, Notice, YesNo, Options, Chips, Schemes, Digits, Sheet, Tools, TypeBox, Settings pieces: PageBar, Group, Row, SwitchRow, Segmented, ProfileCard, Points, DocSection, DeleteDialog, `useTheme`).
- Screenshots of every screen (Tamil light, English light, Tamil dark) at 360×740.

Start by reading both files fully, then map each existing screen/component in the repo to the matching reference component. Reuse the existing logic and swap in the new markup and classes. Show me the mapping before large edits.

## Hard constraints (do not break)
- Phone-first, designed at 360×740; must also work at 320 and up to tablet.
- Tap targets ≥ 56px. Body text ≥ 18px. Captions 26–30px. Never shrink text to make something fit; let it wrap or restack.
- Tamil/Devanagari: line-height ≥ 1.5, no letter-spacing, no uppercase transforms, no mid-word breaking (`word-break:keep-all` is already in the CSS for pills).
- Offline: no remote font or CDN dependency at runtime. Bundle Baloo Thambi 2 (display) and Mukta Malar (body) for Tamil, plus Baloo 2 / Mukta for Devanagari, as local `@font-face` woff2 (the `@fontsource/*` packages are fine), with Noto/system fallbacks, and precache them in the service worker.
- Icons are inline SVG only. No icon font, no emoji as UI.
- No text-only status: every state pairs an icon (and colour) with its label. Never convey state by colour alone.
- Respect `prefers-reduced-motion` (mic pulse and waveform stop).
- Printable result sheet: keep the white `.paper` and the `no-print` class on everything that must not print.
- Keep every existing accessible name, `aria-*`, `lang` attribute and focus order. Set `lang` per language.

## Design system in one paragraph
"Signboard" layout: a coloured `.hero` at the top whose colour *is* the app state (idle turmeric, listening brick red `.on`, speaking slate navy `.talk`, not-heard `.off`, success green `.ok`) over a `.dock` of outlined cards with hard-edge soft shadows. One giant mic (172px, 96px in the compact `.stage.row` layout) is always the primary action. Colours come only from CSS variables. Light is the default; dark is `[data-theme="dark"]`; `[data-theme="light"]` forces light. Follow `prefers-color-scheme` until the user chooses.

## Screens and states to cover
1. Welcome / language pick (+ trial languages, demo-mode link)
2. Speaking (app talking)
3. Listening (waveform, live transcript, type box)
4. Not heard (retry, type instead)
5. Confirm (big Yes/No, Repeat / Back / Start over)
6. Choices: who, income, land (big option buttons, numbered, voice-selectable)
7. Detail chips
8. Scheme results (numbered cards, selected state, sample-data notice)
9. Form filling (field list with status, digit entry)
10. Done / printable sheet
11. Notices (offline, error, info)
12. Tools / type box
13. Settings, 14. Profile, 15. Legal index, 16. Privacy policy, 17. Terms, 18. Delete-my-data confirm dialog

Settings must include a **Light / Dark / System** theme switch (`useTheme` persists the choice to `localStorage` and sets `data-theme` on the app root), plus language, voice speed, text size and the legal pages. The delete dialog uses `.scrim` / `.dialog` and must trap focus and return it on close.

## Known pitfalls we already fixed (don't regress them)
- Icon + label vertical alignment: icons are `flex:none`, labels use the tuned line-height; do not re-add custom per-component padding.
- Tamil labels overflowing pills and Yes/No buttons: Yes/No stack the icon above the label; status pills wrap whole words only.
- Mic glow ring must not overlap the caption or status; keep the margins in `.mic` / `.mic.sm`.
- Light artboards must stay light even when the OS is dark; that's what `[data-theme="light"]` is for.

## Process
1. Read the repo, list the screens/components you found, and propose the mapping. Wait for my OK only if something doesn't map cleanly.
2. Add the CSS and fonts; wire `useTheme`; then migrate screen by screen (start with Welcome, Listening, Confirm).
3. After each screen, run the app at 360×740 in Tamil *and* English, light *and* dark, and check against the screenshot. Fix overflow and alignment before moving on.
4. Don't add new dependencies beyond the font packages unless unavoidable.

## Definition of done
- Every screen/state above matches the screenshots in all four languages' longest strings, in light and dark.
- No horizontal scroll at 320px; no clipped or overlapping text; all tap targets ≥ 56px.
- Lighthouse accessibility ≥ 95; contrast ≥ 4.5:1 for text (3:1 for large UI) in both themes.
- Works fully offline after first load (fonts included); print preview of the result sheet is clean.
- Existing tests pass; add a small visual/e2e check (Playwright) for the main screens at 360×740 if the repo already has a test setup.
- Summarise what changed per screen, and anything you deliberately did not change.
