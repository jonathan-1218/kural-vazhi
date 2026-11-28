# Competitors and how Kural Vazhi differs

Sources were read on 29 Nov 2026. Claims about other products come from their own pages; where a page was silent we say "not stated".

| Product | What it does (from its own page) | Languages | Voice | Needs servers / keys |
|---|---|---|---|---|
| **myScheme** (myscheme.gov.in, official) | One-stop search of central and state schemes; enter demographic, income and social category, get schemes you may be eligible for; pages list eligibility, benefits, application steps, documents. Has an assistant and a Voice Bot. | Website and assistant offer English and Hindi; its page says voice input in other languages may be transcribed into English or Hindi. | Yes (Voice Bot, 4500+ schemes per the launch post) | Government servers |
| **Jan-Sahayak** (IndiaAI AIKosh use case) | Voice-first assistant for public services, aimed at persons with disabilities and low digital literacy; integrates with government databases and portals; step-by-step guidance. | "Multiple languages", not listed | Yes | Yes (sovereign cloud platform, not a public app to try) |
| **Jan-Sahayak, Haryana** | State app: register with name, mobile number and OTP. | Not stated | Not stated | Yes, login with OTP |
| **Namma Arasu** (Tamil Nadu e-Governance Agency, WhatsApp chatbot) | AI-enabled WhatsApp chatbot for Tamil Nadu services such as certificates and bills. | Tamil and English per the state announcement (not re-verified) | Chat | WhatsApp and state servers |
| **Yojana Sahayak** (open source, GitHub Subh24ai) | Offline Hindi, Hinglish and English voice assistant; 25 curated schemes; asks you to describe yourself and ranks schemes; Whisper speech recognition, FAISS search, CLI and MCP server. | Hindi, Hinglish, English | Yes, offline | Install Python, models on your computer; not a phone web app |
| **BHASHINI** | Government translation and speech platform (APIs). Infrastructure others build on, not a scheme finder. | Many Indian languages | Yes | API onboarding |

## What Kural Vazhi does today

- Asks name, age, work, then land, income and state only if missing, by voice, one question at a time.
- Tamil, Hindi, English and Hinglish, including Roman-letter Tamil ("onnu, rendu, moonu"), spelling slips, Tamil fused numbers (அம்பத்தஞ்சு) and numbers written in the other script.
- Matches 25 sourced schemes (23 central, 2 Tamil Nadu) and, uniquely, **explains near misses** ("you are not eligible for X because the age limit is 18 to 40").
- Prints a **pre-filled help sheet**: documents to bring and where to apply, so the first trip to the office is the only trip.
- Never asks for Aadhaar, bank details or OTP. Never submits anything.
- Runs with **no key and no server**: Chrome's built-in speech, rules in the browser, installable offline PWA, one `docker compose up`.
- Typed box and buttons as a fallback at every step. Works for people who cannot or prefer not to speak.

## What is genuinely different

1. **Tamil is a first-class language**, not a translation layer. The official voice bot says Hindi and English; we are built for Tamil first and handle how people really say numbers and yes/no.
2. **The output is a plan for the visit**, not an answer to a question: documents list plus where to apply.
3. **Near-miss explanations** tell people what to change or wait for, which no listed product states it does.
4. **Zero-setup and zero-cost to run.** The open-source rival needs local Python and models; the official ones need government servers or a login.
5. **Privacy by construction**: nothing leaves the phone except Chrome's speech service; no account.

## Honest weaknesses

- 25 schemes versus 4500+ on myScheme. We are a first stop, not a database.
- Chrome's Tamil speech recognition is inconsistent; our parser compensates but cannot fix a bad transcript.
- No official data feed yet; eligibility rules are hand-checked against sources and dated.
