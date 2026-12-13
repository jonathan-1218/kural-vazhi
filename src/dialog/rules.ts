import { matchByName, parseChoice, parseCommand, parseMobile, parseProfile, parseSkip, tokenize } from "../parser";
import type { Facts, TurnRequest, TurnResponse } from "./types";
import { asksAboutDocs, asksAboutGroup, DOCS_LATER, DOCS_WHICH, faqReply, GROUP_REPLY } from "./faq";

const QUESTION = /\?|^(what|how|where|when|which|who|why|can|is|does|do)\b|என்ன|எப்படி|எங்கே|எவ்வளவு|யார்|ஏன்|enna|eppadi|evlo|क्या|कैसे|कहाँ|कितना|कितने|कौन|क्यों|kya|kaise|kitna|சொல்லுங்க|சொல்லு|பத்தி|பற்றி|sollunga|pathi|patthi|बताइए|बताओ|बताएं|बारे में|batao|bataiye|tell me|explain|what about/i;
const CORRECTION = /^(no|nope|wait|sorry|actually|correction|not)\b|^(இல்ல|இல்லை|illa|தப்பு|மன்னிக்க)|^(नहीं|नही|गलत|ग़लत|nahi)|\b(i mean|i meant|actually|correction)\b|திருத்தம்|thiruttham|thirutham|सुधार/i;

/** Deterministic turn: the same shape the model returns, so the app works the same with or without a key. */
export function ruleTurn(req: TurnRequest): TurnResponse {
  const t = req.transcript.trim();
  const base = { facts: {} as Facts, source: "rules" as const };
  const cmd = parseCommand(t);
  if (cmd === "stop") return { ...base, intent: "stop" };
  const names = req.candidates.map((c) => [c.name, ...(c.aliases ?? [])]);
  const named = names.length ? matchByName(t, names) : undefined;
  // "பிஎம் கிசான் என்ன" is short and contains "என்ன" (a repeat word), but it names a scheme: it is a question about it
  if (cmd === "repeat" && !(named && QUESTION.test(t))) return { ...base, intent: "repeat" };
  if (named && QUESTION.test(t)) return { ...base, intent: "ask_about_scheme", schemeId: req.candidates[named - 1].id };
  // a correction while choosing ("one acre owned…") changes the facts first; its number is not a choice
  const heard = parseProfile(t);
  const land = ["landTenure", "ownedAcres", "leasedAcres", "landAcres"].some((k) => k in heard); // "ஒரு ஏக்கர் சொந்தம்" is a fact about land, never "number 1"
  const restates = Object.keys(heard).length > 0 && (CORRECTION.test(t) || land || tokenize(t).length >= 4); // a long sentence of facts is not "number 2", with or without the word "correction"
  if (req.asking === "choose" && !restates) {
    const k = parseChoice(t, req.candidates.length) ?? named;
    if (k) return { ...base, intent: "choose_scheme", schemeId: req.candidates[k - 1].id };
  }
  if (asksAboutDocs(t) && (QUESTION.test(t) || t.split(/\s+/).length <= 3) && Object.keys(parseProfile(t)).length === 0) {
    if (req.candidates.length === 1) return { ...base, intent: "ask_about_scheme", schemeId: req.candidates[0].id };
    return { ...base, intent: "smalltalk", reply: (req.candidates.length ? DOCS_WHICH : DOCS_LATER)[req.lang] };
  }
  const mobile = req.asking !== "form:mobile" && tokenize(t).join("").match(/\d{10}/) ? parseMobile(t) : undefined;
  if (mobile) return { ...base, intent: "give_form_detail", form: { mobile } };
  if (parseSkip(t)) return { ...base, intent: "describe_situation" };
  if (asksAboutGroup(t)) return { ...base, intent: "smalltalk", reply: GROUP_REPLY[req.lang] }; // a question about a group is not a fact about the speaker
  const facts = parseProfile(t) as Facts;
  const any = Object.keys(facts).length > 0;
  if (any && CORRECTION.test(t)) return { ...base, intent: "correction", facts };
  if (!any) { const reply = faqReply(t, req.lang, QUESTION.test(t)); if (reply) return { ...base, intent: "smalltalk", facts, reply }; }
  return { ...base, intent: any ? "describe_situation" : "smalltalk", facts };
}
