import { SCHEMES } from "./schemes";
import { servesNeed, type NeedId } from "./needs";
import { jobById } from "./jobs";
import { inferProfile } from "./inference";
import type { Eligibility, L3, Profile, Scheme, UiLang } from "./types";

/**
 * Deterministic eligibility over the verified data. Each rule is pass, fail or unknown.
 * Every recorded condition needs evidence. Unknown age, income, group membership
 * and exclusions stay missing; qualitative income never proves a rupee ceiling.
 * No network, no keys, no LLM.
 */
const L = (en: string, ta: string, hi: string): L3 => ({ en, ta, hi });
type Rule = { key: string; ok: boolean | undefined; fact?: L3; miss?: L3 };

const WORKER_JOBS = ["worker", "driver", "construction", "domestic", "tailor", "weaver", "fisher", "vendor"];
const COMM: Record<string, L3> = {
  SC: L("SC", "ஆதிதிராவிடர் (SC)", "अनुसूचित जाति"), ST: L("ST", "பழங்குடியினர் (ST)", "अनुसूचित जनजाति"),
  BC: L("BC", "பிற்படுத்தப்பட்டோர் (BC)", "पिछड़ा वर्ग"), MBC: L("MBC", "மிகப் பிற்படுத்தப்பட்டோர் (MBC)", "अति पिछड़ा वर्ग"),
  DNC: L("DNC", "சீர்மரபினர் (DNC)", "विमुक्त जाति"), minority: L("minority", "சிறுபான்மையினர்", "अल्पसंख्यक"),
};

/** true: the family owns farmland (owned or mixed). false: leased only, or no land. undefined: not known. Acres alone never prove ownership. */
export function familyOwnsLand(p: Profile): boolean | undefined {
  if (p.landAcres === 0 || p.ownedAcres === 0) return false;
  if (p.landTenure === "owned" || p.landTenure === "both") return true;
  if (p.landTenure === "leased" || p.landAcres === 0) return false;
  if (p.landTenure === "unsure") return undefined;
  if (p.ownedAcres !== undefined && p.ownedAcres > 0) return true;
  return undefined; // Other occupations can also own land; never infer ownership from work.
}

