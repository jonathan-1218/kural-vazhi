export type LangCode =
  | "ta" | "hi" | "hinglish" | "en"
  | "te" | "kn" | "ml" | "bn" | "mr" | "gu" | "pa" | "as" | "ur";

/** Languages the on-screen and spoken prompts are fully written in. */
export type UiLang = "ta" | "hi" | "en";

export interface Profile {
  name?: string;
  /** What they are looking for (see needs.ts). */
  need?: string;
  /** A known profession (see jobs.ts), or free text for anything else. Never rejected. */
  jobId?: string;
  jobText?: string;
  age?: number;
  occupation?: "farmer" | "worker" | "other";
  /** Land worked, whoever holds it. Says nothing about ownership. */
  landAcres?: number;
  /** Who holds it. Only "owned" or "both" meets a family-ownership rule; absent or "unsure" is unknown, not a no. */
  landTenure?: "owned" | "leased" | "both" | "unsure";
  ownedAcres?: number;
  leasedAcres?: number;
  income?: "low" | "medium" | "high";
  widow?: boolean;
  elderly?: boolean;
  studentChild?: boolean;
  student?: boolean;
  schoolClass?: number;
  educationLevel?: "school" | "college" | "diploma" | "iti";
  governmentSchool?: boolean;
  schoolHistoryEligible?: boolean;
  nursingMother?: boolean;
  newbornFamily?: boolean;
  deserted?: boolean;
  orphan?: boolean;
  unorganisedWorker?: boolean;
  welfareBoardMember?: boolean;
  shgMember?: boolean;
  exServiceman?: boolean;
  rationCard?: "PHH" | "AAY" | "NPHH";
  crop?: string;
  childClass?: number;
  girlChild?: boolean;
  state?: "TN" | "other";
  /** Facts from speech used by the structured scheme rules. Never asked as a form; only kept if said. */
  gender?: "female" | "male" | "transgender";
  disability?: boolean;
  disabilityPercent?: number;
  pregnant?: boolean;
  community?: "BC" | "MBC" | "DNC" | "SC" | "ST" | "minority" | "general";
  /** Annual family income in rupees, when a number was said. */
  incomeAmount?: number;
  incomeMin?: number;
  incomeMax?: number;
  /** Someone in the family pays income tax (excludes PM-KISAN). Absent means not said. */
  taxpayer?: boolean;
  /** An explicit BPL card or list entry; "low income" alone never sets this. */
  bpl?: boolean;
  /** Optional questions the person chose to skip, so they are not asked again. */
  skipped?: Slot[];
  /** Additional deciding facts explicitly skipped; their eligibility stays unknown. */
  skippedFacts?: string[];
}

export type Slot = "name" | "need" | "occupation" | "age" | "land" | "tenure" | "income" | "state";

export interface L3 {
  en: string;
  ta: string;
  hi: string;
}

/** Structured eligibility from data/schemes. A key that is absent means "no rule". */
export interface Eligibility {
  minAge?: number; maxAge?: number;
  gender?: "female" | "male" | "transgender";
  widow?: boolean; bpl?: boolean; disability?: boolean; minDisability?: number;
  pregnant?: boolean; student?: boolean; girlChild?: boolean;
  maxIncome?: number; occupations?: string[]; landOwner?: boolean; notTaxpayer?: boolean;
  community?: string[];
  minClass?: number; maxClass?: number;
  educationLevels?: NonNullable<Profile["educationLevel"]>[];
  schoolHistoryEligible?: boolean;
  nursingMother?: boolean; newbornFamily?: boolean; deserted?: boolean; orphan?: boolean;
  unorganisedWorker?: boolean; welfareBoardMember?: boolean; shgMember?: boolean; exServiceman?: boolean;
  rationCards?: NonNullable<Profile["rationCard"]>[];
  crops?: string[];
  /** Strict ceiling for sources that say "less than", rather than "up to". */
  incomeExclusive?: boolean;
}

export interface Scheme {
  id: string;
  /** Position in the data files: Tamil Nadu first within each category. */
  order: number;
  category: string;
  name: L3;
  benefit: L3;
  docs: L3[];
  apply: L3;
  /** Conditions code cannot check; read out as "please confirm". */
  conditions: L3[];
  elig: Eligibility;
  /** Set for state schemes; shown only when the person's state matches. */
  state?: "TN";
  /** Official page the facts were checked against, and the date of that check. */
  source: string;
  /** Where to apply online: the official portal, else the page the facts were checked against. */
  portal: string;
  verified: string;
  needsVerification: boolean;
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
