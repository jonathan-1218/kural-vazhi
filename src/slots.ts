import type { Profile, Scheme, Slot } from "./types";
import { inferProfile } from "./inference";
import { SCHEMES } from "./schemes";
import { evaluate } from "./matcher";
import { servesNeed, type NeedId } from "./needs";
import type { L3 } from "./types";

const filled = (p: Profile, s: Slot): boolean => {
  if (p.skipped?.includes(s)) return true;
  if (s === "name") return !!p.name;
  if (s === "need") return !!p.need;
  if (s === "age") return p.age !== undefined;
  if (s === "occupation") return !!p.occupation || !!p.jobId;
  if (s === "land") return p.landAcres !== undefined || (p.ownedAcres ?? 0) > 0 || (p.leasedAcres ?? 0) > 0;
  if (s === "tenure") return p.landTenure !== undefined || p.ownedAcres !== undefined;
  if (s === "income") return p.income !== undefined || p.incomeAmount !== undefined || p.incomeMin !== undefined || p.incomeMax !== undefined;
  return p.state !== undefined;
};

/** Only still-possible schemes may justify another eligibility question. */
export function candidateSchemes(profile: Profile, schemes: readonly Scheme[] = SCHEMES): Scheme[] {
  const p = inferProfile(profile);
  return schemes.filter((s) => servesNeed(s, p.need as NeedId | undefined) && evaluate(s, p).failed.length === 0);
}

export function plannedSlots(profile: Profile, schemes: readonly Scheme[] = SCHEMES): Slot[] {
  const p = inferProfile(profile);
  const pool = candidateSchemes(p, schemes);
  const has = (predicate: (s: Scheme) => boolean) => pool.some(predicate);
  const farm = p.occupation === "farmer" || p.jobId === "farm_worker";
  return ["name", "need",
    ...(filled(p, "age") || has((s) => s.elig.minAge !== undefined || s.elig.maxAge !== undefined) ? ["age" as const] : []),
    ...(filled(p, "occupation") || has((s) => !!s.elig.occupations?.length) ? ["occupation" as const] : []),
    ...(farm && has((s) => s.elig.landOwner === true) ? (p.landAcres === 0 ? ["land" as const] : ["land" as const, "tenure" as const]) : []),
    ...(filled(p, "income") || has((s) => s.elig.maxIncome !== undefined) ? ["income" as const] : []),
    ...(filled(p, "state") || has((s) => !!s.state) ? ["state" as const] : []),
  ];
}

export const nextSlot = (profile: Profile): Slot | undefined => {
  const p = inferProfile(profile);
  return plannedSlots(p).find((s) => !filled(p, s));
};
export function interviewSteps(profile: Profile): { n: number; total: string } {
  const p = inferProfile(profile);
  const slots = plannedSlots(p);
  const done = slots.filter((s) => filled(p, s)).length;
  return { n: Math.min(done + 1, slots.length), total: p.occupation ? String(slots.length) : `${slots.length}–${slots.length + 1}` };
}

/** Skipping preserves uncertainty; it never satisfies an eligibility rule. */
export const OPTIONAL: Slot[] = ["need", "land", "tenure", "income", "state"];

