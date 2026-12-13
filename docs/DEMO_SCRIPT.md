# Demo script (finale: 30 s opening, 2 min mentor demo, jury close)

Draft Tamil lines below are working copy. **Have a Tamil speaker read them before the finale.** English glosses are in brackets.

## Phone setup (do the night before, repeat at 7:30 AM)

- Android, Chrome, the live site or the APK built from this branch. Tamil voice installed (Settings → Text-to-speech). Volume up. Quiet corner.
- Open Settings → Legal → "How AI is used": leave the AI helper **off** for the demo unless you deliberately want to show it. The app must work without it.
- Clear old data (Settings → delete my data) so the first visit is shown honestly. Use a fictional name, for example "Murugan". Never show a real Aadhaar, OTP or bank number.
- Keep a second phone or laptop on `?demo=1` as a **labelled recorded fallback** (it replays a scripted conversation and says so on screen). Say "this is a recording" if you use it.
- Wispr Flow was used by the team while *building* (dictating prompts and notes into the coding tool). It is not part of the app. At run time speech to text is Sarvam AI when the server has a key, otherwise the browser's own speech service; reading aloud uses the phone's voices.

## 30-second opening

"Many people qualify for help they never claim, because the information is written, in English, and spread over many offices. Kural Vazhi is a first-stop buddy that speaks Tamil. You tell it about your life, it tells you which schemes may fit, what to bring, and where to go. It never submits an application, and it never asks for Aadhaar, OTP or bank details. Let me hand you the phone."

## Two-minute mentor-led demo (Tamil, with English glosses)

| Time | Who | Say / do | What the mentor should see |
|---|---|---|---|
| 0:00 | Presenter | Open the app. Point at the typing option, then tap the big mic once. | Language tiles in their own scripts; a spoken intro; one tap starts voice. |
| 0:10 | **Mentor** (hand over the phone) | App asks "என்ன உதவி வேண்டும்?" [What help do you need?]. Mentor says: "நான் ஒரு விவசாயி, இரண்டு ஏக்கர் நிலத்தில் விவசாயம் செய்றேன்." [I'm a farmer, I farm two acres.] | "I heard…" line; chips for farmer and 2 acres appear from one sentence. |
| 0:35 | App | Asks: "அந்த நிலம் உங்கள் குடும்பத்துக்குச் சொந்தமா, குத்தகையா, இல்ல இரண்டுமா?" [Is that land owned by your family, leased, or both?] | One question only. |
| 0:40 | **Mentor** | "குத்தகைதான். எங்க குடும்பத்துக்குச் சொந்த நிலம் இல்லை." [Leased only. Our family owns no land.] | App says PM-KISAN needs land in the family's name, so it does not fit, and offers other schemes. PM-KISAN is **not** first. |
| 1:00 | **Mentor** (the live correction) | "ஒரு திருத்தம். எங்க குடும்பத்துக்குச் சொந்தமா ஒரு ஏக்கர் இருக்கு. இன்னொரு ஏக்கர் குத்தகை." [One correction. We own one acre; another acre is leased.] | App acknowledges both facts, re-ranks, PM-KISAN returns, and it names the one thing still to check (whose name is on the land record). Chip "நிலம் யாருடையது: சொந்தம் மற்றும் குத்தகை" appears and can be tapped to edit. |
| 1:25 | Presenter | Ask mid-flow: "என்ன documents வேணும்?" [What documents do I need?] | With several schemes on screen the app asks which one ("எந்தத் திட்டம்?"); name it ("பிஎம் கிசானுக்கு") and it answers from that scheme, then the pending question resumes. With one scheme it answers at once; before any scheme fits it says the papers depend on the scheme. |
| 1:40 | Presenter | Pick scheme 1. Say district, then mobile (or say "skip" to show print works without one). | Read-back; no phone number is required. |
| 1:55 | Presenter | Show the sheet: what you said, still to check, documents, where to apply, source and check date, fee note. Tap Print or Share and read the one-line note about what sharing sends. | Same state on screen, in speech and on paper. |

Mic-fail fallback (say it out loud, do not hide it): "The room is loud, so I'll type." Type the same sentences into the box; the same checklist appears. If recognition keeps failing for a whole turn, the app offers buttons (Own / Lease / Both / Not sure) for the ownership question.

Reverse check for curious mentors: say "இல்லை, நாங்க குத்தகை மட்டும்தான்" [No, we only lease] after the sheet appears and the list drops PM-KISAN again. Say "எனக்குத் தெரியாது, யார் பெயர்னு" [I don't know whose name] to show the result staying visibly uncertain ("Still to check").

## Jury close (45 seconds)

"What the mentor just did is the difference. A scheme finder that treats 'I farm two acres' as 'I own two acres' sends a tenant farmer to a counter with the wrong paper. Kural Vazhi asked one question, listened to a correction in Tamil, and changed its answer out loud. It runs with no key at all; with a key it understands messier speech but rules, not the AI, decide eligibility. Next step: a pilot with one Tamil Nadu service centre and one operator, measuring how many people arrive with the right documents. Those numbers are not measured yet."

### If asked "Why this over myScheme or Sarkari Saathi?"

"I can only compare what I have run. myScheme is the official directory: it lists schemes and eligibility and has a typed eligibility check; we use it as a source. I have not run the same voice task on Sarkari Saathi, so I won't claim we beat it. What I can show on this phone is a spoken Tamil correction that changed the ranking and the documents list, plus a sheet that carries its source date. See docs/COMPETITORS.md for what was documented versus tested."
