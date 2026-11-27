# Demo script (3:00)

Setup: Chrome on Android, Tamil selected, Tamil voice data installed, quiet room first. **The hackathon wants a voice-first tool, so record with your real voice.** Backup only: `?demo=1` plays the whole conversation in the typed box if the mic misbehaves. Record screen + audio. YouTube public or unlisted, 3 minutes or less (Vimeo and Drive links are rejected).

| Time | Scene | Say / do |
|---|---|---|
| 0:00–0:20 | **Hook** | "Many people in India qualify for schemes they never claim, because forms are in text and apps assume you can read. This is Kural Vazhi: you speak, it listens, it fills the form." Show the welcome screen (big mic, Tamil). |
| 0:20–1:10 | **Voice flow in Tamil** | Tap தமிழ். App greets and asks your name: say it, confirm. It asks your age: say "அம்பத்தஞ்சு", confirm. It reads out the work options (farmer, worker, shop, teacher...) and asks for yours: say the demo sentence: "எனக்கு 2 ஏக்கர் நிலம் இருக்கு, பொண்ணு 10th படிக்கிறா, வருமானம் கம்மி". It asks only what is still missing (the state: "தமிழ்நாடு"). Point out: one sentence filled four details, and any other work (say "potter") would also be accepted. |
| 1:10–1:35 | **Noise / misheard recovery** (deliberate) | At the next question, play background noise or mumble. App says it could not hear clearly and asks again. Then give a wrong number, show the read-back, say "இல்லை", and correct it. Message: it never silently guesses. |
| 1:35–1:55 | **Tap to correct** | Results appear (spoken top 3). Tap the "வயது 55" chip, change it; the list updates. Then say "1" to pick PM-KISAN. |
| 1:55–2:25 | **Form read-back** | Name, district, mobile by voice. After each, app reads it back (mobile digit by digit); confirm. |
| 2:25–2:45 | **Print to PDF** | Form sheet appears with a document checklist. Tap "அச்சிடு / PDF சேமி", save as PDF. |
| 2:45–3:00 | **Close: sample vs real** | "Real: the voice loop, the multilingual parser, read-back, noise handling, offline-capable PWA, no keys, no backend, data stays on device. Sample: the 8 schemes and rules are illustrative, not official. Next: pilot with a CSC / panchayat helper and official scheme data." |

Tips: let each caption finish before speaking (the app will not listen while it talks). If recognition fails live, type into the box or use `?demo=1`; say so honestly.
