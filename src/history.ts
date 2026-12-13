import type { FormValues, Profile, UiLang } from "./types";

/** Finished help sheets, kept only on this phone (localStorage). Never sent anywhere. */
export interface Saved { id: string; ts: number; lang: UiLang; schemeId: string; profile: Profile; form: FormValues; matched: string[];
  /** The schemes actually on the sheet when it was saved (one or two), after any removal. Older entries lack it. */
  chosen?: string[] }

const KEY = "kv-history";
const MAX = 30;
const ok = (x: unknown): x is Saved => !!x && typeof x === "object" && typeof (x as Saved).id === "string" && typeof (x as Saved).schemeId === "string" && typeof (x as Saved).ts === "number";

export function listHistory(): Saved[] {
  try { const a = JSON.parse(localStorage.getItem(KEY) || "[]"); return Array.isArray(a) ? a.filter(ok) : []; } catch { return []; }
}
const write = (a: Saved[]) => { try { localStorage.setItem(KEY, JSON.stringify(a.slice(0, MAX))); } catch { /* storage may be unavailable */ } };

/** Newest first. The same scheme with the same name and number replaces its older copy, so a retry does not pile up. */
export function addHistory(e: Omit<Saved, "id" | "ts">): void {
  const { skipped: _skipped, ...profile } = e.profile; // ponytail: the skipped list is dialogue state, not part of a sheet
  const same = (s: Saved) => s.schemeId === e.schemeId && s.form.name === e.form.name && s.form.mobile === e.form.mobile;
  write([{ ...e, profile, id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), ts: Date.now() }, ...listHistory().filter((s) => !same(s))]);
}
export const removeHistory = (id: string) => write(listHistory().filter((s) => s.id !== id));
export const clearHistory = () => { try { localStorage.removeItem(KEY); } catch { /* ignore */ } };
