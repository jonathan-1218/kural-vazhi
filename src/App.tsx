import { useCallback, useEffect, useRef, useState } from "react";
import { LANGS } from "./lang";
import { useKural } from "./useKural";
import { setSpeechRate } from "./speech";
import { UI_TEXT, type UiText } from "./uitext";
import { addFeedback, exportJson, hasConsent, listFeedback, setConsent } from "./feedback";
import { interviewSteps } from "./slots";
import { whyMatch } from "./matcher";
import { TRIP, tripPlan } from "./plan";
import type { LangCode, Slot } from "./types";
import {
  App as Shell, Chips, DeleteDialog, DemoLink, Dock, DocSection, Digits, Group, Hero, Icon, Notice, Options, Page, PageBar,
  Points, Row, SampleHint, Schemes, Segmented, Sheet, Stage, Tools, Top, TypeBox, YesNo, useTheme,
} from "./components";
import type { ThemeMode } from "./components";
import type { MicPhase } from "./components";

type View = "home" | "settings" | "profile" | "legal" | "privacy" | "terms" | "help" | "feedback";
const SPEEDS = { slow: 0.75, normal: 0.9, fast: 1.05 } as const;
type Speed = keyof typeof SPEEDS;
type Size = "normal" | "large" | "xl";
const DEMO_LABEL = { ta: "டெமோ முறை (மைக் இல்லை)", hi: "डेमो मोड (बिना माइक)", en: "Demo mode (no mic)" } as const;
const PREFS_KEY = "kv-prefs";
const TRUST_KEY = "kv-trust";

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
  const theme = useTheme();
  const [view, setView] = useState<View>("home");
  const [typed, setTyped] = useState("");
  const [prefs, setPrefs] = useState(loadPrefs);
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

  const submit = (text: string) => {
    if (!text.trim()) return;
    if (k.inject(text.trim())) setTyped(""); // keep the text if the app was still speaking and could not take it
  };

  // ---- state -> look (colour AND icon AND label, never colour alone)
  const micPhase: MicPhase = k.speaking ? "speaking" : k.listening ? "listening" : "idle";
  const retry = !k.speaking && !k.listening && k.buttonsOnly;
  const heroState = k.phase === "done" ? "ok" : retry ? "off" : k.listening ? "on" : k.speaking ? "talk" : "";
  const statusLabel = k.speaking ? S.speaking : k.listening ? S.listening : retry ? S.tapToRetry : S.tapToStart;
  const compact = started && ["results", "form", "done"].includes(k.phase);

  const chips: { id: Slot; label: string; value: string }[] = [];
  if (p.name) chips.push({ id: "name", label: S.fName, value: p.name });
  if (p.occupation) chips.push({ id: "occupation", label: S.fOccupation, value: k.occupationLabel(p) });
  if (p.age !== undefined) chips.push({ id: "age", label: S.fAge, value: String(p.age) });
  if (p.landAcres !== undefined) chips.push({ id: "land", label: S.fLand, value: `${p.landAcres} ${S.acres}` });
  if (p.income) chips.push({ id: "income", label: S.fIncome, value: k.incomeLabel(p.income) });
  if (p.state) chips.push({ id: "state", label: S.fState, value: p.state === "TN" ? S.stateTN : S.stateOther });

  const askDelete = () => setConfirmDelete(true);
  const dialog = confirmDelete && (
    <DeleteDialog
      title={T.deleteTitle} body={T.deleteBody} yes={T.deleteYes} no={T.deleteNo}
      onNo={closeDelete}
      onYes={() => { k.clearData(); setConsent(false); setConfirmDelete(false); goHome(); }}
    />
  );

  // ================================================================ other pages
  if (view !== "home") {
    const title = { settings: T.settings, profile: T.profile, legal: T.legal, privacy: T.privacy, terms: T.terms, help: T.help, feedback: T.feedback }[view];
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
              <button className="big danger" onClick={askDelete}><Icon name="trash" size={26} /><span>{T.deleteData}</span></button>
            </>
          )}
          {view === "legal" && (
            <Group title={T.legal}>
              <Row icon="shield" title={T.privacy} onClick={() => go("privacy")} />
              <Row icon="doc" title={T.terms} onClick={() => go("terms")} />
            </Group>
          )}
          {view === "feedback" && <FeedbackPage T={T} lang={k.lang} />}
          {view === "help" && (
            <>
              <p className="hint"><Icon name="mic" size={26} /><span>{T.helpHow}</span></p>
              <section className="group"><h2>{T.helpSayTitle}</h2><Points items={T.helpSay.map((text) => ({ icon: "wave", text }))} /></section>
              <section className="group"><h2>{T.helpCmdTitle}</h2><Points items={T.helpCmd.map((text, i) => ({ icon: ["repeat", "back", "arrow", "x"][i], text }))} /></section>
              <p className="hint"><Icon name="keyboard" size={26} /><span>{T.helpType}</span></p>
            </>
          )}
          {(view === "privacy" || view === "terms") && (
            <div className="doc">
              {(view === "privacy" ? T.privacyDoc : T.termsDoc).map(([h, body]) => <DocSection key={h} title={h}>{body}</DocSection>)}
            </div>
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
  const trialLangs = LANGS.filter((l) => !l.core).slice(0, 3);
  const top = <Top name="குரல் வழி" settingsLabel={T.settingsLabel} onSettings={() => go("settings")} helpLabel={T.helpLabel} onHelp={() => go("help")} />;
  const steps = interviewSteps(p);
  const canShare = typeof navigator.share === "function"; // hidden where the browser cannot share
  const share = () => {
    const sc = k.selected;
    if (!sc) return;
    const text = [sc.name[ui], "", `${S.docsTitle}:`, ...sc.docs.map((d) => `- ${d[ui]}`), "", `${S.applyAt}: ${sc.apply[ui]}`, "", S.sampleNote].join("\n");
    navigator.share({ title: sc.name[ui], text }).catch(() => { /* cancelled */ });
  };

  return (
    <Shell className={confirmDelete ? "dialogged" : ""}>
      <Hero state={heroState} top={top}>
        {k.phase === "done"
          // design: the finished form is the first thing under the header, so the hero is just the header here
          ? <p className="sr-only" aria-live="polite">{k.caption}</p>
          : <Stage
              caption={k.caption || S.greeting} phase={micPhase} interim={k.interim} heard={k.heard ? `${S.heard}: “${k.heard}”` : ""} row={compact}
              onMic={k.micTap} micLabel={statusLabel} statusLabel={statusLabel} retry={retry}
            />}
      </Hero>

      <Dock>
        {k.notice && <Notice icon="info" text={k.notice} action={k.noticeRetry ? S.tryAgain : undefined} onAction={k.noticeRetry ? k.retryVoice : undefined} />}
        {!online && <Notice calm icon="wifioff" text={T.offline} />}
        {started && k.phase === "followup" && <p className="steps" role="status">{S.stepOf(steps.n, steps.total)}</p>}
        {current && !current.core && <Notice calm text={S.beta} />}

        {!started && (
          <>
            {!trusted && <Notice calm icon="lock" text={T.trust} action={T.trustOk} onAction={acceptTrust} />}
            <p className="lang-note">{S.chooseLanguage}</p>
            <section className="langs" aria-label={S.chooseLanguage}>
              {coreLangs.map((l) => (
                <button key={l.code} className={l.code === k.lang ? "sel" : ""} lang={l.speech.slice(0, 2)} onClick={() => k.startIn(l.code as LangCode)}>
                  {l.code === k.lang && <Icon name="check" size={22} sw={3} />}<span>{l.native}</span>
                </button>
              ))}
            </section>
            <p className="lang-note">{T.trialLanguages}</p>
            <section className="langs beta">
              {trialLangs.map((l) => (
                <button key={l.code} lang={l.speech.slice(0, 2)} onClick={() => k.startIn(l.code as LangCode)}><span>{l.native}</span></button>
              ))}
            </section>
            {k.hasSaved && (
              <div className="resume no-print">
                <button className="big go" onClick={k.resume}><Icon name="restart" size={30} /><span>{S.resume}</span></button>
                <button className="big ghost" onClick={askDelete}><Icon name="trash" size={26} /><span>{S.clearData}</span></button>
              </div>
            )}
            <DemoLink label={DEMO_LABEL[ui]} onClick={() => { window.history.replaceState(null, "", "?demo=1"); k.startDemo(); }} />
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

        {k.schemes.length > 1 && k.phase !== "done" && (
          <section className="group trip">
            <h2>{TRIP.title(k.schemes.length)[ui]}</h2>
            <ul className="points">
              {tripPlan(k.schemes, ui).map((d) => <li key={d.doc}>{d.doc}{d.count > 1 && <span className="count"> · {TRIP.forN(d.count)[ui]}</span>}</li>)}
            </ul>
            <p className="hint"><Icon name="info" size={26} /><span>{TRIP.shield[ui]}</span></p>
          </section>
        )}

        {k.phase === "done" && k.selected && (
          <Sheet
            title={S.formTitle}
            scheme={{ label: S.fScheme, name: k.selected.name[ui] }}
            rows={[
              [S.fName, k.form.name ?? ""], [S.fAge, p.age !== undefined ? String(p.age) : ""], [S.fOccupation, k.occupationLabel(p)],
              ...(p.landAcres !== undefined ? ([[S.fLand, `${p.landAcres} ${S.acres}`]] as Array<[string, string]>) : []),
              ...(p.income ? ([[S.fIncome, k.incomeLabel(p.income)]] as Array<[string, string]>) : []), ...(p.state ? ([[S.fState, p.state === "TN" ? S.stateTN : S.stateOther]] as Array<[string, string]>) : []), [S.fDistrict, k.form.district ?? ""], [S.fMobile, k.form.mobile ?? ""],
            ]}
            docsTitle={S.docsTitle} docs={k.selected.docs.map((d) => d[ui])} applyLabel={S.applyAt} apply={k.selected.apply[ui]} foot={S.sampleNote}
            printLabel={S.printPdf} startLabel={S.startOver} onStart={k.startOver}
            shareLabel={T.share} onShare={canShare ? share : undefined}
          />
        )}

        {k.nearMiss.length > 0 && k.schemes.length > 0 && k.phase !== "done" && (
          <section className="group no-print">
            <h2>{S.almost}</h2>
            <ul className="points">
              {k.nearMiss.map((m) => (
                <li key={m.id}><span className="pi"><Icon name="info" size={24} sw={2.6} /></span><span><b>{m.name[ui]}</b><br />{m.reason[ui]}</span></li>
              ))}
            </ul>
          </section>
        )}

        {chips.length > 0 && k.phase !== "done" && (
          <section className="group no-print">
            <h2>{S.yourDetails}</h2>
            <p className="hint"><Icon name="pencil" size={26} /><span>{S.tapToCorrect}</span></p>
            <Chips items={chips} onEdit={(id) => k.editSlot(id as Slot)} />
          </section>
        )}

        {started && k.phase !== "done" && (
          <>
            <TypeBox
              value={typed} onChange={setTyped} onSend={submit} placeholder={S.typePlaceholder} ariaLabel={S.typeInstead}
              send={S.send} waiting={k.waiting}
            />
            <Tools onRepeat={() => k.tap("repeat")} onBack={() => k.tap("back")} onStart={k.startOver} repeat={S.repeat} back={S.back} start={S.startOver} />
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
