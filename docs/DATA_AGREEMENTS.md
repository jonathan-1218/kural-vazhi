# Data protection with outside services

What the app sends, to whom, and what must be in place before a public launch. Checked 8 Dec 2026 against Sarvam's public pages. Sarvam's terms can change, so re-check before you rely on this.

## What leaves the phone

| Service | When | What is sent | Route |
|---|---|---|---|
| Sarvam speech to text (saaras:v4) | Voice build (APK, or web with `VITE_SPEECH_ENGINE=sarvam`) | The recording of one answer | phone → our `/api/stt` → Sarvam |
| Sarvam chat (sarvam-105b-conversations) | Only if `LLM_PROVIDER=sarvam` is set on the server | The words said, the facts already known (e.g. age), scheme names | phone → our `/api/turn` → Sarvam |
| Sarvam speech (bulbul:v3) | Only if the phone has no voice for the language | The sentence to be read aloud | phone → our `/api/tts` → Sarvam |
| Browser speech service | Web build without Sarvam | The recording (Chrome sends it to Google) | browser → Google |

Our server logs nothing from these requests (checked in `api/*.ts`). Saved answers and help sheets stay in the phone's storage and are never uploaded.

## What Sarvam's public pages say (the risk)

- **Training:** the privacy policy (sarvam.ai/privacy-policy) says content, including inputs, may be used to train and improve models **unless you opt out** in account settings or by writing to privacy@sarvam.ai.
- **Retention:** per the data-retention docs, data is kept **indefinitely until a workspace Owner sets a period**. "No retention (0 days)" is offered for Model APIs, under Settings, Workspace, Data policy. It is not retroactive.
- **Residency and tenants:** the Trust Center says data stays in India and is not shared across tenants.

## Do before a public launch (only the account Owner can)

1. In the Sarvam workspace: Settings, Workspace, Data policy, set Model APIs to **No retention**. Confirm that speech-to-text is covered by "Model APIs".
2. Opt out of training in account settings, or email privacy@sarvam.ai. Keep the reply.
3. Ask Sarvam for a **written data-processing agreement / NDA** that covers: confidentiality, no training on our data, zero retention, deletion on request, breach notice, India-only processing. Their trust centre or sales contact handles this. Nobody here can sign it for you.
4. Do the same for any other provider switched on (Anthropic, Google), or leave them off.
5. Until all of this is in writing, the app calls itself a prototype, in the AI page. Do not claim "agreements are in place" anywhere (deck, store listing, app) before they are.

## Draft clauses to give a lawyer (not legal advice)

- Provider processes personal data only on our written instructions and only to return the result.
- No use of inputs or outputs to train, fine-tune or evaluate any model.
- Zero retention: nothing stored after the response is returned. Any logs hold no audio or text.
- Data stays in India. Sub-processors listed and approved.
- Confidentiality binds the provider and its staff, during and after the term.
- Deletion within a stated number of days on request. Breach notice within 72 hours.
- India's DPDP Act 2023 applies. The people using this app are often elderly or low-income, so consent text must be in their language (the app does this).
