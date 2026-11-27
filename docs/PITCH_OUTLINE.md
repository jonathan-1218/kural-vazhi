# Pitch deck outline

1. **Title**: Kural Vazhi (குரல் வழி). Speak, find your scheme, get a filled form. Theme: public infrastructure and civic services.
2. **Problem**: Eligible people miss schemes; information and forms are text-heavy, in unfamiliar language, and need an intermediary. Cost: lost benefits, queues, middlemen.
3. **Users**: Low-literacy and first-time smartphone users (farmers, elderly, widows, parents of students); assisted users at CSCs / panchayat offices and the volunteers who help them.
4. **How it works**: Speak one sentence → app reads back what it understood → asks only missing questions → shows matching schemes → pick one → form filled by voice with read-back → print / save PDF. Tap-to-correct, buttons and typing as fallbacks. Screenshots from `docs/screenshots/`.
5. **Demo**: 3-minute flow (see DEMO_SCRIPT.md).
6. **What it depends on**: Browser speech engines (Chrome SpeechRecognition; audio may go to the browser vendor's servers, so connectivity is needed for recognition); installed TTS voices for Tamil/Hindi; the scheme data source (currently 8 sample schemes in the repo); static hosting only, no keys, no backend.
7. **Why this design**: Zero cost, zero secrets, installable PWA, works offline for the shell, data stays on device, Aadhaar never asked.
8. **Honest limits**: Sample scheme data, not official. Safari/iOS recognition limited. Accuracy varies with accent, noise and device; Tamil/Hindi voices may be missing. Interruption is by tap, not voice. Beyond four core languages is beta. Real-device testing is still pending.
9. **Launch plan**: (1) Pilot with a CSC / panchayat helper in one district, measure completion rate and misrecognitions. (2) Replace sample data with real scheme rules from official sources (myScheme / ministry portals) with review by officials. (3) More languages and dialect phrases from pilot transcripts.
10. **Risks**: Wrong eligibility advice (mitigate: official data, "confirm at office" notice); privacy of speech sent by the browser; recognition failures in noise; dependence on browser vendor APIs changing; data staleness of schemes; trust of non-literate users.
11. **Ask / close**: Pilot partner, official data access, language reviewers.
