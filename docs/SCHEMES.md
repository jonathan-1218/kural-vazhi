# Scheme data and sources

Every scheme below was checked on **2026-11-27** against the official page linked here, then written in our own words. Interest rates are deliberately left out (they change every quarter; the app says "ask at the post office"). Tamil and Hindi text still needs a native-speaker review. Always confirm at the local office.

| Priority | Scheme | State | Official source |
|---|---|---|---|
| 1 | PM-KISAN | All India | https://www.myscheme.gov.in/schemes/pm-kisan |
| 2 | PM Fasal Bima Yojana (crop insurance) | All India | https://www.myscheme.gov.in/schemes/pmfby |
| 3 | Kisan Credit Card | All India | https://www.myscheme.gov.in/schemes/kcc |
| 4 | Widow Pension (Indira Gandhi National Widow Pension) | All India | https://www.myscheme.gov.in/schemes/ignwpsm |
| 5 | Old Age Pension (Indira Gandhi National Old Age Pension) | All India | https://www.myscheme.gov.in/schemes/nsap-ignoaps |
| 6 | Ayushman Vay Vandana (health cover for 70 and above) | All India | https://www.pib.gov.in/PressReleaseIframePage.aspx?PRID=2082288 |
| 7 | National Means-cum-Merit Scholarship | All India | https://www.myscheme.gov.in/schemes/nmmss |
| 8 | Sukanya Samriddhi (girl child savings) | All India | https://www.nsiindia.gov.in/InternalPage.aspx?Id_Pk=89 |
| 9 | Ujjwala (free gas connection) | All India | https://www.myscheme.gov.in/schemes/pmuy |
| 10 | Ayushman Bharat Health Cover | All India | https://www.pib.gov.in/PressReleaseIframePage.aspx?PRID=2082288 |
| 11 | PM Shram Yogi Maan-dhan (worker pension) | All India | https://www.myscheme.gov.in/schemes/pm-sym |
| 12 | Atal Pension Yojana | All India | https://www.myscheme.gov.in/schemes/apy |
| 13 | PM Suraksha Bima (accident cover) | All India | https://www.myscheme.gov.in/schemes/pmsby |
| 14 | PM Jeevan Jyoti Bima (life cover) | All India | https://www.myscheme.gov.in/schemes/pmjjby |
| 15 | Senior Citizens Savings Scheme (post office) | All India | https://www.nsiindia.gov.in/InternalPage.aspx?Id_Pk=62 |
| 16 | Jan Dhan Bank Account | All India | https://www.myscheme.gov.in/schemes/pmjdy |
| 17 | Post Office Savings Account | All India | https://www.myscheme.gov.in/schemes/posa |
| 7.5 | Pudhumai Penn (Tamil Nadu) | TN | https://tnsocialwelfare.tn.gov.in/en/specilisationswoman-welfare/pudhumai-penn |
| 10.5 | Chief Minister's Health Insurance (Tamil Nadu) | TN | https://www.cmchistn.com/eligibility |
| 7.4 | PM SVANidhi (street vendor loan) | All India | https://pmsvanidhi.mohua.gov.in |
| 7.5 | PM Vishwakarma (traditional trades) | All India | https://pmvishwakarma.gov.in |
| 11 | Mudra loans | All India | https://www.mudra.org.in |
| 11.2 | PMKVY (skill training) | All India | https://www.skillindiadigital.gov.in |
| 11.5 | PM Awas Yojana Gramin (rural housing) | All India | https://pmayg.nic.in |
| 12 | Free ration (NFSA) | All India | https://nfsa.gov.in |

The first column is the display priority in `src/schemes.ts`, not a count. The table holds 25 schemes: 17 central and 2 Tamil Nadu ones checked by us on 2026-11-27, and 6 central ones adapted from the Yojana Sahayak data set (rows 7.4 to 12 below Tamil Nadu), which we have not re-checked ourselves.

Rules live in `src/schemes.ts` (one `eligible` function per scheme, an optional `why` function that explains near misses, and a "where to apply" line). The `basis` list says which facts each rule looks at (used for "why you match"). They are covered by `tests/parser.test.ts` and `tests/ux.test.ts`.

## What the app does with a scheme
It does **not** submit anything to any government system. It asks questions, shows matching schemes, explains near misses ("Almost eligible"), and prepares a printable help sheet with the person's details, the documents to bring and where to apply. The person takes it to the office, Common Service Centre or post office.

## Known weak spots (be honest about these)
- **Widow Pension:** the page we read is myScheme's Maharashtra listing of the *central* scheme (ages 40 to 79, BPL). Pension amounts differ by state, so the app does not quote one.
- **Ayushman Bharat (PM-JAY):** the 5 lakh per family cover and the "family must be on the list" rule come from PIB's Vay Vandana release, not a PM-JAY eligibility page. Verify before relying on it.
- **Tamil Nadu health insurance (CMCHIS):** sources disagree on the income limit and cover (1.2 lakh / 5 lakh on the scheme site, 2.5 lakh / 25 lakh in a recent news report), so the app quotes no numbers.
- **Pudhumai Penn:** verified on the Tamil Nadu Social Welfare Department page. The app cannot tell whether the school was a government school, so it shows the scheme and states the condition.
- **Kisan Credit Card and Ujjwala:** eligibility verified; the document lists are typical ones, not an official checklist. "Where to apply" lines for pensions, Ujjwala and PM-JAY are the usual channels, not quoted from one official page.
- **Income:** the app only knows low / medium / high. Real schemes use exact limits or BPL lists, so "low" is a stand-in.
- **Not covered:** Tamil Nadu's Magalir Urimai Thogai (the app does not ask gender or head-of-family, and the current amount could not be confirmed), MGNREGA, housing, other states' schemes, and scholarships other than NMMSS.

## Adapted from Yojana Sahayak (6 schemes, added 29 Nov 2026)

PM SVANidhi, PM Vishwakarma, Mudra, PMKVY, PM Awas Gramin and Free ration (NFSA). Facts come from the curated, Apache-2.0 licensed Yojana Sahayak data set (github.com/Subh24ai/yojana-sahayak-assistant), whose author web-checked them on 2026-11-23 against official portals. We rewrote the text in our own words and added Tamil. Official sources: pmsvanidhi.mohua.gov.in, pmvishwakarma.gov.in, mudra.org.in, skillindiadigital.gov.in, pmayg.nic.in, nfsa.gov.in. We did not re-check them against the official pages ourselves.
Weak spots: PM Awas Gramin and Free ration match on low income only (we do not ask about housing or ration card), so the text says to confirm. Vishwakarma matches tailor, weaver and construction trades; the person must check their trade is on the 18-trade list.
