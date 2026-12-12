import { ruleTurn } from "./rules";
import { grounded } from "./ground";
import type { Facts, LLMClient, TurnRequest, TurnResponse } from "./types";

export * from "./types";
export { ruleTurn } from "./rules";
export { answerFromData } from "./answer";
export { ServerLLM, validateTurn } from "./llm";
export { grounded } from "./ground";

/**
 * One dialog turn. Rules always run. The model (if any) is asked only when the rules found nothing useful
 * (smalltalk) or when `alwaysAsk` is set; its facts are merged under the rules' facts (rules win on conflict),
 * its reply survives only the grounding check. The model never decides eligibility: it returns facts, an intent and words.
 */
/** A model that fills every key reports "not said" as false or "". Only things actually said (true, a number, a word) are facts. */
const said = (f: Facts): Facts => Object.fromEntries(Object.entries(f).filter(([, v]) => v !== false && v !== "")) as Facts;

export async function dialogTurn(req: TurnRequest, llm?: LLMClient, alwaysAsk = false): Promise<TurnResponse> {
  const rules = ruleTurn(req);
  if (!llm || (!alwaysAsk && rules.intent !== "smalltalk")) return rules;
  const m = await llm.turn(req);
  if (!m) return rules;
  const useModel = rules.intent === "smalltalk";
  return {
    ...(useModel ? m : rules),
    facts: { ...said(m.facts), ...rules.facts },
    form: rules.form ?? m.form,
    normalized: m.normalized,
    schemeId: rules.schemeId ?? m.schemeId,
    reply: grounded(m.reply, req) || rules.reply,
    source: useModel ? "llm" : "rules",
  };
}
