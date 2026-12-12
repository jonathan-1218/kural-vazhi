// Mixed-language eval: what a person says (as a recogniser writes it) -> which language the app should
// answer in, and which facts it should take. Run: npm run eval. Writes docs/EVAL.md. Exit code 1 if
// accuracy falls below the floor, so a regression is caught; misses are listed, never hidden.
import { writeFileSync } from "node:fs";
import { parseProfile, turnLanguage } from "../src/parser";
import { ruleTurn } from "../src/dialog";
import type { LangCode, Profile } from "../src/types";

type Row = { say: string; app: LangCode; underway?: boolean; lang?: "ta" | "hi" | "en" | null; facts?: Partial<Profile>; intent?: string; kind: string };

const R: Row[] = [
  // Tamil script, plain
  { kind: "ta", say: "எனக்கு அறுபது வயசு, ரெண்டு ஏக்கர் நிலம் இருக்கு", app: "en", lang: "ta", facts: { age: 60, landAcres: 2, occupation: "farmer" } },
  { kind: "ta", say: "நான் விவசாயி", app: "en", lang: "ta", facts: { occupation: "farmer" } },
  { kind: "ta", say: "என் கணவர் இறந்துவிட்டார்", app: "ta", lang: null, facts: { widow: true, gender: "female" } },
  { kind: "ta", say: "என் பொண்ணு ஒன்பதாவது படிக்கிறா", app: "ta", lang: null, facts: { studentChild: true, childClass: 9, girlChild: true } },
  { kind: "ta", say: "நான் கட்டட தொழிலாளி", app: "ta", lang: null, facts: { occupation: "worker" } },
  { kind: "ta", say: "வருமானம் ரொம்ப கம்மி", app: "ta", lang: null, facts: { income: "low" } },
  { kind: "ta", say: "நான் மாற்றுத்திறனாளி 60 சதவீதம்", app: "ta", lang: null, facts: { disability: true, disabilityPercent: 60 } },
  { kind: "ta", say: "நான் கர்ப்பிணி", app: "ta", lang: null, facts: { pregnant: true, gender: "female" } },
  // Tamil with English loanwords (Tanglish in Tamil script)
  { kind: "ta+en", say: "எனக்கு டூ ஏக்கர் லேண்ட் இருக்கு", app: "ta", lang: null, facts: { landAcres: 2, occupation: "farmer" } },
  { kind: "ta+en", say: "நான் ஒரு பார்மர்", app: "ta", lang: null, facts: { occupation: "farmer" } },
  { kind: "ta+en", say: "என் டாட்டர் காலேஜ் படிக்கிறா", app: "ta", lang: null, facts: { studentChild: true, girlChild: true } },
  { kind: "ta+en", say: "நான் ஒரு விடோ", app: "ta", lang: null, facts: { widow: true } },
  { kind: "ta+en", say: "நான் கன்ஸ்ட்ரக்ஷன் வொர்க்கர்", app: "ta", lang: null, facts: { occupation: "worker" } },
  { kind: "ta+en", say: "நான் ரிட்டையர் ஆயிட்டேன்", app: "ta", lang: null, facts: { elderly: true } },
  { kind: "ta+en", say: "நான் ப்ரெக்னன்ட்", app: "ta", lang: null, facts: { pregnant: true } },
  { kind: "ta+en", say: "எனக்கு 45 வயசு, நான் ஹேண்டிகேப்", app: "ta", lang: null, facts: { age: 45, disability: true } },
  // Romanised Tamil (English recogniser hearing Tamil)
  { kind: "ta-roman", say: "enakku arubathu vayasu", app: "en", lang: "ta", facts: { age: 60 } },
  { kind: "ta-roman", say: "naan vivasayi enakku rendu acre nilam irukku", app: "en", lang: "ta", facts: { occupation: "farmer", landAcres: 2 } },
  { kind: "ta-roman", say: "varumanam kammi", app: "en", lang: "ta", facts: { income: "low" } },
  { kind: "ta-roman", say: "en ponnu school la padikkiraa", app: "en", lang: null, facts: { girlChild: true, studentChild: true } },
  { kind: "ta-roman", say: "naan kooli vela seiren", app: "en", lang: null, facts: { occupation: "worker" } },
  { kind: "ta-roman", say: "illai enakku nilam illai", app: "en", lang: "ta", facts: { landAcres: 0 } },
  // Keyless hardening: slang, Tanglish, no-land, mixed speech
  { kind: "ta-slang", say: "எனக்கு நெலம் இல்ல தம்பி", app: "ta", lang: null, facts: { landAcres: 0 } },
  { kind: "ta-slang", say: "என் புருஷன் போயிட்டாரு நான் தனியா இருக்கேன்", app: "ta", lang: null, facts: { widow: true } },
  { kind: "ta-slang", say: "எனக்கு எம்பது வயசு ஆச்சு", app: "ta", lang: null, facts: { age: 80 } },
  { kind: "ta-slang", say: "வருமானம் ரொம்ப கம்மிங்க", app: "ta", lang: null, facts: { income: "low" } },
  { kind: "ta-slang", say: "பையன் பன்னெண்டாவது படிக்கறான்", app: "ta", lang: null, facts: { studentChild: true, childClass: 12 } },
  { kind: "tanglish", say: "enakku nalupathu vayasu", app: "en", lang: "ta", facts: { age: 40 } },
  { kind: "tanglish", say: "naan veetu velai pannuren", app: "en", lang: "ta", facts: { occupation: "worker" } },
  { kind: "tanglish", say: "no land only farming work", app: "en", lang: null, facts: { landAcres: 0 } },
  { kind: "hi", say: "मेरे पास ज़मीन नहीं है", app: "hi", lang: null, facts: { landAcres: 0 } },
  // Keyless second pass: income said as an amount, halves, corrections, more work words
  { kind: "ta-income", say: "மாசம் பத்தாயிரம் வருமானம் தான்", app: "ta", lang: null, facts: { incomeAmount: 120000, income: "low" } },
  { kind: "ta-income", say: "maasam ettayiram sambalam", app: "en", lang: "ta", facts: { incomeAmount: 96000 } },
  { kind: "hi-income", say: "साल में पचास हज़ार कमाते हैं", app: "hi", lang: null, facts: { incomeAmount: 50000 } },
  { kind: "en-income", say: "we earn about 1.5 lakh a year", app: "en", lang: null, facts: { incomeAmount: 150000 } },
  { kind: "ta-slang", say: "அரை ஏக்கர் நிலம் தான் இருக்கு", app: "ta", lang: null, facts: { landAcres: 0.5 } },
  { kind: "ta-slang", say: "அம்பது சென்ட் வயல்", app: "ta", lang: null, facts: { landAcres: 0.5 } },
  { kind: "ta-correction", say: "தப்பு, ரெண்டு ஏக்கர் இல்ல மூணு ஏக்கர்", app: "ta", lang: null, facts: { landAcres: 3 } },
  { kind: "ta-slang", say: "நான் கைம்பெண், கண்ணு தெரியாது", app: "ta", lang: null, facts: { widow: true, disability: true } },
  { kind: "ta-slang", say: "ஆட்டோ ஓட்டுறேன், வயசு நாப்பத்தஞ்சு", app: "ta", lang: null, facts: { occupation: "worker", age: 45 } },
  { kind: "hi", say: "मेरे पति नहीं रहे, मैं मज़दूरी करती हूँ", app: "hi", lang: null, facts: { widow: true, occupation: "worker" } },
  { kind: "hi", say: "हम एससी हैं, डेढ़ एकड़ ज़मीन है", app: "hi", lang: null, facts: { community: "SC", landAcres: 1.5 } },
  { kind: "en", say: "I am sixty and my wife is expecting", app: "en", lang: null, facts: { age: 60, pregnant: true } },
  // Dialects: Madurai, Kongu, Chennai Tamil; Bhojpuri, Awadhi, Haryanvi Hindi
  { kind: "ta-dialect", say: "ஏலே எனக்கு அறுவது வயசாச்சுலே", app: "ta", lang: null, facts: { age: 60 } },
  { kind: "ta-dialect", say: "எம் புருசன் தவறிட்டாரு, கூலிக்கு போறேனுங்க", app: "ta", lang: null, facts: { widow: true, occupation: "worker" } },
  { kind: "ta-dialect", say: "நெலம் கிலம் ஒண்ணும் இல்லப்பா, காசு பத்தல", app: "ta", lang: null, facts: { landAcres: 0, income: "low" } },
  { kind: "ta-dialect", say: "என் பையனுக்கு பத்து வயசு, எனக்கு நாப்பது", app: "ta", lang: null, facts: { age: 40 } },
  { kind: "ta-dialect", say: "பொண்ணு பிளஸ் டூ படிக்குது", app: "ta", lang: null, facts: { childClass: 12, girlChild: true } },
  { kind: "hi-dialect", say: "हमार उमर साठ बरस बा, मरदवा गुज़र गइलन", app: "hi", lang: null, facts: { age: 60, widow: true } },
  { kind: "hi-dialect", say: "दुई बीघा खेत बा, कमाई बहुते कम बा", app: "hi", lang: null, facts: { occupation: "farmer", income: "low" } },
  { kind: "hi-dialect", say: "मेरे बेटे की उम्र दस साल है, मेरी चालीस", app: "hi", lang: null, facts: { age: 40 } },
  { kind: "hi-dialect", say: "बहू पेट से है, गुजारा मुश्किल से होता है", app: "hi", lang: null, facts: { pregnant: true, income: "low" } },
  { kind: "hi-dialect", say: "छोरी इंटर में पढ़े है", app: "hi", lang: null, facts: { childClass: 12, girlChild: true } },
  // Hindi, Devanagari
  { kind: "hi", say: "मेरी उम्र पचपन साल है और मैं किसान हूँ", app: "en", lang: "hi", facts: { age: 55, occupation: "farmer" } },
  { kind: "hi", say: "मेरे पास ढाई एकड़ ज़मीन है", app: "en", lang: "hi", facts: { landAcres: 2.5 } },
  { kind: "hi", say: "मैं विधवा हूँ", app: "hi", lang: null, facts: { widow: true, gender: "female" } },
  { kind: "hi", say: "मैं दिहाड़ी मजदूर हूँ", app: "hi", lang: null, facts: { occupation: "worker" } },
  { kind: "hi", say: "आमदनी बहुत कम है", app: "hi", lang: null, facts: { income: "low" } },
  { kind: "hi", say: "मैं गर्भवती हूँ", app: "hi", lang: null, facts: { pregnant: true } },
  { kind: "hi", say: "मेरी बेटी आठवीं में पढ़ती है", app: "hi", lang: null, facts: { girlChild: true, studentChild: true } },
  // Hindi with English loanwords in Devanagari
  { kind: "hi+en", say: "मेरे पास टू एकड़ लैंड है", app: "hi", lang: null, facts: { landAcres: 2 } },
  { kind: "hi+en", say: "मैं कंस्ट्रक्शन वर्कर हूँ", app: "hi", lang: null, facts: { occupation: "worker" } },
  { kind: "hi+en", say: "मेरी डॉटर कॉलेज में है", app: "hi", lang: null, facts: { girlChild: true, studentChild: true } },
  { kind: "hi+en", say: "मैं रिटायर हो गया हूँ", app: "hi", lang: null, facts: { elderly: true } },
  { kind: "hi+en", say: "मेरी वाइफ प्रेगनेंट है", app: "hi", lang: null, facts: { pregnant: true } },
  { kind: "hi+en", say: "मैं हैंडीकैप हूँ", app: "hi", lang: null, facts: { disability: true } },
  // Hinglish (romanised Hindi)
  { kind: "hinglish", say: "mera naam Ravi hai main kisan hoon", app: "en", lang: "hi", facts: { occupation: "farmer" } },
  { kind: "hinglish", say: "mere paas do acre zameen hai", app: "en", lang: "hi", facts: { landAcres: 2, occupation: "farmer" } },
  { kind: "hinglish", say: "meri umar saath saal hai", app: "en", lang: "hi", facts: { age: 60 } },
  { kind: "hinglish", say: "main dihadi mazdoor hoon", app: "hinglish", lang: null, facts: { occupation: "worker" } },
  { kind: "hinglish", say: "meri beti school mein padhti hai", app: "hinglish", lang: null, facts: { girlChild: true, studentChild: true } },
  { kind: "hinglish", say: "main vidhwa hoon mujhe pension chahiye", app: "hinglish", lang: null, facts: { widow: true } },
  { kind: "hinglish", say: "main divyang hoon", app: "hinglish", lang: null, facts: { disability: true } },
  // English
  { kind: "en", say: "I am 62 years old and I have 3 acres of land", app: "ta", lang: "en", facts: { age: 62, landAcres: 3, occupation: "farmer" } },
  { kind: "en", say: "I am a widow with low income", app: "ta", lang: "en", facts: { widow: true, income: "low" } },
  { kind: "en", say: "I work as a construction worker", app: "en", lang: null, facts: { occupation: "worker" } },
  { kind: "en", say: "my daughter studies in class 10", app: "en", lang: null, facts: { girlChild: true, studentChild: true, childClass: 10 } },
  { kind: "en", say: "I am disabled, 40 percent", app: "en", lang: null, facts: { disability: true, disabilityPercent: 40 } },
  { kind: "en", say: "I am pregnant", app: "en", lang: null, facts: { pregnant: true } },
  // Code-mixing that must NOT switch the language of a conversation under way
  { kind: "no-switch", say: "Tamil Nadu", app: "ta", underway: true, lang: null, facts: { state: "TN" } },
  { kind: "no-switch", say: "pension", app: "ta", underway: true, lang: null },
  { kind: "no-switch", say: "70", app: "hi", underway: true, lang: null },
  { kind: "no-switch", say: "I am retired", app: "ta", underway: true, lang: null, facts: { elderly: true } },
  { kind: "no-switch", say: "yes", app: "hi", underway: true, lang: null },
  { kind: "no-switch", say: "தமிழ்நாடு", app: "en", underway: true, lang: null, facts: { state: "TN" } },
  { kind: "no-switch", say: "किसान", app: "en", underway: true, lang: null, facts: { occupation: "farmer" } },
  { kind: "no-switch", say: "what documents do I need for PM Kisan?", app: "en", underway: true, lang: null },
  { kind: "no-switch", say: "low", app: "ta", underway: true, lang: null, facts: { income: "low" } },
  // A real switch while under way: a whole sentence in another language
  { kind: "switch", say: "நான் தமிழ்ல பேசுறேன் எனக்கு புரியல", app: "en", underway: true, lang: "ta" },
  { kind: "switch", say: "मुझे हिंदी में बात करनी है समझ नहीं आया", app: "en", underway: true, lang: "hi" },
  { kind: "switch", say: "I do not understand, please speak in English with me", app: "ta", underway: true, lang: "en" },
  // Dialog intents in mixed language
  { kind: "intent", say: "PM Kisan ku enna documents venum?", app: "ta", intent: "ask_about_scheme" },
  { kind: "intent", say: "PM Kisan-க்கு என்ன documents வேணும்?", app: "ta", intent: "ask_about_scheme" },
  { kind: "intent", say: "PM Kisan ke liye kya documents chahiye?", app: "hinglish", intent: "ask_about_scheme" },
  { kind: "intent", say: "இல்லை, எனக்கு 50 வயசு", app: "ta", intent: "correction", facts: { age: 50 } },
  { kind: "intent", say: "नहीं, मेरी उम्र पचास है", app: "hi", intent: "correction", facts: { age: 50 } },
  { kind: "intent", say: "no, I am 50", app: "en", intent: "correction", facts: { age: 50 } },
  { kind: "intent", say: "நிறுத்து", app: "ta", intent: "stop" },
  { kind: "intent", say: "फिर से बोलो", app: "hi", intent: "repeat" },
  { kind: "intent", say: "theriyala", app: "ta", intent: "describe_situation" },
];

