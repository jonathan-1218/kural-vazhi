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

- Tamil Nadu pension amounts: resolved 12 Dec from cra.tn.gov.in/about_schemes_t.php. Seven records now say 1,200 rupees a month (1,500 for the two disability pensions) and are no longer flagged. The transgender pension is run by another department and stays flagged at 1,000.
- PM-KISAN: ownership rule checked against the official Revised FAQ (Q6, Q16 to Q18); instalment dates and the rest of the record were not re-checked. The second featured scheme was not independently re-verified against its department on 12 Dec.
- The trip-planner line no longer says "Applying is free"; it says most are free, some e-Sevai services charge a fee. e-Sevai fee list not yet cross-checked per scheme.

## Second pass (12 Dec, evening)

- **Income and BPL:** an unknown income no longer passes a numeric income ceiling (it shows as "possible, still to check"). "Low income" no longer counts as a BPL card, so BPL-linked pensions and schemes (TN old-age, widow and disability pensions, PMUY and others) are shown as possible matches with "below the poverty line" still to check, never as confirmed. Boundary tests: exactly at the limit passes, one rupee over is a near miss.
- **One sheet for two schemes:** the finished help sheet carries the chosen scheme and the next best match. Documents both need are listed once; "Remove" drops a scheme and the documents only it needed (one scheme always stays). Screen, print and share read the same data; share leaves out name and phone. Tests: `tests/sheet.test.ts` and an e2e scenario.
- **Tamil word order fix:** "ஒரு ஏக்கர் சொந்தம், இன்னொரு ஏக்கர் குத்தகை" was read as 2 owned acres and 1 acre worked; now 1 owned + 1 leased = 2.
- **TN pension amount:** re-checked. IMPRI (secondary, citing the Commissionerate of Revenue Administration) reports 1,200 rupees a month since Aug 2023 and 1,500 for disability; UMANG still says 1,000. Later the same day the department page itself was fetched and confirmed 1,200 / 1,500; see above.
- **Evidence:** real-build screenshots and print PDFs in `docs/evidence/screens/` (English and Tamil: uncertain result, tenant-only, corrected, help sheet, print). Regenerate with `npm run build && node scripts/screens.mjs`.

## Source check, 13 Dec 2026 (what could and could not be confirmed)

- PM-KISAN registration: the official portal (pmkisan.gov.in) shows Aadhaar-authenticated self-registration and registration through a CSC; the pages read state no fee for either. A CSC service charge is therefore **not confirmed either way**. The sheet keeps the general line (some e-Sevai/CSC services charge a small fee; ask for a receipt) rather than claiming "free". Operational guidelines PDF not read in full.
- Not done: independent department check of the second featured scheme, and of the Tamil and Hindi text of either. These need the department pages and a native reader.

