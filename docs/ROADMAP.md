# Roadmap: One India, one app

This is direction, not a promise. Unless a line says "built", it is not built.

## Built today

- Tamil, Hindi, Hinglish and English; 25 schemes; Tamil Nadu as the only state with its own schemes.
- Browser speech only: no keys, no backend.
- 6 of the 25 schemes were adapted from the Apache-2.0 Yojana Sahayak data set (github.com/Subh24ai/yojana-sahayak-assistant), rewritten in our own words with Tamil added. See `docs/SCHEMES.md`.

## Next

1. More states and languages. Add state-specific schemes and fully written Telugu, Kannada, Malayalam, Bengali, Marathi and others (they are listed today as beta with English prompts). Needs native-speaker review for every language.
2. Official state data. Exact income limits, required documents and application copies per state, instead of the typical lists and low/medium/high income used now.
3. Optional mobile-number sign-in, so a person can return to their answers on another device. Today everything stays on the device and there is no account.
4. Optional enhanced mode with API keys: Tamil, Hindi and pan-India speech models, AI understanding of free sentences, and natural voices. It would sit behind environment placeholders (see `.env.example`), with spending caps and a fallback to the built-in browser speech, so the app keeps working with no keys. Not built.

## Principles that stay

- A first-stop buddy: it never submits applications for the person.
- The keyless version must always work.
- Every scheme carries an official source and a check date.

## With an API key or a mobile number (planned, not built)

- **Document photo check:** a vision or OCR model reads photos of the papers a person has, ticks them off the one-trip list and says what is missing.
- **Reminder and nearest office:** send the one-trip plan by SMS or WhatsApp (opt-in, needs a mobile number) and show the nearest CSC or panchayat office on a map.
- **Any language, any state:** pan-India speech models plus each state's own document list and number of copies.
- Provider swaps for speech recognition, free-form understanding and natural voices are listed in `.env.example`.
