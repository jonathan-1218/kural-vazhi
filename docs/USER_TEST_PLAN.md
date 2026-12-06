# User test plan (real phones, real people)

Goal: find where real users get stuck, before the finale (13 Dec 2026), using 5 to 8 people.

## Who

- 2 or 3 Tamil speakers aged 50 or over (farmers, widows, retired workers), at least one with low literacy.
- 2 Hindi or Hinglish speakers.
- 1 helper role: a person who usually fills forms for others (CSC operator, volunteer, or relative).

## Setup

- Their own Android phone if possible, otherwise a test phone. Chrome, the live link, and their language chosen.
- Check first whether the phone has a Tamil or Hindi voice installed (Settings → Text-to-speech). Note it; do not install one for them.
- Quiet room for task 1, then normal background noise (TV, street) for task 3.
- Consent: explain the test in their language. Record **notes only**, no audio or video, unless they agree in writing. Never write down their real Aadhaar, phone number or address; ask them to use a made-up name and mobile number.

## Tasks (say them, do not show them)

1. "Find out which schemes might help you." Let them start from the welcome screen without help.
2. "Ask the app what documents you need for one of them." (Tests questions asked mid-flow.)
3. "Tell it your age again, but a different number." (Tests corrections.)
4. "Fill the form for that scheme and save it." (Tests read-back, digits and printing.)
5. Optional: switch language half-way (Tamil to English, or Hindi to Tamil).

## What to note for each task

| Measure | How |
|---|---|
| Finished without help? | yes / with a hint / no |
| Time | minutes from start of task |
| Misheard answers | write the text shown under "heard", exactly |
| Retries and fallbacks | how often they tapped, typed or repeated |
| Confusion | what they said or did when unsure |
| Trust | did they believe the result? did they understand "confirm at the office"? |

After the session, ask: "Would you use this again? Would you tell a neighbour?" and "What was hardest?"

## Using the results

- Every misheard text becomes a row in `tests/corpus.test.ts` or `scripts/eval.ts` (see TESTING.md), then fix the parser.
- If a person agrees, turn on **Settings → Feedback** on their phone and export the JSON at the end. It is stored only on that phone, and phone-number-like digits are masked.
- Record findings in a short table: problem, how many people hit it, fix, status.

## Pass bar for the finale demo

- At least 4 of 6 people finish task 1 without help.
- No person is shown a scheme with wrong facts. Any doubt about a fact means the scheme is marked `needsVerification`.
