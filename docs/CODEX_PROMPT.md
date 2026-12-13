# Task for Codex: smart, Tamil Nadu-wide scheme filtering

You are working in `kural-vazhi`, a voice-first Tamil/Hindi/English PWA that finds Indian government schemes and prepares a printable help sheet. It never submits applications. Read `docs/AGENT_SYNC.md` first and follow its rules; it is our shared log with Claude Code. Read `docs/HANDBOOK.md` and `README.md` for the architecture.

## Goal
The app should behave like an intelligent assistant: whatever the person says (Tamil, Hindi, English, Hinglish, Tanglish), it should extract facts, infer the obvious ones, never ask what it can already know, and filter the real Tamil Nadu scheme database with every fact it has.

## What to build
1. **Inference layer** (new, small, pure functions in `src/` with tests): from the profile so far, derive facts and mark questions as already answered. Examples to cover, and then go through every occupation and life situation in the database for more:
   - student (any level) → occupation answered, no land or tenure question, school or college class if said, eligible-for-scholarship checks, age sanity (a 19-year-old student is not asked about pensions).
   - farmer or farm worker → land, tenure and crop questions only for them; landless labour is different from an owner.
   - age 60 or more → elderly pensions apply; age under 18 → minor schemes; women, widows, deserted women, girls, transgender, disabled, orphans, differently abled, unorganised and construction workers, fishermen, weavers, auto drivers, domestic workers, self-help-group members, pregnant and nursing mothers, newborn families, ration-card holders (PHH, AAY, NPHH), BPL, SC/ST/BC/MBC, minorities, ex-servicemen: infer what can be inferred, ask only what is still unknown and still decides an outcome.
   - income: ask once, as a yearly figure or a band, and use it as a hard filter wherever a scheme has a ceiling.
2. **Question planner**: `src/slots.ts` should ask only the next question that can still change the result for the schemes still in play. Skip questions whose answers cannot change eligibility. Keep the existing OPTIONAL/skip behaviour and the "never ask twice" rule.
3. **Real database**: extend `src/schemes` so Tamil Nadu is covered as completely as official sources allow: state and central schemes for TN residents, by department (Social Welfare, BC/MBC, Adi Dravidar and Tribal Welfare, Agriculture, Labour Welfare Boards, Health including CMCHIS, School and Higher Education including Pudhumai Penn and Naan Mudhalvan, Women Empowerment, Differently Abled Welfare, Fisheries, Handlooms, Housing and Urban Development, Rural Development). For each scheme: eligibility rules in the existing structured form, benefit, documents, where to apply, official source URL, checked date. Use only official sources (tn.gov.in, department sites, myscheme.gov.in, official GOs). If a fact cannot be confirmed, mark `needsVerification` and say what is unconfirmed. Never invent amounts, dates or rules. Keep `npm run validate:schemes` green and regenerate the scheme documentation the repo already generates.
4. **Matching**: `src/matcher.ts` must use every known fact; unknown facts give "still to check", never a false pass. Near-misses keep their explanation.
5. **Languages**: any new user-facing text needs Tamil, Hindi and English (`src/lang.ts` or the scheme record). Keep Tamil natural and plain; flag lines a native speaker should review in the log.

## Tests and quality bar
- Add `tests/inference.test.ts` and extend matcher tests. Cover the examples above in all three languages and Hinglish.
- `npm test`, `npm run build`, `npm run e2e` must pass. If an e2e scenario fails because it asserted old behaviour, update it only when the new behaviour is intended and say so in the log.
- No API keys in the repo. No Aadhaar, OTP or bank details in any prompt. Voice answers stay short.

## Working rules
- Stay inside the files listed under Codex in `docs/AGENT_SYNC.md`; ask via a log line before touching shared files.
- Append a log entry to `docs/AGENT_SYNC.md` after each milestone (what you changed, test counts, open questions).
- Do not push or deploy.
- When completely finished: add the final log entry, then, as your very last edit, change the line `STATUS: CODEX-IN-PROGRESS` to `STATUS: CODEX-DONE`. Claude is watching that line.
