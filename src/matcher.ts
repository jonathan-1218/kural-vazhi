import { SCHEMES } from "./schemes";
import type { Profile, Scheme } from "./types";

/** Rule-based matching. Pure function, no network, no keys. Most specific schemes first; the list is capped so it stays easy to hear and tap. */
export function matchSchemes(profile: Profile, limit = 5): Scheme[] {
  return SCHEMES.filter((s) => s.eligible(profile)).sort((a, b) => a.priority - b.priority).slice(0, limit);
}
