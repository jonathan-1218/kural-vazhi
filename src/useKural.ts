import { useCallback, useEffect, useRef, useState } from "react";
import { DEMO_SENTENCE, STRINGS, describeProfile, incomeLabel, langInfo, occupationLabel } from "./lang";
import type { Strings } from "./lang";
import { explainMisses, matchSchemes } from "./matcher";
import {
  cleanDistrict, cleanName, detectLanguage, detectSpokenLanguage, hasFacts, parseAge, parseChoice, parseCommand,
  parseDigits, parseIncome, parseLand, parseOccupationAnswer, parseProfile, parseState, parseYesNo,
} from "./parser";
import { Listener, cancelSpeech, hasVoice, meter, meterEnabled, speak, speechSupported } from "./speech";
import type { Button, FormValues, L3, LangCode, Msg, Phase, Profile, Scheme, Slot, UiLang } from "./types";

// -------------------------------------------------------------------- control flow

class Cancelled extends Error {}
class Stopped extends Error {}
class GoBack extends Error {}

const NOISY_LEVEL = 0.05;
/** How long to keep listening in silence before saying "take your time". */
const SILENCE_PATIENCE_MS = 15000;
const STORE_KEY = "kural-vazhi-v1";
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

interface Input {
  text: string;
  alts: string[];
  confidence: number;
  source: "voice" | "ui";
  error?: string;
}

type HistoryItem = { kind: "slot"; slot: Slot } | { kind: "form"; key: keyof FormValues };

function initialLang(): LangCode {
  try {
    const url = new URLSearchParams(window.location.search).get("lang");
    if (url) return url as LangCode;
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) || "{}").lang;
    if (saved) return saved as LangCode;
  } catch { /* ignore */ }
  const nav = (navigator.language || "en").toLowerCase();
  if (nav.startsWith("ta")) return "ta";
  if (nav.startsWith("hi")) return "hi";
  return "en";
}

