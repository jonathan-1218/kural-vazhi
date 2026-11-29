# Typography: calm, professional, three scripts

## Decision
**Inter (Latin) + Noto Sans Tamil + Noto Sans Devanagari**, two weights only: 400 and 600. All OFL-1.1, all `@fontsource` static woff2, one stack for every language (browser picks per glyph via unicode-range, so no per-language switch is needed; the current `--font`/`--display` split collapses into one family list).

Why: compared four pairings side by side (scratch page `/private/tmp/typo/cmp.html`, 16/18/22/30 px, light + dark).
- Inter + Noto: most neutral and consistent stroke contrast across scripts; digits (Aadhaar, phone, rupee) are crisp tabular-capable Inter. Noto Sans Tamil is the best-tested Tamil UI face (Android/Chrome default look), open counters, clear stacked marks. Noto Devanagari matches its colour.
- Hind Madurai + Hind: friendly, one family, but Hind Devanagari is 70 KB/weight and looks lighter and dated.
- Source Sans 3 + Anek Tamil: Anek Tamil is wide and slightly quirky; mismatched colour next to Devanagari.
- IBM Plex Sans + Catamaran: Plex is too technical/wide; Catamaran Tamil is small and thin at 16 px.
Rejected: Noto Serif Tamil / Tiro (serif reads formal-newspaper, poor on low-end screens at 16 px), Baloo/Mukta (too playful, the reason for this change).

## Packages (exact, all verified on npm, OFL-1.1)
```
npm i @fontsource/inter@5.3.0 @fontsource/noto-sans-tamil@5.3.0 @fontsource/noto-sans-devanagari@5.3.0
```
Remove `@fontsource/baloo-2`, `baloo-thambi-2`, `mukta`, `mukta-malar` and their imports in `src/main.tsx`.

Imports (subset files only; no `latin-ext`, no `vietnamese`):
```ts
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/noto-sans-tamil/tamil-400.css";
import "@fontsource/noto-sans-tamil/tamil-600.css";
import "@fontsource/noto-sans-devanagari/devanagari-400.css";
import "@fontsource/noto-sans-devanagari/devanagari-600.css";
```
Notes: the Noto packages also ship a ~10 KB `latin` file; do NOT import it (Inter covers Latin). Fontsource family names are `Inter`, `Noto Sans Tamil`, `Noto Sans Devanagari`. Tamil digits are not used; Latin digits come from Inter.

## Measured woff2 bytes (from node_modules)
| File | Bytes |
|---|---|
| inter latin 400 / 600 | 23,664 / 24,452 |
| noto-sans-tamil tamil 400 / 600 | 14,552 / 15,592 |
| noto-sans-devanagari devanagari 400 / 600 | 50,416 / 53,716 |
| **Total** | **182,392 (178 KB)** |
Under the 350 KB budget with ~170 KB headroom (room for a 500 weight or Inter italic if ever needed). Current Baloo+Mukta set is replaced, so the precache shrinks or stays similar. Make sure the PWA precache glob still matches `*.woff2`.

## CSS
```css
:root{
  --font:'Inter','Noto Sans Tamil','Noto Sans Devanagari',system-ui,-apple-system,'Segoe UI',Roboto,'Nirmala UI','Latha','Mangal',sans-serif;
  --display:var(--font);           /* same family; hierarchy via size/weight, not a second face */
}
html,body{font-family:var(--font);font-weight:400;font-synthesis:none;text-rendering:optimizeLegibility;-webkit-font-smoothing:antialiased}
```
- `font-synthesis:none` blocks faux bold/italic. Only 400 and 600 exist: map every existing 700/800 in `src/styles.css` to **600** (a global find/replace of `font-weight:700`/`800` to `600`; keep digits at 600 too).
- Fonts are listed in one stack on purpose: Inter has no Tamil/Devanagari glyphs, so the browser falls through per character. Do not add `lang`-specific stacks unless the stack is reordered.
- Optical size match: Inter's x-height is larger than Noto Tamil/Devanagari, so Indic text looks ~6% small at equal px.
Fix: bump Indic body/label/button sizes +1px (e.g. `html[lang=ta],html[lang=hi]{--t-body:clamp(17px,4.6vw,18px)}`) (verified visually: Tamil at 16 px reads smaller than Latin at 16 px; at 17-18 px it matches).
- Tamil/Devanagari line-height: never below **1.5** body, **1.4** buttons/labels, **1.35** display (stacked vowel signs and Devanagari matras clip below that, particularly `overflow:hidden` pills and buttons; use `min-height` + padding, never fixed `height`). Latin-only strings may stay 1.4.
- `letter-spacing:0` for Tamil and Devanagari always (tracking breaks conjunct shaping). Only Latin caps/labels may take +0.02em.
- Do not use `text-transform` (already off) or `font-variant-caps`.
- Minimum sizes: Tamil/Devanagari 16 px body, 14 px absolute floor for secondary text (prefer 15). Do not use weight 300 or lighter.