const CANDS = [{ id: "pm-kisan", name: "PM-KISAN", names: ["PM-KISAN", "PM Kisan", "பிஎம் கிசான்", "पीएम किसान"] }];
const sub = (got: Record<string, unknown>, want: Record<string, unknown>) => Object.entries(want).every(([k, v]) => got[k] === v);

let pass = 0;
const misses: string[] = [];
const byKind = new Map<string, [number, number]>();
for (const r of R) {
  const why: string[] = [];
  if (r.lang !== undefined) {
    const got = turnLanguage(r.say, r.app, !!r.underway) ?? null;
    if (got !== r.lang) why.push(`lang ${got} (want ${r.lang})`);
  }
  if (r.facts && !r.intent) {
    const got = parseProfile(r.say) as Record<string, unknown>;
    if (!sub(got, r.facts)) why.push(`facts ${JSON.stringify(got)} (want ${JSON.stringify(r.facts)})`);
  }
  if (r.intent) {
    const d = ruleTurn({ transcript: r.say, lang: r.app, facts: {}, asking: "need", candidates: CANDS as never });
    if (d.intent !== r.intent) why.push(`intent ${d.intent} (want ${r.intent})`);
    if (r.facts && !sub(d.facts as Record<string, unknown>, r.facts)) why.push(`facts ${JSON.stringify(d.facts)}`);
  }
  const k = byKind.get(r.kind) ?? [0, 0];
  k[1]++;
  if (why.length === 0) { pass++; k[0]++; } else misses.push(`| ${r.kind} | ${r.say} | ${why.join("; ").replace(/\|/g, "/")} |`);
  byKind.set(r.kind, k);
}

const pct = Math.round((pass / R.length) * 100);
const md = `# Mixed-language eval

Generated by \`npm run eval\` (scripts/eval.ts). Each row is text as a speech recogniser would write it,
checked for the language the app should answer in, the facts it should take, and the dialog intent.
These are typed transcripts, not audio: they test understanding, not the recogniser.

**${pass} / ${R.length} pass (${pct}%).**

| Kind | Pass |
|---|---|
${[...byKind].map(([k, [p, n]]) => `| ${k} | ${p} / ${n} |`).join("\n")}

## Misses

${misses.length ? "| Kind | Said | What went wrong |\n|---|---|---|\n" + misses.join("\n") : "None."}
`;
writeFileSync(new URL("../docs/EVAL.md", import.meta.url), md);
console.log(`eval: ${pass}/${R.length} (${pct}%)`);
for (const m of misses) console.log("MISS " + m);
if (pct < 90) process.exit(1);
