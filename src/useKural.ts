import { useCallback, useEffect, useRef, useState } from "react";
import { DEMO_FLOW, STRINGS, incomeLabel, langInfo, occupationLabel } from "./lang";
import { JOB_OPTIONS, jobById } from "./jobs";
import type { Strings } from "./lang";
import { evaluate, explainMisses, matchSchemes } from "./matcher";
import { SCHEMES } from "./schemes";
import { ServerLLM, answerFromData, dialogTurn, type Facts } from "./dialog";
import {
  cleanDistrict, cleanName, detectLanguage, spokenLanguage, turnLanguage, parseAge, parseChoice, parseCommand, parseJob, parseNameAnswer,
  matchByName, parseTenureAnswer, type Tenure, parseDigits, parseIncome, parseIncomeAnswer, parseUnknownSlots, parseMobile, parseLand, parseSkip, parseState, parseYesNo, parseGenderWord, parseProfile, parseNumber,
} from "./parser";
import { jobSpoken } from "./jobs";
import { NEEDS, needById, needSpoken, parseNeed } from "./needs";
import { nextSlot, nextDecidingQuestion, type DecidingQuestion } from "./slots";
import { inferProfile, parseIncomeInterval } from "./inference";
import { hasVoice, isNativeApp, meter, meterEnabled, speechSupported } from "./speech";
import { engine } from "./engine";
import { isEcho, stripFillers } from "./noise";
import type { Button, FormValues, L3, LangCode, Msg, Phase, Profile, Scheme, Slot, UiLang } from "./types";

// -------------------------------------------------------------------- control flow

class Cancelled extends Error {}
class Stopped extends Error {}
class Restart extends Error {}
class GoBack extends Error {}
/** A spoken correction changed the list: go back and re-rank before reading or choosing anything. */
class Rerank extends Error {}

const NOISY_LEVEL = 0.05;
/** How long to keep listening in silence before saying "take your time". */
const SILENCE_PATIENCE_MS = 15000;
const STORE_KEY = "kural-vazhi-v1";
const SKIP = "skip" as const;
/** Optional questions accept "skip" / "I don't know" before anything else is tried. */
const skippable = <T,>(parse: (text: string) => T | undefined) => (text: string): T | typeof SKIP | undefined => (parseSkip(text) ? SKIP : parse(text));
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
/** The first sentence of a scheme's benefit: enough to decide, short enough to follow by ear. The card shows the rest. */
const listSignature = (p: Profile) => matchSchemes(p).map((x) => x.id).join(",") + "|" + explainMisses(p, 8).map((m) => m.scheme.id).join(",");
const brief = (t: string) => { const m = t.match(/^.+?[.।](?=\s|$)/u); return m ? m[0] : t; };

interface Input {
  text: string;
  alts: string[];
  confidence: number;
  source: "voice" | "ui";
  error?: string;
}

type HistoryItem = { kind: "slot"; slot: Slot } | { kind: "form"; key: keyof FormValues } | { kind: "fact"; field: keyof Profile };

function initialLang(): LangCode {
  try {
    const url = new URLSearchParams(window.location.search).get("lang");
    if (url) return url as LangCode;
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) || "{}").lang;
    if (saved) return saved as LangCode;
  } catch { /* ignore */ }
  const nav = (navigator.language || "").toLowerCase();
  if (nav.startsWith("hi")) return "hi";
  return "ta"; // Tamil first: the app starts in Tamil, and follows whatever language the person answers in
}

// ------------------------------------------------------------------------- hook

