# Scheme data and sources

Every scheme below was checked on **2026-11-27** against the official page linked here, then written in our own words. Interest rates are deliberately left out (they change every quarter; the app says "ask at the post office"). State-specific schemes are not included yet. Tamil and Hindi text still needs a native-speaker review. Always confirm at the local office.

| # | Scheme | Official source |
|---|---|---|
| 1 | PM-KISAN | https://www.myscheme.gov.in/schemes/pm-kisan |
| 2 | PM Fasal Bima Yojana (crop insurance) | https://www.myscheme.gov.in/schemes/pmfby |
| 3 | Kisan Credit Card | https://www.myscheme.gov.in/schemes/kcc |
| 4 | Widow Pension (Indira Gandhi National Widow Pension) | https://www.myscheme.gov.in/schemes/ignwpsm |
| 5 | Old Age Pension (Indira Gandhi National Old Age Pension) | https://www.myscheme.gov.in/schemes/nsap-ignoaps |
| 6 | Ayushman Vay Vandana (health cover for 70 and above) | https://www.pib.gov.in/PressReleaseIframePage.aspx?PRID=2082288 |
| 7 | National Means-cum-Merit Scholarship | https://www.myscheme.gov.in/schemes/nmmss |
| 8 | Sukanya Samriddhi (girl child savings) | https://www.nsiindia.gov.in/InternalPage.aspx?Id_Pk=89 |
| 9 | Ujjwala (free gas connection) | https://www.myscheme.gov.in/schemes/pmuy |
| 10 | Ayushman Bharat Health Cover | https://www.pib.gov.in/PressReleaseIframePage.aspx?PRID=2082288 |
| 11 | PM Shram Yogi Maan-dhan (worker pension) | https://www.myscheme.gov.in/schemes/pm-sym |
| 12 | Atal Pension Yojana | https://www.myscheme.gov.in/schemes/apy |
| 13 | PM Suraksha Bima (accident cover) | https://www.myscheme.gov.in/schemes/pmsby |
| 14 | PM Jeevan Jyoti Bima (life cover) | https://www.myscheme.gov.in/schemes/pmjjby |
| 15 | Senior Citizens Savings Scheme (post office) | https://www.nsiindia.gov.in/InternalPage.aspx?Id_Pk=62 |
| 16 | Jan Dhan Bank Account | https://www.myscheme.gov.in/schemes/pmjdy |
| 17 | Post Office Savings Account | https://www.myscheme.gov.in/schemes/posa |

Rules live in `src/schemes.ts` (one `eligible` function per scheme) and are covered by `tests/parser.test.ts`.

## Adding a scheme
1. Read the official page. Write the benefit, eligibility and documents in your own words (no interest rates).
2. Add an entry with `source` and `verified`, plus Tamil and Hindi text.
3. Add an edge-case assertion to the matcher test. The data test will reject incomplete entries.

## Known weak spots (be honest about these)
- **Widow Pension:** the page we read is myScheme's Maharashtra listing of the *central* scheme (ages 40 to 79, BPL). Pension amounts differ by state, so the app does not quote one.
- **Ayushman Bharat (PM-JAY):** the 5 lakh per family cover and the "your family must be on the list" rule come from PIB's Vay Vandana release, not a PM-JAY eligibility page. Verify before relying on it.
- **Kisan Credit Card and Ujjwala:** eligibility was verified; the document lists are typical ones, not an official checklist.
- **Income:** the app only knows low / medium / high. Real schemes use exact limits or BPL lists, so "low" is a stand-in.
- **Not covered:** MGNREGA, e-Shram, housing, state schemes (for example Tamil Nadu's), and scholarships other than NMMSS.
