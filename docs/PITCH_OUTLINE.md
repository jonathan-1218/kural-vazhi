# Pitch outline (finale, 13 Dec 2026)

1. **Title**: Kural Vazhi (குரல் வழி). Speak in your language, find the schemes that fit you, leave with a filled help sheet.
2. **Problem**: Eligible people miss schemes because the information is text-heavy, often in English, and needs an intermediary. The cost is lost benefits, repeated trips and middlemen.
3. **Users**: Low-literacy and first-time smartphone users (farmers, elderly people, widows, parents of students, workers), and the helpers at CSCs and panchayat offices who fill forms for them. TODO: one sourced number for the market.
4. **How it works**: You speak one sentence, in Tamil, Hindi, English or a mix. The app takes every fact it can, asks only what is missing, and answers questions asked mid-flow ("what documents for PM Kisan?") from its data. It accepts corrections ("no, I am 50"), shows matches with "why you match" and "almost eligible", then fills a sheet by voice with read-back, ready to print or save as PDF.
5. **Trust in the data**: 106 schemes in 11 categories, each with an official source link, a check date and a confidence level. Nine are marked "needs verification", and the app tells the person to confirm those at the office. The data is never invented and never decided by an AI.
6. **The AI is optional and boxed in**: Without any key, the app runs on browser speech and its own multilingual rules (97% on a 69-sentence mixed-language eval). With a key, an LLM (Anthropic, Gemini or Sarvam) only turns messy speech into facts, phrases short replies, and explains schemes from the data it is given. Eligibility is always computed by our own rules. Every AI reply is checked: a strict format, only scheme names and numbers from our data, at most two sentences. Otherwise a fixed template is used.
7. **Speech upgrade path**: Browser speech is free. Sarvam (`saaras:v4` to hear, `bulbul:v3` to speak) is optional through our own server routes, so no key ever reaches the phone. Any failure falls back to the browser for the rest of the session.
8. **Privacy**: Aadhaar is never asked. Answers stay on the phone. Feedback is opt-in, stays on the phone, and is exported by the person only. The server logs no transcripts.
9. **Dependencies and what happens if they get costly or stop**:
   - Browser speech: free, vendor-controlled, may need internet. If it stops, typing and buttons still complete the flow.
   - Device voices: if none is installed, the app shows text and says so.
   - Optional LLM: paid per token at the provider's current rates. Without a key, or when the route returns an error, the app falls back to the rules.
   - Optional Sarvam: bulbul:v3 voices are listed at ₹30 per 10,000 characters (Sarvam pricing page, checked Dec 2026); check speech-to-text pricing before launch. If Sarvam fails, the app uses browser speech.
   - Hosting: static (GitHub Pages, Vercel or Render). Only the optional routes need Vercel.
10. **Delivery**: PWA (installable, works offline for the app shell), and an Android APK built with Capacitor.
11. **Honest limits**: Real-phone testing of the APK's speech, and native-speaker review of the Tamil and Hindi text, are still pending. Income is low, medium or high rather than exact limits. Only Tamil Nadu has state schemes.
12. **Launch plan**: Pilot with one CSC or panchayat helper in one district, run the user test plan (docs/USER_TEST_PLAN.md), add misheard phrases to the eval, then add the next state's schemes from official sources.
13. **Ask**: A pilot partner, official data access, and language reviewers.
