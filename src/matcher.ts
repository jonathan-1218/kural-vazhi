import { SCHEMES } from "./schemes";
import { servesNeed, type NeedId } from "./needs";
import { jobById } from "./jobs";
import type { Basis, L3, Profile, Scheme, UiLang } from "./types";

/** Rule-based matching. Pure function, no network, no keys. Most specific schemes first; the list is capped so it stays easy to hear and tap. */
export function matchSchemes(profile: Profile, limit = 5, ignoreNeed = false): Scheme[] {
  const need = ignoreNeed ? undefined : (profile.need as NeedId | undefined);
  return SCHEMES.filter((s) => s.eligible(profile) && servesNeed(s.id, need)).sort((a, b) => a.priority - b.priority).slice(0, limit);
}

/** Schemes the person does not qualify for but is close to, with the reason. Never lists a scheme that is simply not relevant. */
export function explainMisses(profile: Profile, limit = 3): Array<{ scheme: Scheme; reason: L3 }> {
  const out: Array<{ scheme: Scheme; reason: L3 }> = [];
  for (const scheme of [...SCHEMES].sort((a, b) => a.priority - b.priority)) {
    if (scheme.state && scheme.state !== profile.state) continue;
    if (scheme.eligible(profile) || !servesNeed(scheme.id, profile.need as NeedId | undefined)) continue;
    const reason = scheme.why?.(profile);
    if (reason) out.push({ scheme, reason });
  }
  return out.slice(0, limit);
}

const L = (en: string, ta: string, hi: string): L3 => ({ en, ta, hi });
const FACT: Record<Exclude<Basis, unknown[]>, L3> = {
  farmer: L("farmer", "விவசாயி", "किसान"),
  worker: L("daily-wage worker", "தினக்கூலி தொழிலாளி", "दिहाड़ी मज़दूर"),
  job: L("", "", ""),
  low: L("low family income", "குறைந்த குடும்ப வருமானம்", "कम पारिवारिक आमदनी"),
  notHigh: L("family income not high", "அதிக வருமானம் இல்லை", "पारिवारिक आमदनी ज़्यादा नहीं"),
  widow: L("widow", "கணவரை இழந்தவர்", "विधवा"),
  student: L("child studying", "படிக்கும் குழந்தை", "पढ़ने वाला बच्चा"),
  girl: L("girl child", "பெண் குழந்தை", "बेटी"),
  tn: L("lives in Tamil Nadu", "தமிழ்நாட்டில் வசிப்பவர்", "तमिलनाडु के निवासी"),
  open: L("anyone can apply", "யார் வேண்டுமானாலும் விண்ணப்பிக்கலாம்", "कोई भी आवेदन कर सकता है"),
};

/** One fact per rule the scheme checks, but only facts the person actually gave. Never invents anything. */
function facts(s: Scheme, p: Profile, ui: UiLang): string[] {
  const out: string[] = [];
  for (const b of s.basis) {
    if (Array.isArray(b)) {
      const [, min, max] = b;
      if (p.age !== undefined) {
        const range = max === undefined
          ? { en: `${min} or older`, ta: `${min} வயது அல்லது மேல்`, hi: `${min} साल या ज़्यादा` }[ui]
          : { en: `${min} to ${max}`, ta: `${min} முதல் ${max} வரை`, hi: `${min} से ${max} तक` }[ui];
        out.push(`${{ en: "age", ta: "வயது", hi: "उम्र" }[ui]} ${p.age} (${range})`);
      } else if (p.elderly && min >= 60) out.push({ en: "senior citizen", ta: "முதியவர்", hi: "बुज़ुर्ग" }[ui]);
    } else if (b === "farmer" ? p.occupation === "farmer" || (p.landAcres ?? 0) > 0
      : b === "worker" ? p.occupation === "worker"
      : b === "job" ? !!p.jobId
      : b === "low" ? p.income === "low"
      : b === "notHigh" ? p.income === "low" || p.income === "medium"
      : b === "widow" ? p.widow
      : b === "student" ? p.studentChild
      : b === "girl" ? p.girlChild
      : b === "tn" ? p.state === "TN"
      : true) {
      out.push(b === "job" ? jobById(p.jobId)?.label[ui] ?? "" : FACT[b][ui]);
    }
  }
  return out.filter(Boolean);
}

/** "Because: farmer, low family income". Undefined when none of the scheme's facts is known. */
export function whyMatch(s: Scheme, p: Profile, ui: UiLang, because: string): string | undefined {
  const f = facts(s, p, ui);
  return f.length ? `${because}: ${f.join(", ")}` : undefined;
}
