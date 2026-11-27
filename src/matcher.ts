import { SCHEMES } from "./schemes";
import type { L3, Profile, Scheme } from "./types";

/** Rule-based matching. Pure function, no network, no keys. Most specific schemes first; the list is capped so it stays easy to hear and tap. */
export function matchSchemes(profile: Profile, limit = 5): Scheme[] {
  return SCHEMES.filter((s) => s.eligible(profile)).sort((a, b) => a.priority - b.priority).slice(0, limit);
}

/** Schemes the person does not qualify for but is close to, with the reason. Never lists a scheme that is simply not relevant. */
export function explainMisses(profile: Profile, limit = 3): Array<{ scheme: Scheme; reason: L3 }> {
  const out: Array<{ scheme: Scheme; reason: L3 }> = [];
  for (const scheme of [...SCHEMES].sort((a, b) => a.priority - b.priority)) {
    if (scheme.state && scheme.state !== profile.state) continue;
    if (scheme.eligible(profile)) continue;
    const reason = scheme.why?.(profile);
    if (reason) out.push({ scheme, reason });
  }
  return out.slice(0, limit);
}