function rules(e: Eligibility, s: Scheme, p: Profile): Rule[] {
  const r: Rule[] = [];
  if (s.needsVerification) r.push({ key: "verification", ok: undefined,
    miss: L("Confirm the unverified scheme details at the office", "உறுதி செய்யப்படாத திட்ட விவரங்களை அலுவலகத்தில் சரிபார்க்கவும்", "योजना की अपुष्ट जानकारी कार्यालय में जाँचें") });
  if (e.minAge !== undefined || e.maxAge !== undefined) {
    const lo = e.minAge ?? 0, hi = e.maxAge ?? 200;
    // unknown age: possible; "elderly" only tells us 60 or more
    const ok = p.age !== undefined ? p.age >= lo && p.age <= hi : p.elderly ? (hi < 60 ? false : lo <= 60 ? true : undefined) : undefined; // schemes for older people need the age
    const range = e.maxAge === undefined ? L(`${lo} or older`, `${lo} வயது அல்லது மேல்`, `${lo} साल या ज़्यादा`) : e.minAge === undefined ? L(`up to ${hi}`, `${hi} வயது வரை`, `${hi} साल तक`) : L(`${lo} to ${hi}`, `${lo} முதல் ${hi} வரை`, `${lo} से ${hi} तक`);
    r.push({ key: lo >= 55 ? "oldAge" : "age", ok, // an old-age limit says who the scheme is for
      fact: p.age !== undefined ? L(`age ${p.age} (${range.en})`, `வயது ${p.age} (${range.ta})`, `उम्र ${p.age} (${range.hi})`) : p.elderly ? L("senior citizen", "முதியவர்", "बुज़ुर्ग") : undefined,
      miss: L(`Age must be ${range.en}`, `வயது ${range.ta} இருக்க வேண்டும்`, `उम्र ${range.hi} होनी चाहिए`) });
  }
  const gender = p.gender ?? (p.widow || p.pregnant ? "female" : undefined);
  if (e.gender) r.push({ key: "gender", ok: gender === undefined ? undefined : gender === e.gender,
    fact: L(e.gender === "female" ? "woman" : e.gender, e.gender === "female" ? "பெண்" : e.gender === "male" ? "ஆண்" : "திருநங்கை", e.gender === "female" ? "महिला" : e.gender === "male" ? "पुरुष" : "ट्रांसजेंडर"),
    miss: e.gender === "female" ? L("For women only", "பெண்களுக்கு மட்டும்", "केवल महिलाओं के लिए") : L(`For ${e.gender} persons only`, "குறிப்பிட்ட பாலினத்தவருக்கு மட்டும்", "केवल तय वर्ग के लिए") });
  const flag = (key: keyof Profile & keyof Eligibility, v: boolean | undefined, fact: L3, miss: L3) => { if (e[key] !== undefined) r.push({ key, ok: v === undefined ? undefined : v === e[key], fact, miss }); };
  flag("widow", p.widow, L("widow", "கணவரை இழந்தவர்", "विधवा"), L("For widows", "கணவரை இழந்தவர்களுக்கு", "विधवाओं के लिए"));
  flag("disability", p.disability, L("person with disability", "மாற்றுத் திறனாளி", "दिव्यांग"), L("For persons with disabilities", "மாற்றுத் திறனாளிகளுக்கு", "दिव्यांगों के लिए"));
  flag("pregnant", p.pregnant, L("pregnant", "கர்ப்பிணி", "गर्भवती"), L("For pregnant women", "கர்ப்பிணிகளுக்கு", "गर्भवती महिलाओं के लिए"));
  flag("girlChild", p.girlChild, L("girl child", "பெண் குழந்தை", "बेटी"), L("For a girl child", "பெண் குழந்தைக்கு", "बेटी के लिए"));
  if (e.student !== undefined) r.push({ key: "student", ok: p.student !== undefined ? p.student === e.student : p.studentChild || p.jobId === "student" ? true : undefined, fact: L("studying", "படிப்பவர்", "पढ़ाई कर रहे"), miss: L("For students", "மாணவர்களுக்கு", "विद्यार्थियों के लिए") });
  if (e.minDisability !== undefined) r.push({ key: "minDisability", ok: p.disabilityPercent === undefined ? (p.disability === false ? false : undefined) : p.disabilityPercent >= e.minDisability,
    fact: L(`disability ${p.disabilityPercent}%`, `மாற்றுத்திறன் ${p.disabilityPercent}%`, `दिव्यांगता ${p.disabilityPercent}%`),
    miss: L(`Disability of at least ${e.minDisability}%`, `குறைந்தது ${e.minDisability}% மாற்றுத்திறன்`, `कम से कम ${e.minDisability}% दिव्यांगता`) });
  if (e.bpl !== undefined) r.push({ key: "bpl", ok: p.bpl === undefined ? undefined : p.bpl === e.bpl,
    fact: p.bpl ? L("has a BPL card", "BPL அட்டை உள்ளது", "BPL कार्ड है") : undefined,
    miss: L("Confirm BPL status", "BPL நிலையை உறுதி செய்யுங்கள்", "BPL स्थिति की पुष्टि करें") });
  if (e.maxIncome !== undefined) {
    // Unknown income never passes a numeric ceiling; only a figure or a stated band does.
    const ceiling = e.maxIncome;
    const within = (n: number) => e.incomeExclusive ? n < ceiling : n <= ceiling;
    const ok = p.incomeAmount !== undefined ? within(p.incomeAmount)
      : p.incomeMax !== undefined && within(p.incomeMax) ? true
      : p.incomeMin !== undefined && !within(p.incomeMin) ? false : undefined;
    const lim = e.maxIncome.toLocaleString("en-IN");
    r.push({ key: "income", ok, fact: ok === true ? L("family income within the limit", "குடும்ப வருமானம் வரம்புக்குள்", "पारिवारिक आमदनी सीमा के अंदर") : undefined,
      miss: L(`Family income must be up to ${lim} rupees a year`, `குடும்ப ஆண்டு வருமானம் ${lim} ரூபாய்க்குள் இருக்க வேண்டும்`, `पारिवारिक सालाना आमदनी ${lim} रुपये तक होनी चाहिए`) });
  }
  if (e.occupations) {
    const job = p.jobId ?? (p.occupation === "farmer" ? "farmer" : p.occupation === "worker" ? "worker" : undefined);
    const ok = job === undefined ? (p.occupation === "other" ? false : undefined)
      : e.occupations.includes(job) || (p.occupation === "worker" && e.occupations.some((o) => WORKER_JOBS.includes(o)) && e.occupations.includes("worker")) || (p.occupation === "farmer" && e.occupations.includes("farmer"));
    const lab = jobById(job)?.label;
    r.push({ key: "occupation", ok, fact: lab && { ...lab, en: lab.en.toLowerCase() }, miss: L(`For: ${e.occupations.map((o) => jobById(o)?.label.en ?? o).join(", ")}`, `இவர்களுக்கு: ${e.occupations.map((o) => jobById(o)?.label.ta ?? o).join(", ")}`, `इनके लिए: ${e.occupations.map((o) => jobById(o)?.label.hi ?? o).join(", ")}`) });
  }
  if (e.landOwner) r.push({ key: "land", ok: familyOwnsLand(p),
    fact: L("family owns farmland", "குடும்பத்துக்குச் சொந்த நிலம் உள்ளது", "परिवार के नाम खेती की ज़मीन है"),
    miss: p.landTenure === "leased" || p.landAcres === 0
      ? L("Needs farmland owned by the family (in your, your spouse's or minor children's name); leased land alone does not count", "குடும்பத்துக்குச் சொந்த நிலம் வேண்டும் (உங்கள், துணைவர் அல்லது மைனர் குழந்தைகள் பெயரில்); குத்தகை நிலம் மட்டும் போதாது", "परिवार की अपनी ज़मीन चाहिए (आपके, जीवनसाथी या नाबालिग बच्चों के नाम); सिर्फ़ पट्टे की ज़मीन काफ़ी नहीं")
      : L("Check whether the family owns the farmland (whose name is on the land record)", "நிலம் குடும்பத்துக்குச் சொந்தமா என்று பார்க்க வேண்டும் (நில ஆவணத்தில் யார் பெயர்)", "जाँचना है कि ज़मीन परिवार की अपनी है या नहीं (ज़मीन के काग़ज़ में किसका नाम)") });
  if (e.notTaxpayer) r.push({ key: "tax", ok: p.taxpayer === undefined ? undefined : !p.taxpayer,
    fact: L("no income-tax payer in the family", "குடும்பத்தில் வருமான வரி கட்டுபவர் இல்லை", "परिवार में कोई आयकर दाता नहीं"),
    miss: L("Families with an income-tax payer are excluded", "வருமான வரி கட்டுபவர் உள்ள குடும்பங்கள் விலக்கப்படுகின்றன", "आयकर देने वाले सदस्य वाले परिवार शामिल नहीं हैं") });
  if (e.community) r.push({ key: "community", ok: p.community === undefined ? undefined : e.community.includes(p.community),
    fact: p.community ? COMM[p.community] : undefined,
    miss: L(`For ${e.community.map((c) => COMM[c]?.en ?? c).join(", ")} communities`, `${e.community.map((c) => COMM[c]?.ta ?? c).join(", ")} சமூகத்தினருக்கு`, `${e.community.map((c) => COMM[c]?.hi ?? c).join(", ")} समुदाय के लिए`) });
  const extraFlags: Array<[keyof Eligibility & keyof Profile, L3]> = [
    ["schoolHistoryEligible", L("Confirm qualifying school history", "தகுதியான பள்ளிப் படிப்பு விவரத்தை உறுதி செய்யுங்கள்", "पात्र स्कूल शिक्षा की पुष्टि करें")],
    ["nursingMother", L("For nursing mothers", "பாலூட்டும் தாய்மார்களுக்கு", "स्तनपान कराने वाली माताओं के लिए")],
    ["newbornFamily", L("For families with a newborn", "புதிதாகப் பிறந்த குழந்தை உள்ள குடும்பங்களுக்கு", "नवजात वाले परिवारों के लिए")],
    ["deserted", L("For deserted women", "கணவரால் கைவிடப்பட்ட பெண்களுக்கு", "परित्यक्त महिलाओं के लिए")],
    ["orphan", L("For orphans", "அனாதைகளுக்கு", "अनाथों के लिए")],
    ["unorganisedWorker", L("Confirm unorganised-worker status", "அமைப்புசாரா தொழிலாளர் நிலையை உறுதி செய்யுங்கள்", "असंगठित कामगार स्थिति की पुष्टि करें")],
    ["welfareBoardMember", L("Confirm welfare-board registration", "நலவாரியப் பதிவை உறுதி செய்யுங்கள்", "कल्याण बोर्ड पंजीकरण की पुष्टि करें")],
    ["shgMember", L("For self-help-group members", "சுய உதவிக் குழு உறுப்பினர்களுக்கு", "स्वयं सहायता समूह सदस्यों के लिए")],
    ["exServiceman", L("For ex-servicemen", "முன்னாள் ராணுவத்தினருக்கு", "भूतपूर्व सैनिकों के लिए")],
  ];
  for (const [key, label] of extraFlags) if (e[key] !== undefined) r.push({ key, ok: p[key] === undefined ? undefined : p[key] === e[key], fact: label, miss: label });
  if (e.minClass !== undefined || e.maxClass !== undefined) {
    const cls = p.schoolClass ?? p.childClass;
    r.push({ key: "class", ok: cls === undefined ? undefined : cls >= (e.minClass ?? 1) && cls <= (e.maxClass ?? 12),
      miss: L(`School class must be ${e.minClass ?? 1}–${e.maxClass ?? 12}`, `பள்ளி வகுப்பு ${e.minClass ?? 1}–${e.maxClass ?? 12} இருக்க வேண்டும்`, `कक्षा ${e.minClass ?? 1}–${e.maxClass ?? 12} होनी चाहिए`) });
  }
  const education = p.educationLevel ?? (p.childClass !== undefined ? "school" : undefined);
  if (e.educationLevels) r.push({ key: "education", ok: education === undefined ? undefined : e.educationLevels.includes(education), miss: L("Confirm course level", "படிப்பின் நிலையை உறுதி செய்யுங்கள்", "पाठ्यक्रम स्तर की पुष्टि करें") });
  if (e.rationCards) r.push({ key: "ration", ok: p.rationCard === undefined ? undefined : e.rationCards.includes(p.rationCard), miss: L(`Ration card: ${e.rationCards.join(" / ")}`, `குடும்ப அட்டை: ${e.rationCards.join(" / ")}`, `राशन कार्ड: ${e.rationCards.join(" / ")}`) });
  if (e.crops) r.push({ key: "crop", ok: p.crop === undefined ? undefined : e.crops.includes(p.crop), miss: L("Confirm the covered crop", "திட்டத்தில் உள்ள பயிரை உறுதி செய்யுங்கள்", "शामिल फसल की पुष्टि करें") });
  if (s.state) r.push({ key: "state", ok: p.state === undefined ? undefined : p.state === s.state,
    fact: L("lives in Tamil Nadu", "தமிழ்நாட்டில் வசிப்பவர்", "तमिलनाडु के निवासी"), miss: L("For people living in Tamil Nadu", "தமிழ்நாட்டில் வசிப்பவர்களுக்கு", "तमिलनाडु के निवासियों के लिए") });
  return r;
}

