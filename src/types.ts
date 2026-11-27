export type LangCode =
  | "ta" | "hi" | "hinglish" | "en"
  | "te" | "kn" | "ml" | "bn" | "mr" | "gu" | "pa" | "as" | "ur";

/** Languages the on-screen and spoken prompts are fully written in. */
export type UiLang = "ta" | "hi" | "en";

export interface Profile {
  name?: string;
  /** A known profession (see jobs.ts), or free text for anything else. Never rejected. */
  jobId?: string;
  jobText?: string;
  age?: number;
  occupation?: "farmer" | "worker" | "other";
  landAcres?: number;
  income?: "low" | "medium" | "high";
  widow?: boolean;
  elderly?: boolean;
  studentChild?: boolean;
  childClass?: number;
  girlChild?: boolean;
  state?: "TN" | "other";
}

export type Slot = "name" | "occupation" | "age" | "land" | "income" | "state";

export interface L3 {
  en: string;
  ta: string;
  hi: string;
}

export interface Scheme {
  id: string;
  priority: number;
  name: L3;
  benefit: L3;
  docs: L3[];
  /** Official page the facts were checked against, and the date of that check. */
  source: string;
  verified: string;
  /** Where and how to apply, from the official page. */
  apply: L3;
  /** Set for state schemes; shown only when the person's state matches. */
  state?: "TN";
  eligible: (p: Profile) => boolean;
  /** Why the person does NOT qualify, when it is close (age, income, class). Undefined when the scheme is simply not relevant. */
  why?: (p: Profile) => L3 | undefined;
}

export interface FormValues {
  name?: string;
  district?: string;
  mobile?: string;
}

export type Phase = "welcome" | "problem" | "followup" | "results" | "form" | "done";

export interface Button {
  label: string;
  /** Text injected as if the user had said it. */
  send: string;
  kind?: "yes" | "no" | "option";
}

export interface Msg {
  who: "app" | "user";
  text: string;
}
