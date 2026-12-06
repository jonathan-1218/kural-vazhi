/**
 * Opt-in feedback, kept only on this phone. Nothing is sent anywhere: the person can export it as a JSON
 * file and share it themselves (e.g. during a user test). No name, mobile or profile is stored, only
 * whether the app helped, an optional short note, the language and the date.
 */
export interface Feedback { at: string; lang: string; useful: boolean; note: string }

const CONSENT = "kv-fb-consent";
const DATA = "kv-feedback";
const store = () => { try { return localStorage; } catch { return undefined; } };

export const hasConsent = () => store()?.getItem(CONSENT) === "1";
export function setConsent(on: boolean) {
  const s = store();
  if (!s) return;
  if (on) s.setItem(CONSENT, "1");
  else { s.removeItem(CONSENT); s.removeItem(DATA); } // withdrawing consent deletes what was saved
}

export function listFeedback(): Feedback[] {
  try { const v = JSON.parse(store()?.getItem(DATA) || "[]"); return Array.isArray(v) ? v : []; } catch { return []; }
}

/** Saves one entry if consent was given. Notes are cut to 500 characters and long digit runs are masked. */
export function addFeedback(useful: boolean, note: string, lang: string, now = new Date()): boolean {
  if (!hasConsent()) return false;
  const clean = note.replace(/\d[\d\s-]{5,}\d/g, "[number removed]").trim().slice(0, 500);
  const all = [...listFeedback(), { at: now.toISOString(), lang, useful, note: clean }];
  store()?.setItem(DATA, JSON.stringify(all.slice(-200)));
  return true;
}

export const exportJson = () => JSON.stringify({ app: "kural-vazhi", exported: new Date().toISOString(), feedback: listFeedback() }, null, 2);