export type Status = "eligible" | "almost" | "no";
export interface Result { scheme: Scheme; status: Status; reasons: L3[]; missing: L3[]; failed: L3[]; score: number; target: number }

/** Rules that say who a scheme is FOR. The rest (age, income, state, community) are limits we can ask about. */
const TARGET = new Set(["oldAge", "community", "gender", "widow", "disability", "pregnant", "girlChild", "student", "occupation", "land", "deserted", "orphan", "nursingMother", "newbornFamily", "shgMember", "exServiceman", "unorganisedWorker", "welfareBoardMember"]);
/** With no need named and no group rule: pensions and health always matter; worker insurance only if it has no spoken condition. */
const UNIVERSAL = new Set(["pension", "health"]);

/**
 * Tri-state check of one scheme.
 * eligible: nothing failed, nothing missing.
 * almost: nothing failed and only askable facts are missing (age, income, state, community, disability %),
 *         or a single age limit missed by 5 years or less, or the income limit alone failed.
 */
export function evaluate(s: Scheme, p: Profile): Result {
  p = inferProfile(p);
  const rs = rules(s.elig, s, p);
  const failed = rs.filter((x) => x.ok === false);
  const missing = rs.filter((x) => x.ok === undefined);
  const passed = rs.filter((x) => x.ok === true && x.fact);
  const nearAge = failed.length === 1 && ["age", "oldAge"].includes(failed[0].key) && p.age !== undefined && Math.min(Math.abs(p.age - (s.elig.minAge ?? -99)), Math.abs(p.age - (s.elig.maxAge ?? 999))) <= 5;
  const nearIncome = failed.length === 1 && failed[0].key === "income";
  const askable = true; // Missing facts are unresolved, never proof of ineligibility.
  const status: Status = failed.length === 0 && missing.length === 0 ? "eligible"
    : askable && (failed.length === 0 || nearAge || nearIncome) ? "almost" : "no";
  return { scheme: s, status, reasons: passed.map((x) => x.fact!), missing: missing.map((x) => x.miss!), failed: failed.map((x) => x.miss!),
    score: passed.filter((x) => x.key !== "state").length + passed.filter((x) => TARGET.has(x.key)).length, target: passed.filter((x) => TARGET.has(x.key)).length };
}

