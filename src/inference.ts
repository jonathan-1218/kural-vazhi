import { JOBS, jobById } from "./jobs";
import type { Profile } from "./types";

/** Explicit rupee intervals keep uncertainty at a ceiling inside the interval. */
export function parseIncomeInterval(text: string): Profile | undefined {
  const t = text.toLowerCase().replace(/,/g, "");
  const band = t.match(/(?:annual income band|income between)\s+(\d+)\s*(?:-|and)\s*(\d+)/);
  const over = t.match(/annual income above\s+(\d+)/);
  if (over) return {incomeMin:Number(over[1])+1,income:"high"};
  if (!band) return undefined;
  const min = Number(band[1]), max = Number(band[2]);
  return min <= max ? {incomeMin:min,incomeMax:max,income:max <= 100000 ? "low" : max <= 500000 ? "medium" : "high"} : undefined;
}

/** Conservative, recomputed derivations. Never turn a social category into income,
 * an occupation into land ownership, or retirement into a person's age. */
export function inferProfile(input: Profile): Profile {
  const p = { ...input, ...(input.skipped ? { skipped: [...input.skipped] } : {}) };
  const job = jobById(p.jobId);
  if (p.occupation === undefined && job) p.occupation = job.category;
  if (p.student === undefined && (p.jobId === "student" || p.educationLevel !== undefined || p.schoolClass !== undefined)) p.student = true;
  if (p.student && p.occupation === undefined) { p.occupation = "other"; p.jobId ??= "student"; }
  if (p.educationLevel === undefined && p.schoolClass !== undefined) p.educationLevel = "school";
  if (p.age !== undefined) p.elderly = p.age >= 60;
  if (p.gender === undefined && (p.widow || p.pregnant || p.nursingMother || p.deserted)) p.gender = "female";
  if (p.disability === undefined && p.disabilityPercent !== undefined) p.disability = p.disabilityPercent > 0;
  return p;
}

/** Extend speech facts without treating a relative's situation as the speaker's. */
export function inferSpokenFacts(text: string, original: Profile): Profile {
  const p = { ...original };
  const interval = parseIncomeInterval(text);
  if (interval) { delete p.incomeAmount; Object.assign(p,interval); }
  const t = text.toLowerCase();
  const relative = /\b(my daughter|my son|my wife|my mother|my child|meri beti|mera beta)\b|என்\s*(மகள்|மகன்|மனைவி|குழந்தை)|மவன்|மவள்|பொண்ணு|பையன்|மகன்|மகள்|बिटिया|बेटी|बेटा|मेरी\s*(बेटी|पत्नी|माँ)|मेरा\s*बेटा/.test(t);
  if (relative && p.jobId === "student") { delete p.jobId; delete p.occupation; }
  const set = (pattern: RegExp, field: keyof Profile) => {
    const match = pattern.exec(t);
    if (relative || !match) return;
    const before = t.slice(Math.max(0, match.index - 18), match.index);
    const after = t.slice(match.index + match[0].length, match.index + match[0].length + 24);
    const negative = /\b(not|never|no)\s+(an?\s+)?$/.test(before) || /இல்லை|இல்ல|नहीं|nahi/.test(after);
    Object.assign(p, { [field]: !negative });
  };
  if (!relative) {
    // A job stated in a longer answer must work just like the occupation buttons.
    // Avoid interpreting an incidental hospital/office mention as employment.
    const selfWork = /\b(i am|i'm|i work|im a|main|mein|naan)\b|நான்|मैं/.test(t) || t.trim().split(/\s+/).length <= 3;
    if (selfWork && !p.jobId) {
      const job = JOBS.find(j => !["student", "retired", "govt", "office"].includes(j.id) && [...j.words, ...(j.exact ?? [])].some(word => {
        const at = t.indexOf(word);
        if (at < 0 || /\b(not|no)\s+(an?\s+)?$/.test(t.slice(Math.max(0, at - 14), at))) return false;
        const preceding = t.slice(0, at);
        if (t.trim() !== word && !/\b(i am|i'm|im|i work as|naan)\s*(an?\s+|oru\s+)?$|நான்\s*(ஒரு\s*)?$|मैं\s*(एक\s*)?$/.test(preceding)) return false;
        return !/^[a-z]/.test(word) || ((at === 0 || !/[a-z]/.test(t[at-1])) && (at+word.length === t.length || !/[a-z]/.test(t[at+word.length])));
      }));
      if (job && !["farmer", "worker"].includes(job.id)) { p.jobId = job.id; p.occupation = job.category; }
    }
    if (/\b(farm labourer|farm laborer|agricultural labourer|agricultural laborer|khet mazdoor|kheti mazdoor)\b|விவசாயக்?\s*கூலி|விவசாயத்\s*தொழிலாள|खेतिहर\s*मजदूर|खेत\s*मज़?दूर/.test(t)) { p.jobId = "farm_worker"; p.occupation = "worker"; }
    if (/\b(college student|university student|degree student)\b|கல்லூரி\s*மாண|कॉलेज.*(छात्र|पढ़)|college.*(padik|padh)/.test(t)) { p.educationLevel = "college"; p.student = true; }
    if (/\bdiploma\b|டிப்ளமோ|डिप्लोमा/.test(t) && (p.jobId === "student" || /\b(studying|pursuing|enrolled|padikkiren|padh)\b|படிக்|படிப்ப|पढ़/.test(t))) { p.educationLevel = "diploma"; p.student = true; }
    if (/\biti student\b|ஐடிஐ.*படிக்|आईटीआई.*(छात्र|पढ़)/.test(t)) { p.educationLevel = "iti"; p.student = true; }
    if (p.jobId === "student" && p.childClass !== undefined) { p.schoolClass = p.childClass; }
  }
  set(/\b(deserted wife|deserted woman|husband abandoned me)\b|கணவரால்\s*கைவிடப்பட்ட|पति\s*ने\s*छोड़|pati ne chhod/, "deserted");
  set(/\b(orphan|anaath|anath)\b|அனாதை|अनाथ/, "orphan");
  set(/\b(nursing mother|breastfeeding|lactating mother)\b|பாலூட்டும்\s*தாய்|स्तनपान|doodh pilati/, "nursingMother");
  set(/\b(newborn|new born baby)\b|பிறந்த\s*குழந்தை|नवजात/, "newbornFamily");
  set(/\b(unorganised worker|unorganized worker)\b|அமைப்புசாரா.*தொழிலாள|असंगठित.*(कामगार|मजदूर)/, "unorganisedWorker");
  set(/\b(i am a shg member|self help group member)\b|சுய\s*உதவிக்?\s*குழு.*உறுப்பின|स्वयं\s*सहायता\s*समूह.*सदस्य/, "shgMember");
  set(/\b(ex serviceman|ex-serviceman|military veteran)\b|முன்னாள்\s*ராணுவ|भूतपूर्व\s*सैनिक|पूर्व\s*सैनिक/, "exServiceman");
  const card = t.match(/\b(nphh|phh|aay)\b/);
  if (card && /card|ration|அட்டை|ரேஷன்|कार्ड|राशन/.test(t) && !/\b(no|not|without)\b|இல்லை|नहीं/.test(t)) p.rationCard = card[1].toUpperCase() as Profile["rationCard"];
  return relative ? p : inferProfile(p);
}
