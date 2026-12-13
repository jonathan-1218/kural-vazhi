import { combine, type Combined } from "./sheet";
import { useCallback, useEffect, useRef, useState } from "react";
import { LANGS, STRINGS, incomeLabel, langInfo, occupationLabel } from "./lang";
import { MENU_TEXT } from "./menutext";
import { addHistory, clearHistory, listHistory, removeHistory, type Saved } from "./history";
import { SCHEMES } from "./schemes";
import { useKural } from "./useKural";
import { setSpeechRate } from "./speech";
import { UI_TEXT, type UiText } from "./uitext";
import { addFeedback, exportJson, hasConsent, listFeedback, setConsent } from "./feedback";
import { evaluate, whyMatch } from "./matcher";
import { TRIP, tripPlan } from "./plan";
import type { FormValues, L3, LangCode, Profile, Scheme, Slot, UiLang } from "./types";
import {
  App as Shell, Chips, DeleteDialog, DemoLink, Dock, DocSection, Digits, Group, Hero, Icon, Logo, Notice, Options, Page, PageBar,
  Points, Row, SampleHint, Schemes, Segmented, Sheet, Stage, Tools, Top, TypeBox, YesNo, useTheme,
} from "./components";
import type { ThemeMode } from "./components";
import type { MicPhase } from "./components";

import { aiAllowed, setAiAllowed } from "./consent";
type View = "home" | "settings" | "profile" | "legal" | "privacy" | "terms" | "help" | "feedback" | "history" | "ai" | "notices";
const SPEEDS = { slow: 0.75, normal: 0.9, fast: 1.05 } as const;
type Speed = keyof typeof SPEEDS;
type Size = "normal" | "large" | "xl";
const DEMO_LABEL = { ta: "டெமோ முறை (மைக் இல்லை)", hi: "डेमो मोड (बिना माइक)", en: "Demo mode (no mic)" } as const;
const PREFS_KEY = "kv-prefs";
const TRUST_KEY = "kv-trust";
const LANG_SET_KEY = "kv-langset"; // the person has picked a language once, so the picker is skipped next time