/** Is the scheme about this person at all? With a need named, its categories decide; otherwise a group rule must match. */
function relevant(r: Result, need: NeedId | undefined): boolean {
  if (need && need !== "any") return true; // the need already picked the categories
  if (r.target > 0 || (r.status === "almost" && r.failed.length === 1 && rules(r.scheme.elig, r.scheme, {}).some((x) => x.key === "oldAge"))) return true;
  if (rules(r.scheme.elig, r.scheme, {}).some((x) => TARGET.has(x.key))) return false;
  return !r.scheme.conditions.length && (UNIVERSAL.has(r.scheme.category) || r.scheme.category === "workers");
}

const ranked = (p: Profile, need: NeedId | undefined) => SCHEMES.filter((s) => servesNeed(s, need)).map((s) => evaluate(s, p)).filter((r) => relevant(r, need));
/** Most specific first (group rules count double), then state schemes, then data order. */
const byFit = (a: Result, b: Result) => b.score - a.score || (b.scheme.state ? 1 : 0) - (a.scheme.state ? 1 : 0) || a.scheme.order - b.scheme.order;

/** Schemes the person qualifies for. The list is capped so it stays easy to hear and tap. */
export function matchSchemes(profile: Profile, limit = 5, ignoreNeed = false): Scheme[] {
  const need = ignoreNeed ? undefined : (profile.need as NeedId | undefined);
  return ranked(profile, need).filter((r) => r.status === "eligible").sort(byFit).slice(0, limit).map((r) => r.scheme);
}

/** "Almost eligible": close schemes with what is missing or what failed. Never lists a scheme that is simply not relevant. */
export function explainMisses(profile: Profile, limit = 3): Array<{ scheme: Scheme; reason: L3 }> {
  return ranked(profile, profile.need as NeedId | undefined).filter((r) => r.status === "almost").sort(byFit).slice(0, limit)
    .map((r) => {
      const xs = r.failed.length ? r.failed : r.missing;
      const pre = r.failed.length ? L("", "", "") : L("Missing: ", "தெரிய வேண்டியது: ", "जानना बाकी: ");
      return { scheme: r.scheme, reason: L(pre.en + xs.map((x) => x.en).join("; "), pre.ta + xs.map((x) => x.ta).join("; "), pre.hi + xs.map((x) => x.hi).join("; ")) };
    });
}

/** "Because: farmer, low family income". Only facts the person gave; undefined when none is known. */
export function whyMatch(s: Scheme, p: Profile, ui: UiLang, because: string): string | undefined {
  const f = evaluate(s, p).reasons.map((x) => x[ui]).filter(Boolean);
  return f.length ? `${because}: ${f.join(", ")}` : undefined;
}