export function useKural() {
  const [lang, setLangState] = useState<LangCode>(initialLang);
  const [phase, setPhase] = useState<Phase>("welcome");
  const [caption, setCaption] = useState("");
  const [interim, setInterim] = useState("");
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [profile, setProfileState] = useState<Profile>({});
  const [schemes, setSchemes] = useState<Scheme[]>([]);
  const [selected, setSelectedState] = useState<Scheme | undefined>();
  const [form, setFormState] = useState<FormValues>({});
  const [buttons, setButtons] = useState<Button[]>([]);
  const [buttonsOnly, setButtonsOnly] = useState(false);
  const [notice, setNotice] = useState("");
  const ackNext = useRef(false);
  const ackIdx = useRef(0);
  const [noticeRetry, setNoticeRetry] = useState(false); // the notice is about voice: offer a Try again button
  const [log, setLog] = useState<Msg[]>([]);
  const [textMode, setTextModeState] = useState(!speechSupported);
  const [hasSaved, setHasSaved] = useState(false);
  const [nearMiss, setNearMiss] = useState<Array<{ id: string; name: L3; reason: L3 }>>([]);
  const [heard, setHeard] = useState(""); // what the recognizer heard last, shown so mistakes are visible
  const [waiting, setWaiting] = useState(false); // true while a getInput() is waiting for an answer
  const [demoAnswers, setDemoAnswers] = useState<string[]>([]);
  const demoModeRef = useRef(false);

  const langRef = useRef(lang);
  const profileRef = useRef<Profile>({});
  const formRef = useRef<FormValues>({});
  const llmRef = useRef(new ServerLLM()); // optional; switches itself off when the server has no key
  const selectedRef = useRef<Scheme | undefined>();
  const tokenRef = useRef(0);
  const injectRef = useRef<((t: string) => void) | null>(null);
  const lastSpokenRef = useRef(""); // what the app said last, so its own voice caught by the mic is not taken as an answer
  const quietAfterBack = useRef(false); // after "Back": show the earlier question, but stay silent and do not open the mic until the person taps
  const pendingTap = useRef<string | null>(null); // a tap made while the app was still speaking: it cuts the speech short and runs next
  const resultsSpokenRef = useRef(false);
  const shownRef = useRef<{ eligible: string[]; possible: string[] } | undefined>();
  const formIntroRef = useRef(false);
  const historyRef = useRef<HistoryItem[]>([]);
  const textModeRef = useRef(!speechSupported);
  const startedRef = useRef(false);
  const networkErrors = useRef(0);

  const ui = (): UiLang => langInfo(langRef.current).ui;
  const S = (): Strings => STRINGS[ui()];
  const speechLang = () => langInfo(langRef.current).speech;

  // ------------------------------------------------------------ state helpers

  const persist = useCallback(() => {
    try {
      localStorage.setItem(
        STORE_KEY,
        JSON.stringify({ lang: langRef.current, profile: profileRef.current, form: formRef.current }),
      );
    } catch { /* storage may be unavailable */ }
  }, []);

  const setProfile = (p: Profile) => {
    profileRef.current = p;
    setProfileState(p);
    persist();
    rederive(p);
  };
  /** One profile, one list: when a fact changes, the recommendations, near misses and the chosen scheme follow at once. */
  const rederive = (p: Profile) => {
    if (!resultsSpokenRef.current) return; // nothing has been shown yet
    let list = matchSchemes(p);
    if (!list.length && p.need && p.need !== "any") list = matchSchemes(p, 5, true);
    setSchemes(list);
    setNearMiss(explainMisses(p).map((m) => ({ id: m.scheme.id, name: m.scheme.name, reason: m.reason })));
    if (selectedRef.current && !list.some((x) => x.id === selectedRef.current!.id)) {
      setSelected(undefined); // a scheme that no longer fits leaves the sheet too
      formIntroRef.current = false;
    }
  };
  const mergeProfile = (p: Profile) => {
    const base = { ...profileRef.current };
    if (p.incomeAmount !== undefined) { delete base.incomeMin; delete base.incomeMax; }
    if (p.incomeMin !== undefined || p.incomeMax !== undefined) delete base.incomeAmount;
    if (p.landTenure !== undefined) { delete base.ownedAcres; delete base.leasedAcres; } // a new statement about who holds the land replaces the old one
    setProfile(inferProfile({ ...base, ...p }));
  };
  const setForm = (f: FormValues) => {
    formRef.current = f;
    setFormState(f);
    persist();
  };
  const setSelected = (s?: Scheme) => {
    selectedRef.current = s;
    setSelectedState(s);
  };
  const setTextMode = (v: boolean) => {
    textModeRef.current = v;
    setTextModeState(v);
  };
  const showNotice = (text: string, retry = false) => {
    setNotice(text);
    setNoticeRetry(retry && text !== "");
  };
  const pushLog = (who: Msg["who"], text: string) => setLog((l) => [...l.slice(-30), { who, text }]);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE_KEY) || "{}");
      setHasSaved(!!saved.profile && Object.keys(saved.profile).length > 0);
    } catch { /* ignore */ }
  }, []);

  const check = (tok: number) => {
    if (tok !== tokenRef.current) throw new Cancelled();
  };

  // ------------------------------------------------------------- say / listen

  async function say(tok: number, text: string, spoken?: string) {
    check(tok);
    if (pendingTap.current) return; // the person already tapped: do not read this out
    setCaption(text);
    pushLog("app", text);
    lastSpokenRef.current = spoken ?? text; // to recognise our own voice if the mic catches it
    const started = Date.now();
    // The speaking animation starts with the sound and ends with it: no animation while a voice loads.
    const played = await engine.speak(spoken ?? text, speechLang(), () => { if (tok === tokenRef.current) setSpeaking(true); });
    // No sound (no voice for this language): leave time to read the caption, shown as speaking.
    const minimum = played ? 0 : Math.min(text.length * 35, 3000);
    const elapsed = Date.now() - started;
    if (elapsed < minimum && !pendingTap.current) { setSpeaking(true); await sleep(minimum - elapsed); }
    if (tok !== tokenRef.current) throw new Cancelled(); // a newer flow owns the UI state now
    setSpeaking(false);
    if (!pendingTap.current) await sleep(played ? 200 : 100); // let the speaker tail die out before the mic opens (avoids hearing ourselves)
    check(tok);
  }

  function getInput(tok: number, auto: boolean, recLang?: LangCode): Promise<Input> {
    check(tok);
    return new Promise<Input>((resolve) => {
      let settled = false;
      setWaiting(true);
      const done = (r: Input) => {
        if (settled) return;
        settled = true;
        setWaiting(false);
        injectRef.current = null;
        setListening(false);
        setInterim("");
        resolve(r);
      };
      injectRef.current = (text: string) => {
        engine.abort();
        done({ text, alts: [], confidence: 1, source: "ui" });
      };
      if (pendingTap.current) { const t = pendingTap.current; pendingTap.current = null; injectRef.current(t); return; }
      if (!auto || textModeRef.current || !speechSupported) {
        setListening(false);
        return; // wait for a tap or typed text
      }
      setHeard("");
      engine.cancel(); // hard guarantee: no TTS audio while the mic is open
      meter.resetStats();
      setListening(false); // show Listening only after the browser has actually opened the mic
      engine.listen(recLang ? langInfo(recLang).speech : speechLang(), setInterim, () => setListening(true)).then((r) =>
        done({ text: r.text, alts: r.alts ?? [], confidence: r.confidence, source: "voice", error: r.error }),
      );
    });
  }

  /** If the person speaks Tamil or Hindi while the app is in another language, switch to theirs. */
  function adoptSpokenLanguage(_text: string) {
    // The language is the one picked on the first screen (or "change language"); speech never switches it.
  }

  /**
   * Ask one question and keep trying until a usable answer arrives.
   * Handles noise, misheard words, commands (repeat / stop / back) and button fallback.
   */
  async function ask<T>(
    tok: number,
    getPrompt: () => string,
    opts: { parse: (text: string) => T | undefined; buttons?: Button[]; score?: (value: T) => number; spoken?: () => string; lenient?: (text: string) => T | undefined; asking?: string },
  ): Promise<T> {
    const quiet = quietAfterBack.current;
    quietAfterBack.current = false;
    let failures = quiet ? 2 : 0; // 2 means: no auto-listening, wait for a tap, a button or typing
    // The recogniser listens in one language at a time. Hear nothing usable? Try the next language
    // (Tamil, Hindi, English) and, when that one works, carry on in it.
    let probe = 0;
    let blanks = 0;
    let echoes = 0;
    const canProbe = () => false; // the person chose the language on the first screen: never guess another one (an English phrase heard by a Hindi recogniser comes back in Devanagari and flipped the whole app) // only while the language is still being found; once the name is in, the conversation stays in its language
    const probeOrder = (): LangCode[] => { const cur = langRef.current; return [cur, ...(["ta", "hi", "en"] as LangCode[]).filter((c) => c !== cur && !(cur === "hinglish" && c === "en"))]; };
    let needPrompt = true;
    let quietShown = false;
    let lead: string | undefined;
    let askedAt = Date.now();
    for (;;) {
      if (needPrompt) {
        if (lead === undefined) { lead = ackNext.current ? S().acks[ackIdx.current++ % S().acks.length] + " " : ""; ackNext.current = false; } // a short thank-you before the question; a repeat says exactly the same words
        if (quiet && !quietShown) { // back: just show the earlier question
          quietShown = true;
          check(tok);
          const shown = getPrompt();
          setCaption(shown); pushLog("app", shown); lastSpokenRef.current = shown;
        } else await say(tok, lead + getPrompt(), opts.spoken ? lead + opts.spoken() : undefined);
        askedAt = Date.now();
      }
      needPrompt = false;
      setButtons(opts.buttons ?? []);

      // After 2 misses stop auto-listening and wait for a tap (mic, buttons or typing). Never loops forever.
      const auto = failures < 2;
      setButtonsOnly(!auto);
      const listenedFrom = Date.now();
      const order = probeOrder();
      const recLang = probe > 0 && canProbe() && engine.name !== "sarvam" ? order[probe % order.length] : undefined;
      const raw = await getInput(tok, auto, recLang);
      check(tok);
      // Loud rooms: the app's own question coming back through the mic is not an answer; listen again, quietly.
      if (raw.source === "voice" && !raw.error && isEcho(raw.text, lastSpokenRef.current) && echoes < 2) { echoes++; await sleep(300); continue; }
      // Hesitation sounds ("ம்ம்", "அது வந்து", "उम्म", "uh") are not part of the answer.
      const inp: Input = raw.source === "voice" && !raw.error ? { ...raw, text: stripFillers(raw.text), alts: raw.alts.map(stripFillers) } : raw;

      if (inp.text === "__retry__") {
        failures = 0;
        continue;
      }

      if (inp.error) {
        if (inp.error === "not-allowed" || inp.error === "service-not-allowed") {
          showNotice(S().micBlocked, true);
          setTextMode(true);
          continue;
        }
        if (inp.error === "language-not-supported") {
          showNotice(S().langUnsupported);
          setTextMode(true);
          continue;
        }
        if (inp.error === "network") {
          networkErrors.current++;
          if (networkErrors.current >= 2) {
            showNotice(S().networkIssue, true);
            setTextMode(true);
          }
          continue;
        }
        if (inp.error === "audio-capture" && meter.available) {
          meter.stop(); // another capture may be blocking recognition; retry without the meter
          continue;
        }
        // Silence is not a mistake. Chrome gives up after ~5 s, so quietly start listening again
        // until about 15 s have passed since the question. Only then say anything.
        if (inp.error === "no-speech" && auto && Date.now() - listenedFrom > 1200 && Date.now() - askedAt < SILENCE_PATIENCE_MS) {
          await sleep(200);
          continue;
        }
        failures++; // includes "aborted" from the engine itself, so it cannot hot-loop
        probe++;
        if (inp.error === "aborted") { await sleep(500); continue; }
        const noisy = meter.averageLevel() > NOISY_LEVEL;
        // Silence is not a mistake: no apology, just patience. Never re-ask the question for silence.
        // First miss from silence: just listen again, say nothing. Speak only for noise or after a second miss.
        if (failures >= 2 || noisy) { await say(tok, failures >= 2 ? S().gentle2 : S().noise); await sleep(600); }
        askedAt = Date.now(); // a fresh 15 s of patience after we spoke
        continue;
      }

      if (inp.source === "ui" && inp.text === "") continue;
      // Only punctuation or nothing came back: usually the wrong recognition language. Try the next one, quietly.
      if (inp.source === "voice" && !/[\p{L}\p{N}]/u.test(inp.text) && canProbe() && blanks < 3) { blanks++; probe++; continue; }
      pushLog("user", inp.text);
      if (inp.source === "voice") setHeard(inp.text);

      const cmd = parseCommand(inp.text);
      if (cmd === "repeat") {
        needPrompt = true;
        continue;
      }
      if (cmd === "restart") throw new Restart();
      if (cmd === "stop") throw new Stopped();
      if (cmd === "back") throw new GoBack();

      adoptSpokenLanguage(inp.text); // reply in the language the person actually speaks

      // Dialog layer: questions about a scheme mid-flow, corrections, facts given out of order, form details in any order.
      const cands = matchSchemes({ ...profileRef.current, need: undefined }, 8);
      const named = matchByName(inp.text, SCHEMES.map((x) => [x.name.en, x.name.ta, x.name.hi])); // any scheme the person names
      if (named && !cands.includes(SCHEMES[named - 1])) cands.unshift(SCHEMES[named - 1]);
      // A short answer the question itself understands ("male", "yes", "2") goes straight to it: the AI helper must not
      // read it as small talk and answer back instead of moving on.
      const quick = inp.text.trim().split(/\s+/).length < 3 && [inp.text, ...inp.alts].some((c) => opts.parse(c) !== undefined);
      const d = await dialogTurn({
        transcript: inp.text, lang: ui(), facts: profileRef.current as Facts, asking: opts.asking ?? "",
        candidates: cands.map((c) => ({ id: c.id, name: c.name[ui()], benefit: c.benefit[ui()], aliases: [c.name.en, c.name.ta, c.name.hi] })),
      }, quick ? undefined : llmRef.current);
      if (d.intent === "ask_about_scheme" && d.schemeId) {
        const sc = SCHEMES.find((x) => x.id === d.schemeId)!;
        await say(tok, d.reply ?? answerFromData(sc, inp.text, ui())); // answered from the data, then back to the question
        needPrompt = true;
        continue;
      }
      if (d.intent === "smalltalk" && d.reply) { // a side question ("is this free?", "who are you?"): a short answer, then the same question again
        await say(tok, d.reply);
        needPrompt = true;
        continue;
      }
      if (d.form) {
        const extra = Object.fromEntries(Object.entries(d.form).filter(([k]) => `form:${k}` !== opts.asking && !formRef.current[k as keyof FormValues]));
        if (Object.keys(extra).length) setForm({ ...formRef.current, ...extra });
      }
      const sentence = inp.text.trim().split(/\s+/).length >= 3; // a one-word answer belongs to the question asked, not to other slots
      const baseFresh = d.intent === "correction" ? d.facts : !sentence ? {} : Object.fromEntries(Object.entries(d.facts).filter(([k]) => profileRef.current[k as keyof Profile] === undefined));
      // Who holds the land is an explicit statement: it replaces what was said before, in either direction.
      const tenureFacts = d.facts.landTenure && (sentence || d.intent === "correction" || opts.asking === "choose") ? Object.fromEntries((["landTenure", "ownedAcres", "leasedAcres", "landAcres"] as const).filter((k) => d.facts[k] !== undefined).map((k) => [k, d.facts[k]])) : {};
      const fresh = { ...baseFresh, ...tenureFacts };
      if (Object.keys(fresh).length && opts.asking !== "name") {
        const hadSelected = !!selectedRef.current;
        const before = listSignature(profileRef.current);
        mergeProfile(fresh as Profile);
        const changed = before !== listSignature(profileRef.current);
        // a correction while choosing (or filling a form) re-ranks first; nothing is read as a numbered choice from a stale list
        if (resultsSpokenRef.current && changed && (opts.asking === "choose" || (hadSelected && !selectedRef.current))) throw new Rerank();
      }
      const unknown = parseUnknownSlots(inp.text).filter((x) => profileRef.current[x === "income" ? "income" : "age"] === undefined && !(profileRef.current.skipped ?? []).includes(x));
      if (unknown.length && opts.asking !== "name") mergeProfile({ skipped: [...(profileRef.current.skipped ?? []), ...unknown] }); // "varumanam theriyala": income is unknown, not asked again
      const corrected = d.intent === "correction" && Object.keys(fresh).length > 0;

      // The engine often has the right words in its 2nd to 5th guess. Try them all and keep the best parse.
      let value: T | undefined;
      let used = inp.text;
      let best = -1;
      // the AI helper's name, when it is really inside what was said (never a made-up one), is tried first
      const aiName = opts.asking === "name" && d.facts.name && inp.text.toLowerCase().includes(d.facts.name.toLowerCase()) ? [d.facts.name] : [];
      for (const candidate of [...aiName, inp.text, ...inp.alts, ...(d.normalized ? [d.normalized] : [])]) {
        const v = opts.parse(candidate);
        if (v === undefined) continue;
        const sc = opts.score ? opts.score(v) : 1;
        if (sc > best) { best = sc; value = v; used = candidate; }
      }
      if (value === undefined && opts.lenient && (inp.source === "ui" || probe >= 2)) { // a custom answer, in their own words
        for (const candidate of [inp.text, ...inp.alts]) { value = opts.lenient(candidate); if (value !== undefined) { used = candidate; break; } }
      }
      if (value === undefined && corrected) { // "no, I am 45": noted, then the same question again
        await say(tok, { en: "Got it, I have changed that.", ta: "சரி, மாற்றிவிட்டேன்.", hi: "ठीक है, बदल दिया।" }[ui()]);
        needPrompt = true;
        continue;
      }
      if (value === undefined) {
        const altCmd = inp.alts.map(parseCommand).find(Boolean); // e.g. "what?" heard as an alternative
        if (altCmd === "repeat") { needPrompt = true; continue; }
        failures++;
        probe++;
        if (failures >= 2) { await say(tok, S().gentle2); needPrompt = true; }
        else { await say(tok, S().gentle1); needPrompt = true; }
        await sleep(600);
        continue;
      }
      if (used === inp.text && inp.source === "voice" && inp.confidence < 0.25) { // we read back and confirm anyway, so be generous
        failures++;
        probe++;
        const noisy = true; // a very poor guess is almost always background noise
        if (failures >= 2) { await say(tok, S().gentle2); needPrompt = true; }
        else { await say(tok, noisy ? S().noise : S().gentle1); needPrompt = true; } // hear the question again, once
        await sleep(600);
        continue;
      }
      if (used !== inp.text) { setHeard(used); pushLog("user", used); adoptSpokenLanguage(used); }
      const inScript = recLang === "ta" ? /[\u0B80-\u0BFF]/.test(used) : recLang === "hi" ? /[\u0900-\u097F]/.test(used) : recLang === "en";
      if (inp.source === "voice" && recLang && recLang !== langRef.current && inScript) { // it worked in another language (the words are in its script): carry on in it
        langRef.current = recLang;
        setLangState(recLang);
        persist();
        showNotice("");
      }
      setButtons([]);
      setButtonsOnly(false);
      ackNext.current = true;
      return value;
    }
  }

  const yesNoButtons = (): Button[] => [
    { label: S().yes, send: "yes", kind: "yes" },
    { label: S().no, send: "no", kind: "no" },
  ];

  const confirm = (tok: number, getPrompt: () => string) =>
    ask<boolean>(tok, getPrompt, { parse: parseYesNo, buttons: yesNoButtons() });

  // ------------------------------------------------------------------- steps

  /** Options read out and shown for the work question, plus "other". */
  function jobButtons(): Button[] {
    return [
      ...JOB_OPTIONS.map((o) => ({ label: jobById(o.id)?.label[ui()] ?? o.send, send: o.send, kind: "option" as const })),
      { label: S().btnOther, send: "other", kind: "option" as const },
    ];
  }

  /** Facts mentioned along the way (age, land, income...) are kept, so those questions are skipped later. */
  function harvest(facts: Profile) {
    const keep = { ...facts };
    delete keep.name;
    if (Object.keys(keep).length > 0) mergeProfile(keep);
  }

  const skipButton = (): Button => ({ label: S().skip, send: "skip", kind: "option" });
  /** Remember the skip (so the question is not asked again and the step count moves on); matching simply has no answer to use. */
  function skipSlot(slot: Slot) {
    historyRef.current.push({ kind: "slot", slot });
    mergeProfile({ skipped: [...(profileRef.current.skipped ?? []), slot] });
  }

  async function askSlot(tok: number, slot: Slot) {
    setPhase("followup");
    if (slot === "name") {
      const r = await ask(tok, () => S().askName, { asking: "name",
        score: (a) => (a.lang ? 100 : (a.facts ? Object.keys(a.facts).length * 10 : 0) + (a.name ? 1 : 0)),
        parse: parseNameAnswer,
      });
      if (r.lang) { // "in Tamil": switch, and the next question comes in that language
        langRef.current = r.lang;
        setLangState(r.lang);
        persist();
        return;
      }
      if (r.facts) harvest(r.facts);
      if (r.name && r.switchTo && langRef.current !== r.switchTo) { // "yen peyar X": they speak Tamil, so carry on in Tamil
        langRef.current = r.switchTo;
        setLangState(r.switchTo);
        persist();
      }
      if (r.name) {
        const name = r.name;
        const ok = await confirm(tok, () => S().readBack(S().fName, name));
        if (!ok) return;
        historyRef.current.push({ kind: "slot", slot });
        mergeProfile({ name });
        await say(tok, S().nice(name));
      }
    } else if (slot === "need") {
      // A few big buttons, not thirteen: the rest are still understood by voice or typing, and "not sure" shows everything.
      const shown = ["pension", "farm", "health", "education", "girl", "housing", "any"];
      const buttons: Button[] = NEEDS.filter((n) => shown.includes(n.id)).map((n) => ({ label: n.label[ui()], send: n.id, kind: "option" as const }));
      let heardOnce = false; // first time a short question; asked again, the whole list
      const need = await ask(tok, () => S().askNeed, { asking: "need",
        parse: parseNeed, buttons, spoken: () => { const full = heardOnce; heardOnce = true; return needSpoken(ui(), full); },
        lenient: (t) => (/\p{L}{2,}/u.test(t) ? "any" : undefined), // their own words: show everything they qualify for
      });
      historyRef.current.push({ kind: "slot", slot });
      mergeProfile({ need });
    } else if (slot === "occupation") {
      const numberedJob = (t: string) => { const n = parseChoice(t, JOB_OPTIONS.length + 1); return n ? parseJob(n > JOB_OPTIONS.length ? "other" : JOB_OPTIONS[n - 1].send) : undefined; };
      let r = await ask(tok, () => S().askOccupation, { asking: "job", parse: (t) => parseJob(t) ?? numberedJob(t), buttons: jobButtons(), spoken: () => jobSpoken(ui(), S().btnOther) });
      if (r.generic) {
        // only "other" was said: ask what it is, and take whatever they say
        r = await ask(tok, () => S().askJobOther, { parse: (t) => { const a = parseJob(t); return a && !a.generic ? a : undefined; } });
      }
      if (r.free) {
        const said = r.profile.jobText ?? "";
        const ok = await confirm(tok, () => S().readBack(S().fOccupation, said));
        if (!ok) return;
      }
      historyRef.current.push({ kind: "slot", slot });
      mergeProfile(r.profile);
    } else if (slot === "age") {
      const age = await ask(tok, () => S().askAge, { asking: "age", parse: parseAge });
      const ok = await confirm(tok, () => S().confirmAge(age));
      if (!ok) return;
      historyRef.current.push({ kind: "slot", slot });
      mergeProfile({ age });
    } else if (slot === "land") {
      const buttons: Button[] = ["1", "2", "3", "5", "10"].map((n) => ({ label: n, send: n, kind: "option" as const }));
      const land = await ask(tok, () => S().askLand, { asking: "land", parse: skippable(parseLand), buttons: [...buttons, skipButton()] });
      if (land === SKIP) return skipSlot(slot);
      const ok = await confirm(tok, () => S().confirmLand(land));
      if (!ok) return;
      historyRef.current.push({ kind: "slot", slot });
      mergeProfile({ landAcres: land });
    } else if (slot === "tenure") {
      const buttons: Button[] = [
        { label: S().tOwn, send: "own", kind: "option" }, { label: S().tLease, send: "lease", kind: "option" },
        { label: S().tBoth, send: "both", kind: "option" }, { label: S().tUnsure, send: "not sure", kind: "option" },
      ];
      const r = await ask(tok, () => S().askTenure, { asking: "tenure", parse: (t) => parseTenureAnswer(t) ?? (parseSkip(t) ? ({ landTenure: "unsure" } as Tenure) : undefined), buttons });
      historyRef.current.push({ kind: "slot", slot });
      mergeProfile({ ...r, ...(r.ownedAcres !== undefined && r.leasedAcres !== undefined ? { landAcres: r.ownedAcres + r.leasedAcres } : {}) });
    } else if (slot === "state") {
      const buttons: Button[] = [
        { label: S().stateTN, send: "tamil nadu", kind: "option" },
        { label: S().stateOther, send: "other", kind: "option" },
      ];
      const state = await ask(tok, () => S().askState, { parse: skippable(parseState), buttons: [...buttons, skipButton()] });
      if (state === SKIP) return skipSlot(slot);
      historyRef.current.push({ kind: "slot", slot });
      mergeProfile({ state });
    } else {
      // ranges end at the limits schemes actually use (1, 2.5, 5 and 8 lakh a year); the figure sent is the top of the range
      const R: Record<UiLang, string[]> = {
        en: ["Up to 1 lakh", "1 to 2.5 lakh", "2.5 to 5 lakh", "5 to 8 lakh", "Over 8 lakh"],
        ta: ["1 லட்சம் வரை", "1 முதல் 2.5 லட்சம்", "2.5 முதல் 5 லட்சம்", "5 முதல் 8 லட்சம்", "8 லட்சத்துக்கு மேல்"],
        hi: ["1 लाख तक", "1 से 2.5 लाख", "2.5 से 5 लाख", "5 से 8 लाख", "8 लाख से ज़्यादा"],
      };
      const bands = ["annual income band 0-100000", "annual income band 100001-250000", "annual income band 250001-500000", "annual income band 500001-800000", "annual income above 800000"];
      const buttons: Button[] = bands.map((send, i) => ({ label: R[ui()][i], send, kind: "option" as const }));
      const income = await ask(tok, () => S().askIncome, { asking: "income", parse: skippable(t=>parseIncomeInterval(t) ?? parseIncomeAnswer(t)), buttons: [...buttons, skipButton()] });
      if (income === SKIP) return skipSlot(slot);
      historyRef.current.push({ kind: "slot", slot });
      mergeProfile(income);
    }
  }

  async function fillProfile(tok: number) {
    for (;;) {
      const slot = nextSlot(profileRef.current);
      if (slot) { await askSlot(tok, slot); continue; }
      const question = nextDecidingQuestion(profileRef.current);
      if (!question) return;
      await askDecidingQuestion(tok, question);
    }
  }

  async function askDecidingQuestion(tok: number, question: DecidingQuestion) {
    setPhase("followup");
    const field = question.field;
    if (demoModeRef.current) {
      mergeProfile({skippedFacts:[...(profileRef.current.skippedFacts ?? []),field]});
      return; // demo skips remain unknown; no eligibility fact is manufactured
    }
    const booleanField = !["gender", "community", "schoolClass", "educationLevel", "disabilityPercent", "rationCard", "crop"].includes(field);
    const choices: Button[] = booleanField ? [
      {label:S().yes,send:"yes",kind:"yes"}, {label:S().no,send:"no",kind:"no"},
    ] : field === "gender" ? [
      {label:{en:"Male",ta:"ஆண்",hi:"पुरुष"}[ui()],send:"male",kind:"option"},
      {label:{en:"Female",ta:"பெண்",hi:"महिला"}[ui()],send:"female",kind:"option"},
      {label:{en:"Transgender",ta:"திருநங்கை",hi:"ट्रांसजेंडर"}[ui()],send:"transgender",kind:"option"},
    ] : [];
    const answer = await ask(tok, () => question.prompt[ui()], {asking:`fact:${field}`, buttons:[...choices,skipButton()], parse:skippable((text): Profile | undefined => {
      const facts = parseProfile(text);
      if (facts[field] !== undefined) return facts;
      if (booleanField) { const yes = parseYesNo(text); return yes === undefined ? undefined : {[field]:yes}; }
      if (field === "gender") { const g = parseGenderWord(text); return g ? {gender:g} : undefined; }
      if (field === "schoolClass" || field === "disabilityPercent") {
        const n = parseNumber(text);
        return n !== undefined && Number.isInteger(n) && n >= (field === "schoolClass" ? 1 : 0) && n <= (field === "schoolClass" ? 12 : 100) ? {[field]:n} : undefined;
      }
      if (field === "educationLevel") {
        const level = /school|பள்ளி|स्कूल/.test(text) ? "school" : /college|கல்லூரி|कॉलेज/.test(text) ? "college" : /diploma|டிப்ளமோ|डिप्लोमा/.test(text) ? "diploma" : /iti|ஐடிஐ|आईटीआई/i.test(text) ? "iti" : undefined;
        return level ? {educationLevel:level} : undefined;
      }
      if (field === "rationCard") { const card = text.toUpperCase().match(/\b(NPHH|PHH|AAY)\b/); return card ? {rationCard:card[1] as Profile["rationCard"]} : undefined; }
      if (field === "crop" && text.trim()) return {crop:text.trim().toLowerCase()};
      return undefined;
    })});
    historyRef.current.push({kind:"fact",field});
    // "No, I haven't checked with the institution" is not a failed school-history rule.
    if (answer === SKIP || (field === "schoolHistoryEligible" && answer.schoolHistoryEligible === false)) mergeProfile({skippedFacts:[...(profileRef.current.skippedFacts ?? []),field]});
    else mergeProfile(answer);
  }

  async function resultsStep(tok: number): Promise<Scheme | undefined> {
    setPhase("results");
    let list = matchSchemes(profileRef.current);
    const needNote = list.length === 0 && profileRef.current.need && profileRef.current.need !== "any" ? needById(profileRef.current.need) : undefined;
    if (needNote) list = matchSchemes(profileRef.current, 5, true); // nothing for that need: show what else they qualify for
    const near = explainMisses(profileRef.current);
    setSchemes(list);
    // With no sure match, the "possible" cards are the choices: same list and order as the numbered question below, so a tap on card N is the answer N
    const nearShown = list.length === 0 ? near.filter((m) => evaluate(m.scheme, profileRef.current).failed.length === 0) : near;
    setNearMiss(nearShown.map((m) => ({ id: m.scheme.id, name: m.scheme.name, reason: m.reason })));
    const prev = shownRef.current;
    shownRef.current = { eligible: list.map((x) => x.id), possible: near.map((m) => m.scheme.id) };
    if (!resultsSpokenRef.current) {
      resultsSpokenRef.current = true;
      const p = profileRef.current;
      // what changed because of a correction: which scheme dropped out or became uncertain, and why
      if (prev) {
        for (const id of [...prev.eligible, ...prev.possible]) {
          if (list.some((x) => x.id === id)) continue;
          const sc = SCHEMES.find((x) => x.id === id)!;
          const ev = evaluate(sc, p);
          const stillPossible = near.find((m) => m.scheme.id === id);
          if (stillPossible) await say(tok, S().checkLine(sc.name[ui()], (ev.missing[0] ?? ev.failed[0])?.[ui()] ?? ""));
          else await say(tok, S().changedLine(sc.name[ui()], (ev.failed[0] ?? ev.missing[0])?.[ui()] ?? ""));
        }
        for (const x of list) if (!prev.eligible.includes(x.id)) await say(tok, S().nowAlsoLine(x.name[ui()]));
      } else if (p.occupation === "farmer") {
        // first time: say plainly when a land-owner scheme does not fit what they told us
        const miss = SCHEMES.filter((x) => x.elig.landOwner).map((x) => evaluate(x, p)).find((r) => r.failed.length > 0);
        if (miss) await say(tok, S().notFitLine(miss.scheme.name[ui()], miss.failed[0][ui()]));
      }
      if (list.length === 0) {
        if (near.length) await say(tok, S().checkLine(near[0].scheme.name[ui()], near[0].reason[ui()]));
        else { await say(tok, S().resultsNone); setPhase("done"); return undefined; }
      }
      if (needNote) await say(tok, S().needFallback(needNote.label[ui()]));
      if (list.length) await say(tok, S().resultsIntro(list.length));
      // One scheme at a time, name and the first sentence of its benefit, with a short breath between them.
      for (let i = 0; i < Math.min(3, list.length); i++) {
        // on screen just the number and name (the card below has the benefit); the voice reads both
        await say(tok, `${i + 1}. ${list[i].name[ui()]}`, S().schemeSpoken(i + 1, list[i].name[ui()], brief(list[i].benefit[ui()])));
        if (!pendingTap.current) await sleep(300);
      }
      if (near.length) await say(tok, S().checkLine(near[0].scheme.name[ui()], near[0].reason[ui()]));
    }
    // An unresolved condition must not block a take-away checklist. The sheet
    // already includes evaluate().missing and labels these checks explicitly.
    if (list.length === 0 && near.length) {
      const possible = near.filter(m => evaluate(m.scheme, profileRef.current).failed.length === 0).map(m => m.scheme);
      if (!possible.length) return undefined;
      const labels = {en:"I can prepare a checklist to take to the office. Tap one, or say its number.",ta:"அலுவலகத்துக்கு எடுத்துச் செல்ல ஒரு பட்டியல் தயாரிக்கலாம். ஒன்றைத் தட்டுங்கள், அல்லது அதன் எண்ணைச் சொல்லுங்கள்.",hi:"मैं दफ़्तर ले जाने के लिए एक सूची बना सकता हूँ। एक पर टैप करें, या उसका नंबर बोलें।"};
      const choice = await ask(tok, () => labels[ui()], {asking:"choose",buttons:possible.map((s,i)=>({label:`${i+1}. ${s.name[ui()]}`,send:String(i+1),kind:"option" as const})),parse:t=>parseChoice(t,possible.length) ?? matchByName(t,possible.map(s=>[s.name.en,s.name.ta,s.name.hi]))});
      setSelected(possible[choice-1]);
      return possible[choice-1];
    }
    if (selectedRef.current) return selectedRef.current;
    if (list.length === 1) {
      setSelected(list[0]);
      return list[0];
    }
    const top = list.slice(0, 5); // every card on screen is selectable
    const buttons: Button[] = top.map((s, i) => ({ label: `${i + 1}. ${s.name[ui()]}`, send: String(i + 1), kind: "option" as const }));
    const choice = await ask(tok, () => S().askWhichForm, { asking: "choose", parse: (t) => parseChoice(t, top.length) ?? matchByName(t, top.map((x) => [x.name.en, x.name.ta, x.name.hi])), buttons });
    setSelected(top[choice - 1]);
    return top[choice - 1];
  }

  const spacedDigits = (d: string) => d.split("").join(" ");

  /** Name, district and number are optional: "skip", "theriyala" or the Skip button leaves the field empty ("") and goes on, with no read-back. */
  async function askFormField(tok: number, key: keyof FormValues): Promise<string> {
    const s = () => S();
    for (;;) {
      let value: string;
      let display: string;
      let label: string;
      if (key === "name") {
        label = s().fName;
        const v = await ask(tok, () => s().askName, { asking: "form:name", parse: skippable(cleanName), buttons: [skipButton()] });
        if (v === SKIP) return "";
        value = v; display = value;
      } else if (key === "district") {
        label = s().fDistrict;
        const v = await ask(tok, () => s().askDistrict, { asking: "form:district", parse: skippable(cleanDistrict), buttons: [skipButton()] });
        if (v === SKIP) return "";
        value = v; display = value;
      } else {
        label = s().fMobile;
        const v = await ask(tok, () => s().askMobile, { asking: "form:mobile", parse: skippable(parseMobile), buttons: [skipButton()] });
        if (v === SKIP) return "";
        value = v; display = spacedDigits(value);
      }
      const ok = await confirm(tok, () => s().readBack(label, display));
      if (ok) return value;
    }
  }

  async function formStep(tok: number, scheme: Scheme) {
    setPhase("form");
    if (!formIntroRef.current) {
      formIntroRef.current = true;
      await say(tok, S().formIntro);
      await say(tok, S().docsLine(scheme.docs.map((d) => d[ui()]).join(", ")));
    }
    if (profileRef.current.name && !formRef.current.name) setForm({ ...formRef.current, name: profileRef.current.name });
    for (const key of ["name", "district", "mobile"] as const) {
      if (formRef.current[key] !== undefined) continue; // "" means the person chose to skip it: never asked again, never printed
      const value = await askFormField(tok, key);
      historyRef.current.push({ kind: "form", key });
      setForm({ ...formRef.current, [key]: value });
    }
    setPhase("done");
    await say(tok, S().formReady);
    await say(tok, S().confirmOffice);
  }

  // --------------------------------------------------------------- main flow

  function undoLast() {
    const item = historyRef.current.pop();
    if (!item) {
      if (selectedRef.current) {
        setSelected(undefined);
        formIntroRef.current = false;
      }
      return;
    }
    if (item.kind === "form") {
      const f = { ...formRef.current };
      delete f[item.key];
      setForm(f);
      if (!historyRef.current.some((h) => h.kind === "form")) {
        // Went back past the first form field: return to the scheme choice.
        setSelected(undefined);
        formIntroRef.current = false;
      }
      return;
    }
    const p = { ...profileRef.current };
    if (item.kind === "fact") {
      delete p[item.field];
      p.skippedFacts = p.skippedFacts?.filter(field => field !== item.field);
      setProfile(p);
      return;
    }
    if (p.skipped) p.skipped = p.skipped.filter((s) => s !== item.slot);
    if (item.slot === "name") delete p.name;
    else if (item.slot === "age") delete p.age;
    else if (item.slot === "land") delete p.landAcres;
    else if (item.slot === "tenure") { delete p.landTenure; delete p.ownedAcres; delete p.leasedAcres; }
    else if (item.slot === "income") { delete p.income; delete p.incomeAmount; }
    else if (item.slot === "state") delete p.state;
    else {
      delete p.occupation;
      delete p.jobId;
      delete p.jobText;
    }
    setProfile(p);
    resultsSpokenRef.current = false;
    setSelected(undefined);
    formIntroRef.current = false;
  }

  async function runFlow(tok: number, greet: boolean) {
    let first = greet;
    try {
      for (;;) {
        try {
          if (first) {
            setPhase("followup");
            // Greet, wait for the person's own reply (in whatever language), then answer it warmly.
            await ask(tok, () => S().greeting, { asking: "hello", parse: (t) => (/\p{L}{2,}/u.test(t) ? t : undefined) });
            await say(tok, S().greatReply);
            first = false;
          }
          await fillProfile(tok);
          const scheme = await resultsStep(tok);
          if (scheme) await formStep(tok, scheme);
          return;
        } catch (e) {
          if (e instanceof GoBack) {
            undoLast();
            quietAfterBack.current = true;
            continue;
          }
          if (e instanceof Rerank) { // a correction changed the recommendations: read what changed, then the new list
            resultsSpokenRef.current = false;
            formIntroRef.current = false;
            continue;
          }
          throw e;
        }
      }
    } catch (e) {
      if (e instanceof Cancelled) return;
      if (e instanceof Restart) { startOver(); return; } // "restart": wipe the conversation, back to the start screen
      if (e instanceof Stopped) {
        cancelAll();
        setSpeaking(false);
        setListening(false);
        setButtons([]);
        setPhase("welcome");
        startedRef.current = false;
        setCaption(S().bye);
        await engine.speak(S().bye, speechLang());
        return;
      }
      throw e;
    }
  }

  function cancelAll() {
    tokenRef.current++;
    pendingTap.current = null;
    engine.cancel();
    engine.abort();
    injectRef.current?.("");
  }

  function launch(greet: boolean) {
    cancelAll();
    const tok = tokenRef.current;
    startedRef.current = true;
    void runFlow(tok, greet);
  }

  // ----------------------------------------------------------- public actions

  const resetState = () => {
    demoModeRef.current = false;
    resultsSpokenRef.current = false;
    formIntroRef.current = false;
    historyRef.current = [];
    setProfile({});
    setForm({});
    setSelected(undefined);
    setSchemes([]);
    setNearMiss([]);
    setButtons([]);
    setLog([]);
    showNotice("");
  };

  /** Called from the big mic button when nothing has started. Must run inside a tap so audio is allowed. */
  const start = (greet = true) => {
    resetState();
    setTextMode(!speechSupported);
    if (!speechSupported) showNotice(S().noSpeechApi);
    if (meterEnabled) void meter.start();
    launch(greet);
  };

  /** Demo mode: no mic needed. App.tsx types each scripted answer into the box when the app asks. */
  const startDemo = () => {
    resetState();
    demoModeRef.current = true;
    setTextMode(true);
    setDemoAnswers(DEMO_FLOW[ui()]);
    launch(true);
  };

  /** Welcome-screen language buttons: choose the language and begin in one tap. */
  const startIn = (code: LangCode) => {
    langRef.current = code;
    setLangState(code);
    persist();
    start();
  };

  /** First screen: the person picks a language. It is set, and the next question is spoken in it (this tap lets audio play). */
  const pickLanguage = (code: LangCode, line: string) => {
    langRef.current = code;
    setLangState(code);
    persist();
    void engine.speak(line, speechLang()).catch(() => { /* silent: the screen shows the same words */ });
  };

  /** After the language is picked: greet, ask what they want, and listen. Returns "saved" for past sheets, "find" for anything else heard. */
  const greetAndListenMenu = async (code: LangCode, line: string, listen: boolean, greet = true): Promise<"find" | "saved" | undefined> => {
    const hello = { ta: "வணக்கம்!", hi: "नमस्ते!", en: "Hello!" }[langInfo(code).ui] ?? "Hello!";
    langRef.current = code;
    setLangState(code);
    persist();
    engine.cancel();
    if (greet) {
      setSpeaking(true);
      await engine.speak(`${hello} ${line}`, langInfo(code).speech).catch(() => false);
      setSpeaking(false);
    }
    if (!listen || !speechSupported) return undefined;
    setWaiting(true);
    setListening(false);
    const r = await engine.listen(langInfo(code).speech, setInterim, () => setListening(true));
    setWaiting(false);
    setListening(false);
    setInterim("");
    const t = (r.text || "").trim();
    if (!t) return undefined;
    const said = t.toLowerCase().split(/\s+/), spoken = `${hello} ${line}`.toLowerCase();
    if (said.filter((w) => spoken.includes(w.replace(/[^\p{L}\p{N}]/gu, ""))).length >= said.length * 0.7 && said.length >= 3) return undefined; // the app's own question coming back through the speakers
    setHeard(t);
    return /saved|sheet|past|old|history|சேமித்த|பழைய|தாள்|सेव|पुरानी|शीट|पहले/i.test(t) ? "saved" : "find";
  };

  /** Language screen, mic tapped: ask in all three, listen, and return the language the person spoke (or named).
   * Tamil recogniser first; a silent turn retries in Hindi, then English. */
  const listenForLanguage = async (): Promise<LangCode | undefined> => {
    if (!speechSupported) return undefined;
    engine.cancel();
    setSpeaking(true);
    await engine.speak("Which language? Tamil, Hindi or English?", langInfo("en").speech).catch(() => false); // English voice always exists; Tamil/Hindi voices often do not, and then nothing is heard
    setSpeaking(false);
    for (const code of ["ta", "hi", "en"] as const) {
      setWaiting(true);
      setListening(false);
      const r = await engine.listen(langInfo(code).speech, setInterim, () => setListening(true));
      setWaiting(false);
      setListening(false);
      setInterim("");
      const t = (r.text || "").trim();
      if (!t) continue;
      setHeard(t);
      return spokenLanguage(t);
    }
    return undefined;
  };

  const resume = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE_KEY) || "{}");
      resetState();
      setProfile(saved.profile || {});
      setForm(saved.form || {});
    } catch { /* ignore */ }
    if (meterEnabled) void meter.start();
    launch(false);
  };

  const startOver = () => {
    cancelAll();
    resetState();
    setDemoAnswers([]); // so Demo mode can run again
    setPhase("welcome");
    setCaption("");
    setListening(false);
    setSpeaking(false);
    startedRef.current = false;
  };

  const clearData = () => {
    try { localStorage.removeItem(STORE_KEY); } catch { /* ignore */ }
    setHasSaved(false);
    startOver();
  };

  /** Mic button: start, interrupt speech, stop listening, or retry voice, depending on state. */
  const micTap = () => {
    if (phase === "welcome" || !startedRef.current) return start();
    if (speaking) {
      engine.cancel(); // barge-in by tap: stop talking and listen
      return;
    }
    if (buttonsOnly) {
      injectRef.current?.("__retry__");
      return;
    }
    if (listening) {
      engine.stop();
      return;
    }
    if (phase === "done") return startOver();
    if (textModeRef.current && speechSupported) {
      setTextMode(false); // user wants to try voice again
      showNotice("");
    }
  };

  /** "Try again" on a voice notice: forget the notice and the errors so far, and open the mic again. */
  const retryVoice = () => {
    showNotice("");
    networkErrors.current = 0;
    setTextMode(false);
    injectRef.current?.("__retry__");
  };

  /** A button press or typed text, treated as if the user said it. */
  const inject = (text: string): boolean => {
    if (!startedRef.current || !injectRef.current) return false;
    injectRef.current(text);
    return true;
  };

  /** A tap on a card or a tool button: acts at once, cutting speech short if the app is still talking. */
  const tap = (text: string): boolean => {
    if (!startedRef.current) return false;
    if (injectRef.current) { injectRef.current(text); return true; }
    pendingTap.current = text;
    engine.cancel();
    return true;
  };

  const changeLanguage = (code: LangCode) => {
    langRef.current = code;
    setLangState(code);
    persist();
    showNotice("");
    if (startedRef.current && phase !== "welcome") {
      launch(false);
    }
  };

  /** Chip tap: forget one detail and ask for it again. */
  const editSlot = (slot: Slot) => {
    const p = { ...profileRef.current };
    if (slot === "age") { delete p.age; delete p.elderly; }
    if (slot === "land") delete p.landAcres;
    if (slot === "tenure") { delete p.landTenure; delete p.ownedAcres; delete p.leasedAcres; }
    if (slot === "income") { delete p.income; delete p.incomeAmount; }
    if (slot === "state") delete p.state;
    if (slot === "occupation") { delete p.occupation; delete p.jobId; delete p.jobText; }
    if (slot === "name") { delete p.name; const f = { ...formRef.current }; delete f.name; setForm(f); }
    setProfile(p);
    resultsSpokenRef.current = false;
    setSelected(undefined);
    formIntroRef.current = false;
    historyRef.current = historyRef.current.filter((h) => h.kind !== "form");
    setForm({});
    if (startedRef.current) launch(false);
  };

  const selectScheme = (id: string) => {
    const s = schemes.find((x) => x.id === id);
    if (!s || !startedRef.current) return;
    const idx = schemes.findIndex((x) => x.id === id);
    if (idx < 5) tap(String(idx + 1));
  };

  // Warn once if no voice is installed for the chosen language.
  useEffect(() => {
    const info = langInfo(lang);
    const t = window.setTimeout(() => {
      if (!speechSupported) showNotice(STRINGS[info.ui].noSpeechApi);
      else if (info.code !== "en" && info.code !== "hinglish" && !hasVoice(info.speech) && engine.name !== "sarvam") showNotice(STRINGS[info.ui].noVoice);
    }, 600);
    return () => window.clearTimeout(t);
  }, [lang]);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("demo") === "1") startDemo();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => cancelAll(), []); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    lang, phase, caption, interim, listening, speaking, profile, schemes, selected, form, buttons,
    buttonsOnly, notice, noticeRetry, log, textMode, hasSaved, waiting, demoAnswers, heard, nearMiss,
    startIn, pickLanguage, listenForLanguage, greetAndListenMenu, startDemo,
    ui: ui(), S: S(),
    start, resume, retryVoice, startOver, clearData, micTap, inject, tap, changeLanguage, editSlot, selectScheme,
    occupationLabel: (p: Profile) => occupationLabel(ui(), p),
    incomeLabel: (i: Profile["income"]) => incomeLabel(ui(), i),
  };
}
