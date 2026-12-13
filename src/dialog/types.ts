import type { Profile, UiLang } from "../types";

export const INTENTS = ["describe_situation", "ask_about_scheme", "choose_scheme", "give_form_detail", "correction", "repeat", "stop", "smalltalk"] as const;
export type Intent = (typeof INTENTS)[number];

/** Facts the dialog layer may set. Never eligibility, never Aadhaar. */
export type Facts = Pick<Profile, "name" | "age" | "occupation" | "jobId" | "landAcres" | "landTenure" | "ownedAcres" | "leasedAcres" | "income" | "incomeAmount" | "widow" | "elderly" | "studentChild" | "childClass" | "girlChild" | "state" | "gender" | "disability" | "disabilityPercent" | "pregnant" | "community" | "taxpayer" | "bpl">;
export interface FormFacts { name?: string; district?: string; mobile?: string }

export interface Candidate { id: string; name: string; benefit: string; /** the name in the other languages, so "PM Kisan" is found in a Tamil conversation */ aliases?: string[] }

/** What one turn sends: the words, what we know, which schemes are on the table, and the language. */
export interface TurnRequest {
  transcript: string;
  lang: UiLang;
  facts: Facts;
  /** What the app just asked ("age", "land", "choose", "form:mobile" ...). */
  asking: string;
  candidates: Candidate[];
}

/** What one turn returns. `reply` is at most two sentences and only ever uses the data it was given. */
export interface TurnResponse {
  intent: Intent;
  facts: Facts;
  form?: FormFacts;
  /** The answer restated in plain English words and digits, for the deterministic parser. */
  normalized?: string;
  schemeId?: string;
  reply?: string;
  source: "llm" | "rules";
}

export interface LLMClient { turn(req: TurnRequest): Promise<TurnResponse | undefined> }