function nextSlot(p: Profile): Slot | undefined {
  if (!p.occupation && !p.widow && !p.studentChild && !p.elderly) return "occupation";
  if (p.age === undefined && !p.elderly) return "age";
  if (p.occupation === "farmer" && p.landAcres === undefined) return "land";
  if (p.income === undefined) return "income";
  if (p.state === undefined) return "state";
  return undefined;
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
  const [log, setLog] = useState<Msg[]>([]);
  const [textMode, setTextModeState] = useState(!speechSupported);
  const [hasSaved, setHasSaved] = useState(false);
  const [nearMiss, setNearMiss] = useState<Array<{ id: string; name: L3; reason: L3 }>>([]);
  const [heard, setHeard] = useState(""); // what the recognizer heard last, shown so mistakes are visible
  const [waiting, setWaiting] = useState(false); // true while a getInput() is waiting for an answer
  const [demoText, setDemoText] = useState("");

  const langRef = useRef(lang);
  const profileRef = useRef<Profile>({});
  const formRef = useRef<FormValues>({});
  const selectedRef = useRef<Scheme | undefined>();
  const tokenRef = useRef(0);
  const injectRef = useRef<((t: string) => void) | null>(null);
  const listenerRef = useRef(new Listener());
  const problemDoneRef = useRef(false);
  const resultsSpokenRef = useRef(false);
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
  };
  const mergeProfile = (p: Profile) => setProfile({ ...profileRef.current, ...p });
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

  async function say(tok: number, text: string) {
    check(tok);
    setCaption(text);
    pushLog("app", text);
    setSpeaking(true);
    const started = Date.now();
    await speak(text, speechLang());
    // Leave time to read the text, especially when no voice is installed.
    const minimum = Math.min(text.length * 35, 3000);
    const elapsed = Date.now() - started;
    if (elapsed < minimum) await sleep(minimum - elapsed);
    if (tok !== tokenRef.current) throw new Cancelled(); // a newer flow owns the UI state now
    setSpeaking(false);
    await sleep(250); // let the speaker tail die out before the mic opens (avoids hearing ourselves)
    check(tok);
  }

  function getInput(tok: number, auto: boolean): Promise<Input> {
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
        listenerRef.current.abort();
        done({ text, alts: [], confidence: 1, source: "ui" });
      };
      if (!auto || textModeRef.current || !speechSupported) {
        setListening(false);
        return; // wait for a tap or typed text
      }
      setHeard("");
      cancelSpeech(); // hard guarantee: no TTS audio while the mic is open
      meter.resetStats();
      setListening(true);
      listenerRef.current.start(speechLang(), setInterim).then((r) =>
        done({ text: r.text, alts: r.alts ?? [], confidence: r.confidence, source: "voice", error: r.error }),
      );
    });
  }

  /** If the person speaks Tamil or Hindi while the app is in another language, switch to theirs. */
  function adoptSpokenLanguage(text: string) {
    if (langRef.current === "hinglish" || !langInfo(langRef.current).core) return; // explicit choice, keep it
    const spoken = detectSpokenLanguage(text);
    if (!spoken || spoken === ui()) return;
    langRef.current = spoken;
    setLangState(spoken);
    persist();
    setNotice("");
  }

  /**
   * Ask one question and keep trying until a usable answer arrives.
   * Handles noise, misheard words, commands (repeat / stop / back) and button fallback.
   */
  async function ask<T>(
    tok: number,
    getPrompt: () => string,
    opts: { parse: (text: string) => T | undefined; buttons?: Button[]; score?: (value: T) => number },
  ): Promise<T> {
    let failures = 0;
    let needPrompt = true;
    let askedAt = Date.now();
    for (;;) {
      if (needPrompt) { await say(tok, getPrompt()); askedAt = Date.now(); }
      needPrompt = false;
      setButtons(opts.buttons ?? []);

      // After 2 misses stop auto-listening and wait for a tap (mic, buttons or typing). Never loops forever.
      const auto = failures < 2;
      setButtonsOnly(!auto);
      const listenedFrom = Date.now();
      const inp = await getInput(tok, auto);
      check(tok);

      if (inp.text === "__retry__") {
        failures = 0;
        continue;
      }

      if (inp.error) {
        if (inp.error === "not-allowed" || inp.error === "service-not-allowed") {
          setNotice(S().micBlocked);
          setTextMode(true);
          continue;
        }
        if (inp.error === "language-not-supported") {
          setNotice(S().langUnsupported);
          setTextMode(true);
          continue;
        }
        if (inp.error === "network") {
          networkErrors.current++;
          if (networkErrors.current >= 2) {
            setNotice(S().networkIssue);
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
        if (inp.error === "aborted") { await sleep(500); continue; }
        const noisy = meter.averageLevel() > NOISY_LEVEL;
        // Silence is not a mistake: no apology, just patience. Never re-ask the question for silence.
        await say(tok, failures >= 2 ? S().gentle2 : noisy ? S().noise : S().patience);
        await sleep(600);
        askedAt = Date.now(); // a fresh 15 s of patience after we spoke
        continue;
      }

      if (inp.source === "ui" && inp.text === "") continue;
      pushLog("user", inp.text);
      if (inp.source === "voice") setHeard(inp.text);

      const cmd = parseCommand(inp.text);
      if (cmd === "repeat") {
        needPrompt = true;
        continue;
      }
      if (cmd === "stop") throw new Stopped();
      if (cmd === "back") throw new GoBack();

      adoptSpokenLanguage(inp.text); // reply in the language the person actually speaks

      // The engine often has the right words in its 2nd to 5th guess. Try them all and keep the best parse.
      let value: T | undefined;
      let used = inp.text;
      let best = -1;
      for (const candidate of [inp.text, ...inp.alts]) {
        const v = opts.parse(candidate);
        if (v === undefined) continue;
        const sc = opts.score ? opts.score(v) : 1;
        if (sc > best) { best = sc; value = v; used = candidate; }
      }
      if (value === undefined) {
        const altCmd = inp.alts.map(parseCommand).find(Boolean); // e.g. "what?" heard as an alternative
        if (altCmd === "repeat") { needPrompt = true; continue; }
        failures++;
        if (failures >= 2) await say(tok, S().gentle2);
        else { await say(tok, S().gentle1); needPrompt = true; }
        await sleep(600);
        continue;
      }
      if (used === inp.text && inp.source === "voice" && inp.confidence < 0.25) { // we read back and confirm anyway, so be generous
        failures++;
        const noisy = true; // a very poor guess is almost always background noise
        if (failures >= 2) await say(tok, S().gentle2);
        else { await say(tok, noisy ? S().noise : S().gentle1); needPrompt = true; } // hear the question again, once
        await sleep(600);
        continue;
      }
      if (used !== inp.text) { setHeard(used); pushLog("user", used); adoptSpokenLanguage(used); }
      setButtons([]);
      setButtonsOnly(false);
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

  async function problemStep(tok: number, greet: boolean) {
    setPhase("problem");
    if (greet) await say(tok, S().greeting);
    for (;;) {
      let result: { lang?: LangCode; profile?: Profile };
      try {
        result = await ask(tok, () => S().askProblem, {
          score: (r) => (r.lang ? 100 : Object.keys(r.profile ?? {}).length),
          parse: (t) => {
            const l = detectLanguage(t);
            if (l) return { lang: l };
            return t.trim() ? { profile: parseProfile(t) } : undefined;
          },
        });
      } catch (e) {
        if (e instanceof GoBack) continue; // nothing to go back to yet
        throw e;
      }
      if (result.lang) {
        langRef.current = result.lang;
        setLangState(result.lang);
        persist();
        continue; // ask again in the newly chosen language
      }
      const facts = result.profile ?? {};
      if (hasFacts(facts)) {
        // One sentence filled several slots. Read the understanding back for confirmation.
        const summary = describeProfile(ui(), facts);
        const ok = await confirm(tok, () => S().summary(describeProfile(ui(), facts) || summary));
        if (!ok) continue;
        mergeProfile(facts);
      }
      problemDoneRef.current = true;
      return;
    }
  }

  function occupationButtons(): Button[] {
    return [
      { label: S().btnFarmer, send: "farmer", kind: "option" },
      { label: S().btnWorker, send: "worker", kind: "option" },
      { label: S().btnElderly, send: "elderly", kind: "option" },
      { label: S().btnWidow, send: "widow", kind: "option" },
      { label: S().btnStudentParent, send: "school student", kind: "option" },
      { label: S().btnOther, send: "other", kind: "option" },
    ];
  }

  async function askSlot(tok: number, slot: Slot) {
    setPhase("followup");
    if (slot === "occupation") {
      const p = await ask(tok, () => S().askOccupation, { parse: parseOccupationAnswer, buttons: occupationButtons() });
      historyRef.current.push({ kind: "slot", slot });
      mergeProfile(p);
    } else if (slot === "age") {
      const age = await ask(tok, () => S().askAge, { parse: parseAge });
      const ok = await confirm(tok, () => S().confirmAge(age));
      if (!ok) return;
      historyRef.current.push({ kind: "slot", slot });
      mergeProfile({ age });
    } else if (slot === "land") {
      const buttons: Button[] = ["1", "2", "3", "5", "10"].map((n) => ({ label: n, send: n, kind: "option" as const }));
      const land = await ask(tok, () => S().askLand, { parse: parseLand, buttons });
      const ok = await confirm(tok, () => S().confirmLand(land));
      if (!ok) return;
      historyRef.current.push({ kind: "slot", slot });
      mergeProfile({ landAcres: land });
    } else if (slot === "state") {
      const buttons: Button[] = [
        { label: S().stateTN, send: "tamil nadu", kind: "option" },
        { label: S().stateOther, send: "other", kind: "option" },
      ];
      const state = await ask(tok, () => S().askState, { parse: parseState, buttons });
      historyRef.current.push({ kind: "slot", slot });
      mergeProfile({ state });
    } else {
      const buttons: Button[] = [
        { label: S().incLow, send: "low", kind: "option" },
        { label: S().incMedium, send: "medium", kind: "option" },
        { label: S().incHigh, send: "high", kind: "option" },
      ];
      const income = await ask(tok, () => S().askIncome, { parse: parseIncome, buttons });
      historyRef.current.push({ kind: "slot", slot });
      mergeProfile({ income });
    }
  }

  async function fillProfile(tok: number) {
    for (;;) {
      const slot = nextSlot(profileRef.current);
      if (!slot) return;
      await askSlot(tok, slot);
    }
  }

  async function resultsStep(tok: number): Promise<Scheme | undefined> {
    setPhase("results");
    const list = matchSchemes(profileRef.current);
    setSchemes(list);
    setNearMiss(explainMisses(profileRef.current).map((m) => ({ id: m.scheme.id, name: m.scheme.name, reason: m.reason })));
    if (!resultsSpokenRef.current) {
      resultsSpokenRef.current = true;
      if (list.length === 0) {
        await say(tok, S().resultsNone);
        setPhase("done");
        return undefined;
      }
      await say(tok, S().resultsIntro(list.length));
      for (let i = 0; i < Math.min(3, list.length); i++) {
        await say(tok, S().schemeSpoken(i + 1, list[i].name[ui()], list[i].benefit[ui()]));
      }
    }
    if (list.length === 0) return undefined;
    if (selectedRef.current) return selectedRef.current;
    if (list.length === 1) {
      setSelected(list[0]);
      return list[0];
    }
    const top = list.slice(0, 5); // every card on screen is selectable
    const buttons: Button[] = top.map((s, i) => ({ label: `${i + 1}. ${s.name[ui()]}`, send: String(i + 1), kind: "option" as const }));
    const choice = await ask(tok, () => S().askWhichForm, { parse: (t) => parseChoice(t, top.length), buttons });
    setSelected(top[choice - 1]);
    return top[choice - 1];
  }

  const spacedDigits = (d: string) => d.split("").join(" ");

  async function askFormField(tok: number, key: keyof FormValues): Promise<string> {
    const s = () => S();
    for (;;) {
      let value: string;
      let display: string;
      let label: string;
      if (key === "name") {
        label = s().fName;
        value = await ask(tok, () => s().askName, { parse: cleanName });
        display = value;
      } else if (key === "district") {
        label = s().fDistrict;
        value = await ask(tok, () => s().askDistrict, { parse: cleanDistrict });
        display = value;
      } else {
        label = s().fMobile;
        value = await ask(tok, () => s().askMobile, {
          parse: (t) => {
            const d = parseDigits(t);
            return d.length === 10 ? d : undefined;
          },
        });
        display = spacedDigits(value);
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
    for (const key of ["name", "district", "mobile"] as const) {
      if (formRef.current[key]) continue;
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
    if (item.slot === "age") delete p.age;
    else if (item.slot === "land") delete p.landAcres;
    else if (item.slot === "income") delete p.income;
    else if (item.slot === "state") delete p.state;
    else {
      delete p.occupation;
      delete p.widow;
      delete p.elderly;
      delete p.studentChild;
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
          if (!problemDoneRef.current) {
            await problemStep(tok, first);
            first = false;
          }
          await fillProfile(tok);
          const scheme = await resultsStep(tok);
          if (scheme) await formStep(tok, scheme);
          return;
        } catch (e) {
          if (e instanceof GoBack) {
            undoLast();
            continue;
          }
          throw e;
        }
      }
    } catch (e) {
      if (e instanceof Cancelled) return;
      if (e instanceof Stopped) {
        cancelAll();
        setSpeaking(false);
        setListening(false);
        setButtons([]);
        setPhase("welcome");
        startedRef.current = false;
        setCaption(S().bye);
        await speak(S().bye, speechLang());
        return;
      }
      throw e;
    }
  }

  function cancelAll() {
    tokenRef.current++;
    cancelSpeech();
    listenerRef.current.abort();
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
    problemDoneRef.current = false;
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
    setNotice("");
  };

  /** Called from the big mic button when nothing has started. Must run inside a tap so audio is allowed. */
  const start = () => {
    resetState();
    setTextMode(!speechSupported);
    if (meterEnabled) void meter.start();
    launch(true);
  };

  /** Demo mode: no mic needed. The demo sentence is typed into the box by App.tsx. */
  const startDemo = () => {
    resetState();
    setTextMode(true);
    setDemoText(DEMO_SENTENCE[ui()]);
    launch(true);
  };

  /** Welcome-screen language buttons: choose the language and begin in one tap. */
  const startIn = (code: LangCode) => {
    langRef.current = code;
    setLangState(code);
    persist();
    start();
  };

  const resume = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE_KEY) || "{}");
      resetState();
      setProfile(saved.profile || {});
      setForm(saved.form || {});
      problemDoneRef.current = true;
    } catch { /* ignore */ }
    if (meterEnabled) void meter.start();
    launch(false);
  };

  const startOver = () => {
    cancelAll();
    resetState();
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
      cancelSpeech(); // barge-in by tap: stop talking and listen
      return;
    }
    if (buttonsOnly) {
      injectRef.current?.("__retry__");
      return;
    }
    if (listening) {
      listenerRef.current.stop();
      return;
    }
    if (phase === "done") return startOver();
    if (textModeRef.current && speechSupported) {
      setTextMode(false); // user wants to try voice again
      setNotice("");
    }
  };

  /** A button press or typed text, treated as if the user said it. */
  const inject = (text: string): boolean => {
    if (!startedRef.current || !injectRef.current) return false;
    injectRef.current(text);
    return true;
  };

  const changeLanguage = (code: LangCode) => {
    langRef.current = code;
    setLangState(code);
    persist();
    setNotice("");
    if (startedRef.current && phase !== "welcome") {
      launch(false);
    }
  };

  /** Chip tap: forget one detail and ask for it again. */
  const editSlot = (slot: Slot) => {
    const p = { ...profileRef.current };
    if (slot === "age") { delete p.age; delete p.elderly; }
    if (slot === "land") delete p.landAcres;
    if (slot === "income") delete p.income;
    if (slot === "state") delete p.state;
    if (slot === "occupation") { delete p.occupation; delete p.widow; delete p.elderly; delete p.studentChild; }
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
    if (injectRef.current && idx < 5) injectRef.current(String(idx + 1));
  };

  // Warn once if no voice is installed for the chosen language.
  useEffect(() => {
    const info = langInfo(lang);
    const t = window.setTimeout(() => {
      if (info.code !== "en" && info.code !== "hinglish" && !hasVoice(info.speech)) setNotice(STRINGS[info.ui].noVoice);
    }, 600);
    return () => window.clearTimeout(t);
  }, [lang]);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("demo") === "1") startDemo();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => cancelAll(), []); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    lang, phase, caption, interim, listening, speaking, profile, schemes, selected, form, buttons,
    buttonsOnly, notice, log, textMode, hasSaved, waiting, demoText, heard, nearMiss,
    startIn, startDemo, consumeDemo: () => setDemoText(""),
    ui: ui(), S: S(),
    start, resume, startOver, clearData, micTap, inject, changeLanguage, editSlot, selectScheme,
    occupationLabel: (p: Profile) => occupationLabel(ui(), p),
    incomeLabel: (i: Profile["income"]) => incomeLabel(ui(), i),
  };
}
