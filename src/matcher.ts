import { SCHEMES } from "./schemes";
import type { Profile, Scheme } from "./types";

/** Rule-based matching. Pure function, no network, no keys. */
export function matchSchemes(profile: Profile): Scheme[] {
  return SCHEMES.filter((s) => s.eligible(profile)).sort((a, b) => a.priority - b.priority);
}
