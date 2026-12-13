import type { Profile, Scheme, UiLang } from "./types";
import { evaluate } from "./matcher";

export interface SheetPart { title: string; lines: string[] }
export interface Combined { names: string[]; docs: string[]; apply: string[]; extras: SheetPart[]; links: Array<{ name: string; url: string }> }

/**
 * One handout for up to two schemes. Documents are de-duplicated (a document both need is listed once);
 * removing a scheme drops the documents only it needed. Screen, print and share all read this one result.
 * `labels` are the already-translated headings so this module stays free of UI strings.
 */
export function combine(list: Scheme[], pr: Profile, u: UiLang, labels: { still: string; src: string; fees: string; checked: string; unverified: string; shield: string }): Combined {
  const seen = new Set<string>();
  const docs: string[] = [];
  for (const s of list) for (const d of s.docs) if (!seen.has(d.en)) { seen.add(d.en); docs.push(d[u]); }
  const multi = list.length > 1;
  const tag = (s: Scheme, line: string) => (multi ? `${s.name[u]}: ${line}` : line);
  const still = list.flatMap((s) => [...evaluate(s, pr).missing.map((m) => m[u]), ...s.conditions.map((c) => c[u])].map((l) => tag(s, l)));
  const extras: SheetPart[] = [];
  if (still.length) extras.push({ title: labels.still, lines: still });
  extras.push({ title: labels.src, lines: list.flatMap((s) => [tag(s, `${s.source} · ${labels.checked} ${s.verified}`), ...(s.needsVerification ? [tag(s, labels.unverified)] : [])]) });
  extras.push({ title: labels.fees, lines: [labels.shield] });
  return { names: list.map((s) => s.name[u]), docs, apply: list.map((s) => tag(s, s.apply[u])), extras, links: list.map((s) => ({ name: s.name[u], url: s.portal })) };
}