## Type scale
Existing tokens in `src/styles.css:9` keep their names; change values (clamp stays for small phones):
| Role | Size | Line-height | Weight | Tracking |
|---|---|---|---|---|
| caption / small secondary | 14-15 px (`--t-cap-xs`, new) | 1.5 | 400 | 0 |
| body (`--t-body`) | clamp(16px,4.4vw,17px) | 1.55 | 400 | 0 |
| label (`--t-label`) | clamp(16px,4.4vw,18px) | 1.45 | 600 | 0 (Latin +0.005em) |
| button (`--t-btn`) | clamp(17px,4.8vw,19px) | 1.4 | 600 | 0 |
| caption-sm (`--t-cap-sm`, spoken line) | clamp(20px,5.6vw,24px) | 1.5 | 600 | -0.005em Latin, 0 Indic |
| caption (`--t-cap`) | clamp(22px,6.4vw,28px) | 1.45 | 600 | -0.01em Latin, 0 Indic |
| display (`--t-xl`) | clamp(26px,7.4vw,32px) | 1.35 | 600 | -0.015em Latin, 0 Indic |
| digits (`--t-digit`) | clamp(28px,8vw,34px) | 1.3 | 600 | 0; `font-variant-numeric:tabular-nums` for Aadhaar/phone cells (Inter supports it) |
Indic bump: add +1 px to body/label/button on `lang=ta|hi`. Calm feel also needs: drop heavy `box-shadow:0 4px 0` offset "sticker" shadows and 4 px underlines (visual, not font, but they are the other source of "funky").

## Wordmark: குரல் வழி
- Font: Noto Sans Tamil **600**, `font-synthesis:none`.
- Size 22 px (mobile header) to 26 px (desktop), line-height 1.4, `letter-spacing:0` (Tamil), `white-space:nowrap`.
- Colour: `var(--fg)` (primary text) for the word; the logo glyph carries the accent colour. Do not colour the two words differently. Gap logo-to-text 10 px (existing).
- Latin companion "Kural Vazhi" (if shown): Inter 600, 13 px, +0.04em tracking, `var(--text-2)`, placed under or omitted. The wordmark must not change with UI language.
- Replace `.brand{font-family:var(--display);font-weight:800;font-size:24px}` with the above.
- The deck uses the identical spec at 40-56 px.

## PDF deck (`docs/deck/deck.html`, `build.mjs`)
Use the same three families so the PDF matches the app. `deck.html` already uses `@font-face` with `url("../../node_modules/@fontsource/.../files/*.woff2")` (the Baloo/Mukta pattern); keep that pattern, swap files, and Playwright embeds the subset into the PDF, so it renders the same on any machine (no system fonts needed):
```css
@font-face{font-family:"KV";font-weight:400;src:url(".../inter/files/inter-latin-400-normal.woff2") format("woff2");unicode-range:U+0000-00FF,U+2000-206F,U+20A0-20CF,U+2122,U+2190-21FF}
@font-face{font-family:"KV";font-weight:600;src:url(".../inter/files/inter-latin-600-normal.woff2") format("woff2");unicode-range:(same)}
@font-face{font-family:"KV";font-weight:400;src:url(".../noto-sans-tamil/files/noto-sans-tamil-tamil-400-normal.woff2") format("woff2");unicode-range:U+0B80-0BFF,U+200C-200D}
/* + tamil 600, devanagari 400/600 (unicode-range U+0900-097F,U+A8E0-A8FF) */
body{font-family:"KV",system-ui,sans-serif;font-synthesis:none}
```
Deck type: titles Inter 600 40-56 px / line-height 1.2 (Tamil/Hindi titles 1.4), body 400 20-24 px / 1.5. In `build.mjs`, `await page.evaluate(()=>document.fonts.ready)` before `page.pdf()` and enable `printBackground`. Weights 400 and 600 only; headings that are currently 700/800 become 600.

## Risks
- Inter vs Noto optical mismatch (mitigated by the +1 px Indic bump; check Tamil at 360 px width).
- Dropping to two weights: any leftover `font-weight:800` silently renders 600; sweep with `grep -n "font-weight:[78]00" src/styles.css`.
- Devanagari is the heavy file (50 KB x 2). If the budget tightens, ship Devanagari 400 only (use 600 via 400 -> avoid; faux bold is blocked, so prefer keeping both).
- `unicode-range` fallback: Tamil numerals/danda U+0964 live in the Devanagari subset (U+0900-097F covers it); rupee sign U+20B9 is in Inter latin (U+20A0-20CF).
- Not rendered on a real low-end Android; verify on device. Fontsource 5.3.x versions could be bumped by npm; pin exact versions.
- Scratch comparison page and screenshots live in `/private/tmp/typo/` (not committed).
