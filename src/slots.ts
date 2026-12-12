import type { Profile, Slot } from "./types";

const filled = (p: Profile, s: Slot): boolean => {
  if (p.skipped?.includes(s)) return true;
  if (s === "name") return !!p.name;
  if (s === "need") return !!p.need;
  if (s === "age") return p.age !== undefined;
  if (s === "occupation") return !!p.occupation;
  if (s === "land") return p.landAcres !== undefined;
  if (s === "tenure") return p.landTenure !== undefined;
  if (s === "income") return p.income !== undefined;
  return p.state !== undefined;
};

/** Questions in the order they are asked. Land is only asked of farmers. */
const slotsFor = (p: Profile): Slot[] => ["name", "need", "age", "occupation", ...(p.occupation === "farmer" ? (p.landAcres === 0 ? (["land"] as Slot[]) : (["land", "tenure"] as Slot[])) : []), "income", "state"];

/** What to ask next. Anything the person already said (in any order), or skipped, is not asked again. */
export const nextSlot = (p: Profile): Slot | undefined => slotsFor(p).find((s) => !filled(p, s));

/**
 * Whole-interview progress, computed from the slots still needed so it never lies.
 * Until the work question is answered we cannot know if the land question comes, so the total is a range.
 */
export function interviewSteps(p: Profile): { n: number; total: string } {
  const slots = slotsFor(p);
  const done = slots.filter((s) => filled(p, s)).length;
  const n = Math.min(done + 1, slots.length);
  return { n, total: p.occupation ? String(slots.length) : `${slots.length}–${slots.length + 1}` };
}

/** Questions the person may skip: nothing in the matching depends on them being answered. */
export const OPTIONAL: Slot[] = ["need", "land", "tenure", "income", "state"];