const SRC: L3 = { en: "Source and date", ta: "ஆதாரமும் தேதியும்", hi: "स्रोत और तारीख" };
const SRC_NOTE: L3 = { en: "Not fully verified. Confirm the details at the office.", ta: "முழுமையாக உறுதி செய்யப்படவில்லை. அலுவலகத்தில் உறுதி செய்யுங்கள்.", hi: "पूरी तरह पुष्ट नहीं। दफ़्तर में पुष्टि करें।" };
const FEES: L3 = { en: "Fees", ta: "கட்டணம்", hi: "फ़ीस" };
const CHECKED: L3 = { en: "checked", ta: "சரிபார்த்த தேதி", hi: "जाँचा गया" };
const SHARE_NOTE: L3 = { en: "Sharing sends this sheet's text (scheme, documents, where to go) through the app you pick. Your phone number and name are not included.", ta: "பகிர்தல் நீங்கள் தேர்ந்தெடுக்கும் செயலி வழியாக இந்தத் தாளின் உரையை (திட்டம், ஆவணங்கள், எங்கே செல்வது) அனுப்பும். உங்கள் எண்ணும் பெயரும் சேராது.", hi: "साझा करने पर इस शीट का पाठ (योजना, दस्तावेज़, कहाँ जाना है) आपके चुने ऐप से जाएगा। आपका नंबर और नाम शामिल नहीं हैं।" };
const SNAPSHOT: L3 = { en: "A saved copy as it was on", ta: "சேமித்த நகல், இந்தத் தேதியில் இருந்தபடி:", hi: "सहेजी हुई प्रति, इस तारीख़ की स्थिति:" };
const REMOVE: L3 = { en: "Remove", ta: "நீக்கு", hi: "हटाएँ" };
const LINKS: L3 = { en: "Apply online (official site)", ta: "இணையத்தில் விண்ணப்பிக்க (அரசுத் தளம்)", hi: "ऑनलाइन आवेदन (सरकारी साइट)" };
const WA: L3 = { en: "Send on WhatsApp", ta: "வாட்ஸ்அப்பில் அனுப்பு", hi: "WhatsApp पर भेजें" };
/** WhatsApp chat with the number given on the form (or a contact picker without one), prefilled with the sheet: no name or number in the text. */
const sendWhatsApp = (c: Combined, mobile: string | undefined, docsTitle: string, applyAt: string, u: UiLang) => {
  const text = [c.names.join(" + "), "", `${docsTitle}:`, ...c.docs.map((d) => `- ${d}`), "", `${applyAt}:`, ...c.apply.map((l) => `- ${l}`), "", `${LINKS[u]}:`, ...c.links.map((l) => `- ${c.links.length > 1 ? `${l.name}: ` : ""}${l.url}`)].join("\n");
  const to = (mobile ?? "").replace(/\D/g, "").slice(-10);
  window.open(`https://wa.me/${to.length === 10 ? "91" + to : ""}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
};
const ALSO: L3 = { en: "On this sheet", ta: "இந்தத் தாளில்", hi: "इस शीट में" };
/** What is still open, where the facts came from and the fee note: the same lines on screen, on paper and when shared. */
const sheetLabels = (u: UiLang) => ({ still: STRINGS[u].stillCheck, src: SRC[u], fees: FEES[u], checked: CHECKED[u], unverified: SRC_NOTE[u], shield: TRIP.shield[u] });
const sheetFor = (list: Scheme[], pr: Profile, u: UiLang) => combine(list, pr, u, sheetLabels(u));

/** A stated yearly figure when there is one ("₹3,00,000 a year"), else the band. */
const incomeText = (u: UiLang, pr: Profile): string => pr.incomeAmount ? `₹${pr.incomeAmount.toLocaleString("en-IN")} ${{ en: "a year", ta: "ஆண்டுக்கு", hi: "सालाना" }[u]}` : incomeLabel(u, pr.income);

/** The rows of a help sheet, in one language. Used for the live sheet and for saved ones. */
function sheetRows(pr: Profile, fm: FormValues, u: UiLang): Array<[string, string]> {
  const s = STRINGS[u];
  const r: Array<[string, string]> = [[s.fName, fm.name ?? ""], [s.fAge, pr.age !== undefined ? String(pr.age) : ""], [s.fOccupation, occupationLabel(u, pr)]];
  if (pr.landAcres !== undefined) r.push([s.fLand, `${pr.landAcres} ${s.acres}`]);
  if (pr.landTenure) r.push([s.fTenure, s.tenureValue[pr.landTenure] + (pr.ownedAcres !== undefined || pr.leasedAcres !== undefined ? ` (${[pr.ownedAcres !== undefined ? `${pr.ownedAcres} ${s.acres} ${s.tenureValue.owned}` : "", pr.leasedAcres !== undefined ? `${pr.leasedAcres} ${s.acres} ${s.tenureValue.leased}` : ""].filter(Boolean).join(", ")})` : "")]);
  if (pr.income) r.push([s.fIncome, incomeText(u, pr)]);
  if (pr.state) r.push([s.fState, pr.state === "TN" ? s.stateTN : s.stateOther]);
  r.push([s.fDistrict, fm.district ?? ""], [s.fMobile, fm.mobile ?? ""]);
  return r;
}
const pickedBefore = () => {
  try { const q = new URLSearchParams(window.location.search); return q.has("lang") || q.has("demo"); } catch { return false; } // the language is asked on every visit; the last one is pre-selected
};

function loadPrefs(): { speed: Speed; size: Size } {
  try {
    const p = JSON.parse(localStorage.getItem(PREFS_KEY) || "{}");
    return { speed: p.speed in SPEEDS ? p.speed : "normal", size: ["normal", "large", "xl"].includes(p.size) ? p.size : "normal" };
  } catch { return { speed: "normal", size: "normal" }; }
}

function useOnline() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const up = () => setOnline(true), down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => { window.removeEventListener("online", up); window.removeEventListener("offline", down); };
  }, []);
  return online;
}

export default function App() {
  const k = useKural();
  const { S, ui } = k;
  const T = UI_TEXT[ui];
  const M = MENU_TEXT[ui];
  const theme = useTheme();
  const [view, setView] = useState<View>("home");
  const [aiOn, setAiOn] = useState(aiAllowed);
  const [dropped, setDropped] = useState<string[]>([]); // schemes the person removed from the shared sheet
  const [typed, setTyped] = useState("");
  const [prefs, setPrefs] = useState(loadPrefs);
  const [stage, setStage] = useState<"lang" | "menu">(() => (pickedBefore() ? "menu" : "lang"));
  const [saved, setSaved] = useState<Saved[]>(listHistory);
  const [openId, setOpenId] = useState<string | undefined>();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const closeDelete = useCallback(() => setConfirmDelete(false), []);
  const online = useOnline();
  const [trusted, setTrusted] = useState(() => { try { return localStorage.getItem(TRUST_KEY) === "1"; } catch { return false; } });
  const acceptTrust = () => { setTrusted(true); try { localStorage.setItem(TRUST_KEY, "1"); } catch { /* storage may be unavailable */ } };

  // Browser and hardware Back: every page opens as a history entry (depth in state.d), so Back closes one page at a time.
  const go = (v: View) => { window.history.pushState({ kv: v, d: (window.history.state?.d ?? 0) + 1 }, ""); setView(v); };
  const goBack = () => (window.history.state?.d ? window.history.back() : setView("home"));
  const goHome = () => { const d = window.history.state?.d ?? 0; if (d) window.history.go(-d); else setView("home"); };
  useEffect(() => {
    if (window.history.state?.kv) window.history.replaceState(null, ""); // after a reload we are on the home view again
    const pop = (e: PopStateEvent) => setView(e.state?.kv ?? "home");
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, []);

  const started = k.phase !== "welcome";
  // A new page (or a new stage of the conversation) always opens at its top, never at the old scroll position.
  useEffect(() => { window.scrollTo(0, 0); document.querySelector(".app")?.scrollTo?.(0, 0); }, [view, stage, started, k.phase === "done"]);
  const startedRef = useRef(false);
  startedRef.current = started;
  const p = k.profile;
  const current = LANGS.find((l) => l.code === k.lang);

  // language, text size and voice speed apply to the whole page
  useEffect(() => { document.documentElement.lang = ui; }, [ui]);
  useEffect(() => {
    const r = document.documentElement;
    if (prefs.size === "normal") r.removeAttribute("data-text"); else r.setAttribute("data-text", prefs.size);
    setSpeechRate(SPEEDS[prefs.speed]);
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch { /* storage may be unavailable */ }
  }, [prefs]);

  // Demo mode: whenever the app is waiting for an answer, type the next scripted answer and send it.
  const typing = useRef(false);
  const [demoStep, setDemoStep] = useState(0);
  useEffect(() => {
    if (k.demoAnswers.length === 0) { setDemoStep(0); return; }
    const text = k.demoAnswers[demoStep];
    if (text === undefined || !k.waiting || typing.current) return;
    typing.current = true;
    let i = 0;
    const timer = window.setInterval(() => {
      i++;
      setTyped(text.slice(0, i));
      if (i >= text.length) {
        window.clearInterval(timer);
        window.setTimeout(() => { k.inject(text); setTyped(""); typing.current = false; setDemoStep((n) => n + 1); }, 300);
      }
    }, 30);
    return () => window.clearInterval(timer);
  }, [k.waiting, k.demoAnswers, demoStep]); // eslint-disable-line react-hooks/exhaustive-deps

  // On a phone the finished form sits below the fold: bring it into view.
  useEffect(() => {
    if (k.phase !== "done" || view !== "home") return;
    const sheet = document.querySelector(".sheet");
    sheet?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    sheet?.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true }); // screen readers start at the new content
  }, [k.phase, view]);

  // A finished help sheet is saved on this phone (once per run) so it can be opened again from "My saved help sheets".
  // up to two featured schemes share one sheet; the person can remove either, but one always stays
  const featured = k.selected ? [k.selected, ...k.schemes.filter((x) => x.id !== k.selected!.id)].slice(0, 2).filter((x) => !dropped.includes(x.id)) : [];
  const savedRun = useRef(false);
  useEffect(() => {
    if (k.phase !== "done") { savedRun.current = false; return; }
    if (!k.selected || !featured.length) return;
    // saved again when a scheme is removed, so the saved copy is exactly the sheet that was printed
    addHistory({ lang: ui, schemeId: featured[0].id, profile: p, form: k.form, matched: k.schemes.map((x) => x.id), chosen: featured.map((x) => x.id) });
    setSaved(listHistory());
  }, [k.phase, featured.map((x) => x.id).join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (view === "history") setSaved(listHistory()); if (view !== "history") setOpenId(undefined); }, [view]);

  const pick = (code: LangCode) => {
    try { localStorage.setItem(LANG_SET_KEY, "1"); } catch { /* storage may be unavailable */ }
    setStage("menu");
    void askMenu(code);
  };

  /** Greet, ask "what would you like to do?", listen; "saved sheets" opens them, anything else starts the conversation. */
  const askMenu = async (code: LangCode, greet = true) => {
    const r = await k.greetAndListenMenu(code, MENU_TEXT[langInfo(code).ui].menuAsk, trusted, greet);
    if (startedRef.current) return; // the conversation already began (a tap on "Find a scheme", or the mic): the menu listener must never start it a second time
    if (r === "saved") go("history");
    else if (r === "find" || (!greet && r === undefined)) k.start(false); // the menu already greeted and listened; continue directly to the first scheme question
  };

  const submit = (text: string) => {
    if (!text.trim()) return;
    if (k.inject(text.trim())) setTyped(""); // keep the text if the app was still speaking and could not take it
  };

  // ---- state -> look (colour AND icon AND label, never colour alone)
  const micPhase: MicPhase = k.speaking ? "speaking" : k.listening ? "listening" : "idle";
  const retry = !k.speaking && !k.listening && k.buttonsOnly;
  const heroState = k.phase === "done" ? "ok" : retry ? "off" : k.listening ? "on" : k.speaking ? "talk" : "";
  const statusLabel = k.speaking ? S.speaking : k.listening ? S.listening : k.waiting && !k.textMode && !k.buttonsOnly ? S.micStarting : retry ? S.tapToRetry : S.tapToStart;
  const compact = started && ["results", "form", "done"].includes(k.phase);

  const chips: { id: Slot; label: string; value: string }[] = [];
  if (p.name) chips.push({ id: "name", label: S.fName, value: p.name });
  if (p.occupation) chips.push({ id: "occupation", label: S.fOccupation, value: k.occupationLabel(p) });
  if (p.age !== undefined) chips.push({ id: "age", label: S.fAge, value: String(p.age) });
  if (p.landAcres !== undefined) chips.push({ id: "land", label: S.fLand, value: `${p.landAcres} ${S.acres}` });
  if (p.landTenure) chips.push({ id: "tenure", label: S.fTenure, value: S.tenureValue[p.landTenure] });
  if (p.income) chips.push({ id: "income", label: S.fIncome, value: incomeText(ui, p) });
  if (p.state) chips.push({ id: "state", label: S.fState, value: p.state === "TN" ? S.stateTN : S.stateOther });

  const askDelete = () => setConfirmDelete(true);
  const dialog = confirmDelete && (
    <DeleteDialog
      title={T.deleteTitle} body={T.deleteBody} yes={T.deleteYes} no={T.deleteNo}
      onNo={closeDelete}
      onYes={() => { k.clearData(); clearHistory(); setSaved([]); setConsent(false); setConfirmDelete(false); goHome(); }}
    />
  );

  // ================================================================ other pages
  if (view !== "home") {
    const title = { settings: T.settings, profile: T.profile, legal: T.legal, privacy: T.privacy, terms: T.terms, help: T.help, feedback: T.feedback, history: M.historyTitle, ai: M.ai, notices: M.notices }[view];
    return (
      <Shell className={`paged ${confirmDelete ? "dialogged" : ""}`}>
        <PageBar title={title} onBack={goBack} backLabel={T.back} />
        <Page>
          {view === "settings" && (
            <>
              <Group title={T.theme}>
                <div className="row col"><Segmented value={theme.mode} onChange={(m) => theme.setMode(m as ThemeMode)} options={[
                  { id: "light", label: T.light, icon: "sun" }, { id: "dark", label: T.dark, icon: "moon" }, { id: "auto", label: T.system, icon: "sliders" }, { id: "contrast", label: T.contrast, icon: "contrast" },
                ]} /></div>
              </Group>
              <Group title={T.language}>
                {LANGS.map((l) => (
                  <Row key={l.code} title={l.native} sub={l.core ? undefined : S.beta} lang={l.speech.slice(0, 2)} onClick={() => k.changeLanguage(l.code)}>
                    {l.code === k.lang ? <Icon name="check" size={26} sw={3} /> : <span style={{ width: 26 }} />}
                  </Row>
                ))}
              </Group>
              <Group title={T.voiceSpeed}>
                <div className="row col"><Segmented value={prefs.speed} onChange={(v) => setPrefs({ ...prefs, speed: v as Speed })} options={[
                  { id: "slow", label: T.slow }, { id: "normal", label: T.normal }, { id: "fast", label: T.fast },
                ]} /></div>
              </Group>
              <Group title={T.textSize}>
                <div className="row col"><Segmented value={prefs.size} onChange={(v) => setPrefs({ ...prefs, size: v as Size })} options={[
                  { id: "normal", label: T.sizeNormal }, { id: "large", label: T.sizeLarge }, { id: "xl", label: T.sizeXL },
                ]} /></div>
              </Group>
              <Group title={T.help}>
                <Row icon="help" title={T.helpLabel} onClick={() => go("help")} />
                <Row icon="pencil" title={T.feedback} onClick={() => go("feedback")} />
              </Group>
              <Group title={T.profile}>
                <Row icon="user" title={T.profile} sub={T.savedOnPhone} onClick={() => go("profile")} />
                <Row icon="doc" title={M.historyTitle} sub={saved.length ? String(saved.length) : undefined} onClick={() => go("history")} />
                <Row icon="shield" title={T.legal} onClick={() => go("legal")} />
                <Row icon="trash" title={T.deleteData} onClick={askDelete} />
              </Group>
            </>
          )}
          {view === "profile" && (
            <>
              <p className="hint"><Icon name="lock" size={26} /><span>{T.savedOnPhone}</span></p>
              {chips.length > 0 ? (
                <>
                  <p className="hint"><Icon name="pencil" size={26} /><span>{S.tapToCorrect}</span></p>
                  <Chips items={chips} onEdit={(id) => { k.editSlot(id as Slot); goHome(); }} />
                </>
              ) : <p className="center">{T.profileEmpty}</p>}
              <Row icon="doc" title={M.historyTitle} sub={saved.length ? String(saved.length) : undefined} onClick={() => go("history")} />
              <Row icon="lock" title={M.aiLink} onClick={() => go("ai")} />
              <button className="big danger" onClick={askDelete}><Icon name="trash" size={26} /><span>{T.deleteData}</span></button>
            </>
          )}
          {view === "history" && <HistoryPage saved={saved} openId={openId} onOpen={setOpenId} onDelete={(id) => { removeHistory(id); setSaved(listHistory()); setOpenId(undefined); }} ui={ui} T={T} M={M} />}
          {view === "ai" && (<><section className="group"><Row icon="lock" title={aiOn ? M.aiToggleOn : M.aiToggleOff} sub={M.aiToggleNote} onClick={() => { setAiAllowed(!aiOn); setAiOn(!aiOn); }}>{aiOn ? <Icon name="check" size={26} sw={3} /> : <span style={{ width: 26 }} />}</Row></section><div className="doc">{M.aiDoc.map(([h, body]) => <DocSection key={h} title={h}>{body}</DocSection>)}</div>
            <button className="big ghost end" onClick={() => go("privacy")}><Icon name="lock" size={26} /><span>{T.privacy}</span></button></>)}
          {view === "notices" && <div className="doc">{M.noticesDoc.map(([h, body]) => <DocSection key={h} title={h}>{body}</DocSection>)}</div>}
          {view === "legal" && (
            <>
            <Group title={T.legal}>
              <Row tile icon="shield" title={T.privacy} onClick={() => go("privacy")} />
              <Row tile icon="lock" title={M.aiLink} onClick={() => go("ai")} />
              <Row tile icon="doc" title={T.terms} onClick={() => go("terms")} />
              <Row tile icon="info" title={M.notices} onClick={() => go("notices")} />
            </Group>
            <div className="legal-foot"><Logo size={48} /><div><b>குரல் வழி</b><span>{T.protoNote}</span></div></div>
            </>
          )}
          {view === "feedback" && <FeedbackPage T={T} lang={k.lang} />}
          {view === "help" && (
            <div className="help">
              <p className="hint"><Icon name="mic" size={26} /><span>{T.helpHow}</span></p>
              <section className="group"><h2>{T.helpSayTitle}</h2><Points items={T.helpSay.map((text) => ({ icon: "wave", text }))} /></section>
              <section className="group"><h2>{T.helpCmdTitle}</h2><Points items={T.helpCmd.map((text, i) => ({ icon: ["repeat", "back", "arrow", "x"][i], text }))} /></section>
              <p className="hint"><Icon name="keyboard" size={26} /><span>{T.helpType}</span></p>
            </div>
          )}
          {(view === "privacy" || view === "terms") && (
            <>
              <div className="doc">
                {(view === "privacy" ? T.privacyDoc : T.termsDoc).map(([h, body]) => <DocSection key={h} title={h}>{body}</DocSection>)}
              </div>
              <button className="big go end" onClick={goBack}><Icon name="check" size={26} sw={3} /><span>{T.gotIt}</span></button>
            </>
          )}
        </Page>
        {dialog}
      </Shell>
    );
  }

  // ====================================================================== home
  const yes = k.buttons.find((b) => b.kind === "yes");
  const no = k.buttons.find((b) => b.kind === "no");
  const isYesNo = k.buttons.length > 0 && k.buttons.every((b) => b.kind === "yes" || b.kind === "no");
  const showButtons = k.buttons.length > 0 && k.phase !== "results"; // scheme choices are the cards themselves
  const formKeys = ["name", "district", "mobile"] as const;
  const formLabel = { name: S.fName, district: S.fDistrict, mobile: S.fMobile };
  const formCur = formKeys.find((x) => !k.form[x]);
  const formDone = formKeys.filter((x) => k.form[x]).length;
  const coreLangs = LANGS.filter((l) => l.core);
  const top = <Top name="குரல் வழி" settingsLabel={T.settingsLabel} onSettings={() => go("settings")} helpLabel={T.helpLabel} onHelp={() => go("help")} />;
  const canShare = typeof navigator.share === "function"; // hidden where the browser cannot share
  // up to two featured schemes share one sheet; the person can remove either, but one always stays
  const combo = featured.length ? sheetFor(featured, p, ui) : undefined;
  const share = () => {
    if (!combo) return;
    const text = [combo.names.join(" + "), "", `${S.docsTitle}:`, ...combo.docs.map((d) => `- ${d}`), "", `${S.applyAt}:`, ...combo.apply.map((l) => `- ${l}`), ...combo.extras.flatMap((x) => ["", `${x.title}:`, ...x.lines.map((l) => `- ${l}`)]), "", S.sampleNote].join("\n");
    navigator.share({ title: combo.names.join(" + "), text }).catch(() => { /* cancelled */ });
  };

  return (
    <Shell className={confirmDelete ? "dialogged" : ""}>
      <Hero state={heroState} top={top}>
        {k.phase === "done"
          // design: the finished form is the first thing under the header, so the hero is just the header here
          ? <p className="sr-only" aria-live="polite">{k.caption}</p>
          : <Stage
              caption={k.caption || (stage === "lang" ? S.chooseLanguage : M.menuAsk)} phase={micPhase} interim={k.interim} heard={k.heard ? `${S.heard}: “${k.heard}”` : ""} row={compact}
              onMic={started ? k.micTap : stage === "lang" ? () => { void k.listenForLanguage().then((c) => { if (c) pick(c); }); } : trusted ? k.micTap : () => undefined} micLabel={statusLabel} statusLabel={statusLabel} retry={retry}
            />}
      </Hero>

      <Dock>
        {k.notice && <Notice icon="info" text={k.notice} action={k.noticeRetry ? S.tryAgain : undefined} onAction={k.noticeRetry ? k.retryVoice : undefined} />}
        {!online && <Notice calm icon="wifioff" text={T.offline} />}
        {current && !current.core && <Notice calm text={S.beta} />}

        {!started && stage === "lang" && (
          <>
            <p className="lang-note"><span lang="ta">உங்கள் மொழியைத் தேர்ந்தெடுங்கள்</span><span lang="hi">अपनी भाषा चुनें</span><span lang="en">Choose your language</span></p>
            <section className="langs" aria-label={S.chooseLanguage}>
              {coreLangs.map((l) => (
                <button key={l.code} className={l.code === k.lang ? "sel" : ""} lang={l.speech.slice(0, 2)} onClick={() => pick(l.code as LangCode)}>
                  {l.code === k.lang && <Icon name="check" size={22} sw={3} />}<span>{l.native}</span>
                </button>
              ))}
            </section>
            <DemoLink label={DEMO_LABEL[ui]} onClick={() => { window.history.replaceState(null, "", "?demo=1"); setStage("menu"); k.startDemo(); }} />
          </>
        )}

        {!started && stage === "menu" && (
          <>
            {!trusted && <Notice calm icon="lock" text={M.agree} action={M.agreeBtn} onAction={acceptTrust} />}
            <section className="menu" aria-label={M.menuAsk}>
              <button className="big go menu-main" disabled={!trusted} onClick={() => k.start()}><Icon name="mic" size={34} /><span>{M.newChat}<small>{M.newChatSub}</small></span></button>
              <button className="big menu-hist" onClick={() => go("history")}><Icon name="doc" size={30} /><span>{M.pastSheets}<small>{M.pastSheetsSub}{saved.length ? ` · ${saved.length}` : ""}</small></span></button>
            </section>
            {k.hasSaved && trusted && (
              <div className="resume no-print">
                <button className="big ghost" onClick={k.resume}><Icon name="restart" size={26} /><span>{S.resume}</span></button>
              </div>
            )}
            <div className="menu-foot no-print">
              <DemoLink label={DEMO_LABEL[ui]} onClick={() => { window.history.replaceState(null, "", "?demo=1"); k.startDemo(); }} />
              <button className="demo-link" onClick={() => setStage("lang")}>{M.changeLanguage}</button>
            </div>
          </>
        )}

        {showButtons && (isYesNo && yes && no
          ? <YesNo yes={yes.label} no={no.label} onYes={() => k.inject(yes.send)} onNo={() => k.inject(no.send)} />
          : <Options items={k.buttons.map((b) => ({ id: b.send, label: b.label }))} onPick={(id) => k.inject(id)} />)}

        {k.phase === "form" && (
          <section className="progress" aria-label={S.formTitle}>
            <div className="bar">{formKeys.map((x) => <i key={x} className={k.form[x] ? "done" : x === formCur ? "cur" : ""} />)}</div>
            {formKeys.map((x) => (
              <div key={x} className={`field ${x === formCur ? "cur" : ""}`}>
                <div>
                  <span className="lbl">{formLabel[x]}</span>
                  <span className="val">{x === "mobile" ? <Digits value={k.form.mobile ?? ""} /> : (k.form[x] ?? "")}</span>
                </div>
                <span className="st">{k.form[x] ? <Icon name="check" size={28} sw={3} /> : x === formCur ? <Icon name="mic" size={28} /> : null}</span>
              </div>
            ))}
            <p className="hint"><Icon name="info" size={26} /><span>{formDone + (formCur ? 1 : 0)} / 3</span></p>
          </section>
        )}

        {k.schemes.length > 0 && k.phase !== "done" && (
          <section className="group">
            <h2>{S.schemesTitle}</h2>
            <Schemes
              items={k.schemes.map((s) => ({ id: s.id, name: s.name[ui], benefit: s.benefit[ui], why: whyMatch(s, p, ui, S.because) }))}
              selected={k.selected?.id}
              onPick={(id) => { if (k.phase === "results") k.selectScheme(id); }}
            />
            <SampleHint text={S.sampleNote} />
          </section>
        )}

        {k.nearMiss.length > 0 && k.phase !== "done" && (
          <section className="group possible" aria-label={S.possibleTitle}>
            <h2>{S.possibleTitle}</h2>
            <ul className="points">
              {k.nearMiss.map((m, i) => k.schemes.length === 0 && k.phase === "results"
                ? <li key={m.id}><button className="scheme" onClick={() => k.tap(String(i + 1))}><span className="rank">{i + 1}</span><span className="txt"><span className="name">{m.name[ui]}</span><span className="check">{m.reason[ui]}</span></span></button></li>
                : <li key={m.id}><b>{m.name[ui]}</b><span className="check"> · {m.reason[ui]}</span></li>)}
            </ul>
          </section>
        )}

        {k.schemes.length > 1 && k.phase !== "done" && (
          <section className="group trip">
            <h2>{TRIP.title(k.schemes.length)[ui]}</h2>
            <ul className="points">
              {tripPlan(k.schemes, ui).map((d) => <li key={d.doc}>{d.doc}{d.count > 1 && <span className="count"> · {TRIP.forN(d.count)[ui]}</span>}</li>)}
            </ul>
            <p className="hint"><Icon name="info" size={26} /><span>{TRIP.shield[ui]}</span></p>
          </section>
        )}

        {k.phase === "done" && k.selected && combo && (
          <Sheet
            title={S.formTitle}
            scheme={{ label: S.fScheme, name: combo.names.join(" + ") }}
            rows={sheetRows(p, k.form, ui)}
            docsTitle={S.docsTitle} docs={combo.docs} applyLabel={S.applyAt} apply={combo.apply.join("\n")} extras={combo.extras}
            removable={featured.length > 1 ? featured.map((x) => ({ id: x.id, label: `${REMOVE[ui]}: ${x.name[ui]}` })) : []} onRemove={(id) => setDropped((d) => [...d, id])} alsoLabel={ALSO[ui]} shareNote={SHARE_NOTE[ui]} foot={S.sampleNote}
            printLabel={S.printPdf} startLabel={S.startOver} onStart={() => { setDropped([]); k.startOver(); }}
            shareLabel={T.share} onShare={canShare ? share : undefined}
            linksTitle={LINKS[ui]} links={combo.links} waLabel={WA[ui]} onWhatsApp={() => sendWhatsApp(combo, k.form.mobile, S.docsTitle, S.applyAt, ui)}
          />
        )}


        {chips.length > 0 && k.phase !== "done" && (
          <section className="group no-print" aria-label={S.yourDetails}>
            <Chips items={chips} onEdit={(id) => k.editSlot(id as Slot)} />
          </section>
        )}

        {started && k.phase !== "done" && (
          <>
            <TypeBox
              value={typed} onChange={setTyped} onSend={submit} placeholder={S.typePlaceholder} ariaLabel={S.typeInstead}
              send={S.send} waiting={k.waiting}
            />
            <Tools onRepeat={() => k.tap("repeat")} onBack={() => k.tap("back")} onRestart={k.startOver} repeat={S.repeat} back={S.back} restart={S.startOver} />
          </>
        )}
      </Dock>
      {dialog}
    </Shell>
  );
}

/** Opt-in feedback: nothing is stored until the person agrees; everything stays on the phone. */
function FeedbackPage({ T, lang }: { T: UiText; lang: string }) {
  const [on, setOn] = useState(hasConsent);
  const [useful, setUseful] = useState<boolean | undefined>();
  const [note, setNote] = useState("");
  const [count, setCount] = useState(() => listFeedback().length);
  const [saved, setSaved] = useState(false);
  const download = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([exportJson()], { type: "application/json" }));
    a.download = "kural-vazhi-feedback.json";
    a.click();
    URL.revokeObjectURL(a.href);
  };
  if (!on) return (
    <div className="fb">
      <p className="hint"><Icon name="lock" size={26} /><span>{T.fbConsent}</span></p>
      <button className="big" onClick={() => { setConsent(true); setOn(true); }}><Icon name="check" size={26} /><span>{T.fbOn}</span></button>
    </div>
  );
  return (
    <div className="fb">
      <h2 id="fb-q">{T.fbUseful}</h2>
      <div className="seg" role="group" aria-labelledby="fb-q">
        <button className={useful === true ? "sel" : ""} aria-pressed={useful === true} onClick={() => setUseful(true)}><span>{T.fbYes}</span></button>
        <button className={useful === false ? "sel" : ""} aria-pressed={useful === false} onClick={() => setUseful(false)}><span>{T.fbNo}</span></button>
      </div>
      <label htmlFor="fb-note">{T.fbNote}</label>
      <textarea id="fb-note" value={note} maxLength={500} onChange={(e) => { setNote(e.target.value); setSaved(false); }} />
      <button className="big" disabled={useful === undefined} onClick={() => { if (addFeedback(!!useful, note, lang)) { setCount(listFeedback().length); setNote(""); setUseful(undefined); setSaved(true); } }}>
        <Icon name="check" size={26} /><span>{T.fbSave}</span></button>
      <p role="status" aria-live="polite">{saved ? T.fbSaved : ""}</p>
      <p>{T.fbCount} {count}</p>
      <button className="big" disabled={count === 0} onClick={download}><Icon name="doc" size={26} /><span>{T.fbExport}</span></button>
      <button className="big danger" onClick={() => { setConsent(false); setOn(false); setCount(0); }}><Icon name="trash" size={26} /><span>{T.fbOff}</span></button>
    </div>
  );
}

/** The saved help sheets: a list, and one sheet opened in full (print or share from there). */
function HistoryPage({ saved, openId, onOpen, onDelete, ui, T, M }: { saved: Saved[]; openId?: string; onOpen: (id?: string) => void; onDelete: (id: string) => void; ui: UiLang; T: UiText; M: (typeof MENU_TEXT)["en"] }) {
  const S = STRINGS[ui];
  const when = (ts: number) => new Date(ts).toLocaleDateString(ui === "ta" ? "ta-IN" : ui === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "short", year: "numeric" });
  const open = saved.find((x) => x.id === openId);
  const sc = open && SCHEMES.find((x) => x.id === open.schemeId);
  const chosen = open ? (open.chosen?.length ? open.chosen : [open.schemeId]).map((id) => SCHEMES.find((x) => x.id === id)).filter((x): x is Scheme => !!x) : [];
  const combo = open && chosen.length ? sheetFor(chosen, open.profile, ui) : undefined;
  if (open && sc && combo) {
    return (
      <>
        <p className="hint no-print"><Icon name="info" size={26} /><span>{SNAPSHOT[ui]} {when(open.ts)}</span></p>
        <Sheet
          title={S.formTitle} scheme={{ label: S.fScheme, name: combo.names.join(" + ") }} rows={sheetRows(open.profile, open.form, ui)}
          docsTitle={S.docsTitle} docs={combo.docs} applyLabel={S.applyAt} apply={combo.apply.join("\n")} extras={combo.extras} foot={S.sampleNote}
          printLabel={S.printPdf} startLabel={T.back} onStart={() => onOpen(undefined)}
          linksTitle={LINKS[ui]} links={combo.links} waLabel={WA[ui]} onWhatsApp={() => sendWhatsApp(combo, open.form.mobile, S.docsTitle, S.applyAt, ui)}
        />
        {open.matched.length > chosen.length && <p className="hint no-print"><Icon name="info" size={26} /><span>{M.alsoMatched}: {open.matched.filter((id) => !chosen.some((c) => c.id === id)).map((id) => SCHEMES.find((x) => x.id === id)?.name[ui]).filter(Boolean).join(", ")}</span></p>}
        <button className="big danger no-print" onClick={() => onDelete(open.id)}><Icon name="trash" size={26} /><span>{M.deleteSheet}</span></button>
      </>
    );
  }
  if (!saved.length) return <p className="center">{M.historyEmpty}</p>;
  return (
    <div className="list">
      {saved.map((x) => {
        const s = SCHEMES.find((y) => y.id === x.schemeId);
        const d = new Date(x.ts);
        return s ? (
          <button key={x.id} className="row saved" onClick={() => onOpen(x.id)}>
            <span className="date" aria-hidden="true"><b>{d.getDate()}</b><i>{d.toLocaleDateString("en-IN", { month: "short" }).toUpperCase()}</i></span>
            <span className="rt">{s.name[ui]}<small>{`${M.savedOn} ${when(x.ts)}${x.form.name ? ` · ${x.form.name}` : ""}`}</small></span>
            <Icon name="chevr" size={24} />
          </button>
        ) : null;
      })}
    </div>
  );
}