export interface DecidingQuestion { field: keyof Profile; prompt: L3; affected: number }
const l = (en: string, ta: string, hi: string): L3 => ({ en, ta, hi });
const QUESTIONS: Array<{field: keyof Profile; rules: string[]; prompt: L3}> = [
  {field:"student",rules:["student"],prompt:l("Is this help for a student?", "இந்த உதவி ஒரு மாணவருக்காகவா?", "क्या यह सहायता किसी विद्यार्थी के लिए है?")},
  {field:"disability",rules:["disability","minDisability"],prompt:l("Is this help for a person with a disability?", "இந்த உதவி மாற்றுத்திறனாளிக்காகவா?", "क्या यह सहायता दिव्यांग व्यक्ति के लिए है?")},
  {field:"gender",rules:["gender"],prompt:l("What is your gender? You can skip this.","உங்கள் பாலினம் என்ன? சொல்ல விருப்பமில்லை என்றால் தவிர்க்கலாம்.","आपका लिंग क्या है? चाहें तो छोड़ सकते हैं।")},
  {field:"community",rules:["community"],prompt:l("Which community is on your community certificate? You can skip this.","உங்கள் சமூகச் சான்றிதழில் எந்தச் சமூகம் உள்ளது? தெரியவில்லை என்றால் தவிர்க்கலாம்.","आपके जाति या समुदाय प्रमाणपत्र पर कौन सा समुदाय है? चाहें तो छोड़ दें।")},
  {field:"bpl",rules:["bpl"],prompt:l("Is your family on a BPL list or do you have a BPL card?", "உங்கள் குடும்பம் BPL பட்டியலில் உள்ளதா, அல்லது BPL அட்டை உள்ளதா?", "क्या आपका परिवार BPL सूची में है या BPL कार्ड है?")},
  {field:"taxpayer",rules:["notTaxpayer"],prompt:l("Does anyone in your family pay income tax?", "உங்கள் குடும்பத்தில் யாராவது வருமான வரி கட்டுகிறார்களா?", "क्या आपके परिवार में कोई आयकर देता है?")},
  {field:"schoolClass",rules:["minClass","maxClass"],prompt:l("Which school class is the student in?", "மாணவர் பள்ளியில் எந்த வகுப்பு படிக்கிறார்?", "विद्यार्थी स्कूल की किस कक्षा में है?")},
  {field:"educationLevel",rules:["educationLevels"],prompt:l("Are you in school, college, a diploma course or ITI?", "பள்ளி, கல்லூரி, டிப்ளமோ அல்லது ஐடிஐ — எதில் படிக்கிறீர்கள்?", "आप स्कूल, कॉलेज, डिप्लोमा या ITI में पढ़ते हैं?")},
  {field:"schoolHistoryEligible",rules:["schoolHistoryEligible"],prompt:l("Have you confirmed with your institution that your school history meets this scheme's rules?", "உங்கள் பள்ளிப் படிப்பு இந்தத் திட்டத்தின் விதிகளுக்குப் பொருந்தும் என்று கல்வி நிறுவனத்தில் உறுதி செய்தீர்களா?", "क्या आपके संस्थान ने पुष्टि की है कि आपकी स्कूल शिक्षा इस योजना की शर्तें पूरी करती है?")},
  {field:"welfareBoardMember",rules:["welfareBoardMember"],prompt:l("Are you registered with the welfare board for your work?", "உங்கள் தொழிலுக்கான நலவாரியத்தில் பதிவு செய்துள்ளீர்களா?", "क्या आप अपने काम के कल्याण बोर्ड में पंजीकृत हैं?")},
  {field:"disabilityPercent",rules:["minDisability"],prompt:l("What disability percentage is on your certificate? You can say you don't know.", "உங்கள் மாற்றுத்திறன் சான்றிதழில் எத்தனை சதவீதம் உள்ளது? தெரியவில்லை என்றும் சொல்லலாம்.", "आपके दिव्यांगता प्रमाणपत्र पर कितने प्रतिशत है? पता नहीं भी कह सकते हैं।")},
  {field:"orphan",rules:["orphan"],prompt:l("Is the person applying an orphan?", "விண்ணப்பிக்கும் நபர் பெற்றோரை இழந்தவரா?", "क्या आवेदन करने वाला व्यक्ति अनाथ है?")},
  {field:"deserted",rules:["deserted"],prompt:l("Has your husband deserted you? You can skip this.", "உங்கள் கணவர் உங்களைக் கைவிட்டுவிட்டாரா? சொல்ல விருப்பமில்லை என்றால் தவிர்க்கலாம்.", "क्या आपके पति ने आपको छोड़ दिया है? चाहें तो छोड़ सकते हैं।")},
  {field:"widow",rules:["widow"],prompt:l("Is this help for a widow? You can skip this.","இந்த உதவி கணவரை இழந்தவருக்காகவா? விருப்பமில்லை என்றால் தவிர்க்கலாம்.","क्या यह सहायता किसी विधवा के लिए है? चाहें तो छोड़ दें।")},
  {field:"pregnant",rules:["pregnant"],prompt:l("Is this help for someone who is pregnant?","இந்த உதவி கர்ப்பிணிக்காகவா?","क्या यह सहायता गर्भवती के लिए है?")},
  {field:"nursingMother",rules:["nursingMother"],prompt:l("Is this help for a nursing mother?","இந்த உதவி பாலூட்டும் தாய்க்காகவா?","क्या यह सहायता स्तनपान कराने वाली माँ के लिए है?")},
  {field:"newbornFamily",rules:["newbornFamily"],prompt:l("Is there a newborn in the family?","குடும்பத்தில் புதிதாகப் பிறந்த குழந்தை உள்ளதா?","क्या परिवार में नवजात बच्चा है?")},
  {field:"girlChild",rules:["girlChild"],prompt:l("Is this help for a girl child?","இந்த உதவி பெண் குழந்தைக்காகவா?","क्या यह सहायता बालिका के लिए है?")},
  {field:"shgMember",rules:["shgMember"],prompt:l("Are you a self-help-group member?","நீங்கள் சுய உதவிக் குழு உறுப்பினரா?","क्या आप स्वयं सहायता समूह के सदस्य हैं?")},
  {field:"exServiceman",rules:["exServiceman"],prompt:l("Are you an ex-serviceman?","நீங்கள் முன்னாள் ராணுவத்தினரா?","क्या आप भूतपूर्व सैनिक हैं?")},
  {field:"unorganisedWorker",rules:["unorganisedWorker"],prompt:l("Are you an unorganised worker?","நீங்கள் அமைப்புசாரா தொழிலாளரா?","क्या आप असंगठित कामगार हैं?")},
  {field:"rationCard",rules:["rationCards"],prompt:l("Is your ration card PHH, AAY or NPHH? You can say you don't know.","உங்கள் குடும்ப அட்டை PHH, AAY அல்லது NPHH வகையா? தெரியவில்லை என்றும் சொல்லலாம்.","आपका राशन कार्ड PHH, AAY या NPHH है? पता नहीं भी कह सकते हैं।")},
  {field:"crop",rules:["crops"],prompt:l("Which crop do you grow?","நீங்கள் என்ன பயிர் செய்கிறீர்கள்?","आप कौन सी फसल उगाते हैं?")},
];

/** New-controller hook. Ask only about relevant, not already excluded schemes.
 * A skipped fact remains unknown and is never asked a second time. */
export function nextDecidingQuestion(profile: Profile, schemes: readonly Scheme[] = SCHEMES): DecidingQuestion | undefined {
  const p = inferProfile(profile);
  const pool = candidateSchemes(p, schemes).filter(s => evaluate(s,p).target > 0 || (p.need !== undefined && p.need !== "any"));
  for (const q of QUESTIONS) {
    if (q.field === "student" && p.studentChild !== undefined) continue;
    if (q.field === "schoolClass" && p.childClass !== undefined) continue;
    if (q.field === "educationLevel" && p.childClass !== undefined) continue;
    if (p[q.field] !== undefined || p.skippedFacts?.includes(q.field)) continue;
    const affected = pool.filter(s => q.rules.some(key => (s.elig as Record<string,unknown>)[key] !== undefined)).length;
    if (affected) return {field:q.field,prompt:q.prompt,affected};
  }
  return undefined;
}
