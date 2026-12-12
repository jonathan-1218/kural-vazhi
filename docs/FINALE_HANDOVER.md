# Finale handover (branch `finale/ownership-correction`)

Nothing here is pushed or deployed. You decide when.

## Run locally

```bash
npm install && npm run build && npx vite preview --host --port 4173
```

Open http://localhost:4173/?lang=ta (or `?lang=en`). Use Chrome. For a phone, use the Mac's LAN address, or the live site after you deploy.

## Shortest route to see the live correction (English, typed)

1. `?lang=en`, tap the mic, type: `fine, thank you`, `Ravi`, `yes`, `not sure`, `55`, `yes`.
2. Type: `I am a farmer, I have 2 acres` → the app asks whether the family owns, leases or both.
3. Type: `we only lease, our family owns no land`, then `Tamil Nadu` → PM-KISAN is not in the list.
4. Type: `Correction. Our family owns one acre and leases another` → the list changes and PM-KISAN returns; type `Correction: actually we only lease` and it goes again.
5. Type `I'm not sure whose name is on the record` instead of step 3 → PM-KISAN is under "Possible, still to check", never confirmed.

## Account-owner actions I did not and will not take

- Accepting any terms, signing a DPA with Sarvam AI, Vercel or anyone else (the app says no written agreements exist yet).
- Publishing the private invitation, or embedding check-in details anywhere.
- Confirming the upstream copyright holder and NOTICE status of the Yojana Sahayak data (see `NOTICE.md`).
- Setting or rotating Sarvam / LLM keys on Vercel.
- A native Tamil and Hindi speaker reading the new ownership prompts (draft copy).

## Open data questions

- Tamil Nadu pension amounts: records say 1,000 rupees a month; the CRA table was reported as 1,200. The CRA page could not be fetched on 12 Dec, so 8 records are flagged "needs verification" until someone confirms at cra.tn.gov.in.
- PM-KISAN: ownership rule checked against the official Revised FAQ (Q6, Q16 to Q18); instalment dates and the rest of the record were not re-checked. The second featured scheme was not independently re-verified against its department on 12 Dec.
- The trip-planner line no longer says "Applying is free"; it says most are free, some e-Sevai services charge a fee. e-Sevai fee list not yet cross-checked per scheme.
