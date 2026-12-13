# Tamil Nadu coverage and inference audit

Checked 13 December 2026. This is a bounded official-source expansion, not a claim that every Tamil Nadu scheme is covered. Generated record details remain in SCHEMES.md. Nine records were added (106 → 115); all nine retain needsVerification where complete rules, current intake or the full document list could not be confirmed. One existing education record was also flagged after checking its expanded school-history conditions.

## Department coverage

| Department / area | Existing records / additions | Official evidence / remaining work |
|---|---|---|
| Social Welfare | pensions, deserted women, orphan marriage; deserted/orphan conditions now machine-readable | Existing source-backed conditions retained; duration, destitution, assets and marriage-date conditions remain office checks. |
| BC / MBC / Minorities | pre/post-matric, higher education, tools, house sites | [Department](https://www.bcmbcmw.tn.gov.in/welfschemes_minorities.htm) found but could not be opened in this session. No new scholarship ceiling inferred. |
| Adi Dravidar / Tribal Welfare | education, enterprise, funeral, housing | Existing SC/ST rules retained. Language, occupation and surname never imply community. |
| Agriculture | PM-KISAN, machinery, insurance, credit | Owner, tenant and farm labour remain distinct. A job never proves family ownership. Crop-specific rules are supported when explicitly recorded; no crop requirement invented for a general scheme. |
| Labour Welfare Boards | added education, maternity and marriage claims | [Official claims portal](https://tnuwwb.tn.gov.in/claims/login). Category and route confirmed; board, relationship, renewal and claim conditions still require verification. Registration is never inferred from occupation. |
| Health | CMCHIS, maternity, cancer, TB; added Muthulakshmi Reddy support | [CMCHIS enrollment page](https://cmchistn.com/enrollment/eligibility-check) says 72,000; [official tender guidelines](https://www.cmchistn.com/Tender%20document%202022.pdf) say below 120,000. Keep CMCHIS flagged. [Chennai maternity information](https://chennai.nic.in/departments/social-welfare-sw/) confirms the programme; conflicting ages/current rules prevent asserting a new threshold. |
| School / Higher Education | existing scholarships, Pudhumai Penn; added Tamil Pudhalvan and Naan Mudhalvan course guidance | [Government institute](https://tils.tn.gov.in/schemes) and [district guidance](https://chengalpattu.nic.in/departments/social-welfare/) support government/aided-Tamil-medium school routes with course exceptions. [TNSDC government letter](https://oms.bdu.ac.in/egov/documents/918646.pdf) is course/semester-specific; not generalized to an unconditional entitlement for every student. |
| Women Empowerment | maternity, transport, SHGs, marriage, girl-child support | Widowhood/pregnancy never imply BPL or a ration-card class. SHG membership must be said, not inferred from gender. Existing marriage records need current availability review. |
| Differently Abled Welfare | pensions, aids, allowances and education-related support | Percentage can imply disability; disability does not imply a percentage. Missing certificate percentage remains unresolved. |
| Fisheries | existing fishing/animal husbandry support; added marine ban relief | [Official service list](https://www.tnesevai.tn.gov.in/citizen/ServiceList.html) supports the service and document categories. Historical [Fisheries PDF](https://www.fisheries.tn.gov.in/includes/assets/pdf/Start-A-Business/Welfare_Schemes.pdf) is not evidence of a current payment amount. Marine activity and membership still need checking. |
| Handlooms | added cooperative weaver old-age pension | [Official Erode department](https://erode.nic.in/handlooms-erode/) and [e-Sevai services](https://tnesevai.tn.gov.in/Pages/ServiceList.aspx). Age and occupation are structured; cooperative enrolment is still a separate condition. |
| Housing / Urban Development | existing rural/urban housing, house sites and solar support | No farmland fact is reused as residential title. Residence, survey selection, property and current sanctions require more structured fields. |
| Rural Development | MGNREGA; added Kalaignarin Kanavu Illam | [2025-26 official GO](https://tnrd.tn.gov.in/project/go_files/3_831_2025_41_en.pdf). Rural hut residence, survey selection and house-site title are required checks; current-year sanction is unconfirmed. |

## Inference boundaries

- Age is numeric evidence; retirement alone is not proof of being 60 or older.
- Student occupation skips land questions; a child's studies do not change the parent's occupation.
- Widow, deserted and nursing-mother statements may support gender inference only for the speaker; explicit gender wins.
- Ration-card class, BPL, community and welfare registration are distinct facts. No mapping between them is assumed.
- Qualitative “low” income never passes a rupee ceiling. Numeric figures and explicit interval bounds are compared with each scheme's own ceiling.
- Unknown tax, age, scheme verification and all newly structured conditions remain “still to check”. Failed numeric ceilings never enter confirmed matches; near-miss explanations remain available.
- Transcript tests do not measure real audio, dialect coverage or field accuracy. New Tamil/Hindi prompts and scheme descriptions require native-speaker review.

## Controller integration

Existing nextSlot prunes questions using candidateSchemes: excluded schemes cannot justify a question. New nextDecidingQuestion returns a field, a short prompt in three languages and affected scheme count. It respects skippedFacts without converting skips into false facts. The controller now asks these questions after the original slots, accepts answers or “theriyala”/skip, records skip history for Back, and can prepare a checklist from possible-only matches. Possible matches stay separate from confirmed cards; the sheet carries unresolved checks. Income-band buttons preserve intervals rather than inventing exact amounts.
