import { useEffect, useState } from "react";
import { LANGS } from "./lang";
import { useKural } from "./useKural";
import type { Slot } from "./types";

export default function App() {
  const k = useKural();
  const { S, ui } = k;
  const [typed, setTyped] = useState("");
  const started = k.phase !== "welcome";
  const p = k.profile;
  const chips: { slot: Slot; label: string; value: string }[] = [];
  if (p.occupation || p.widow || p.elderly || p.studentChild)
    chips.push({ slot: "occupation", label: S.fOccupation, value: k.occupationLabel(p) });
  if (p.age !== undefined) chips.push({ slot: "age", label: S.fAge, value: String(p.age) });
  if (p.landAcres !== undefined) chips.push({ slot: "land", label: S.fLand, value: `${p.landAcres} ${S.acres}` });
  if (p.income) chips.push({ slot: "income", label: S.fIncome, value: k.incomeLabel(p.income) });

  const status = k.speaking ? S.speaking : k.listening ? S.listening : k.buttonsOnly ? S.tapToRetry : started ? "" : S.tapToStart;
  const current = LANGS.find((l) => l.code === k.lang);

  // Demo mode: type the demo sentence into the box, then send it once the app is waiting for an answer.
  useEffect(() => {
    if (!k.demoText) return;
    let i = 0;
    const t = window.setInterval(() => {
      i++;
      setTyped(k.demoText.slice(0, i));
      if (i >= k.demoText.length) window.clearInterval(t);
    }, 45);
    return () => window.clearInterval(t);
  }, [k.demoText]);
  useEffect(() => {
    if (k.demoText && typed === k.demoText && k.waiting) {
      k.inject(typed);
      setTyped("");
      k.consumeDemo();
    }
  }, [typed, k.waiting, k.demoText]); // eslint-disable-line react-hooks/exhaustive-deps

  // On a phone the finished form sits below the fold: bring it into view.
  useEffect(() => {
    if (k.phase === "done") document.querySelector(".sheet")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [k.phase]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!typed.trim()) return;
    if (k.inject(typed.trim())) setTyped(""); // keep the text if the app was still speaking and could not take it
  };

  return (
    <div className="app">
      <header className="top no-print">
        <h1>குரல் வழி <span>Kural Vazhi</span></h1>
        <select aria-label={S.chooseLanguage} value={k.lang} onChange={(e) => k.changeLanguage(e.target.value as never)}>
          {LANGS.map((l) => (
            <option key={l.code} value={l.code}>{l.native}{l.core ? "" : ` (${S.beta})`}</option>
          ))}
        </select>
      </header>

      {k.notice && <div className="notice no-print" role="alert">{k.notice}</div>}
      {current && !current.core && <div className="notice soft no-print">{S.beta}</div>}

      <main className="no-print">
        <section className="stage">
          <p className="caption" aria-live="polite">{k.caption || S.greeting}</p>
          {k.interim && <p className="interim">“{k.interim}”</p>}
          <button
            className={`mic ${k.listening ? "on" : ""} ${k.speaking ? "talk" : ""}`}
            onClick={k.micTap}
            aria-label={status || S.tapToStart}
          >
            <svg viewBox="0 0 24 24" width="48" height="48" aria-hidden="true">
              <path fill="currentColor" d="M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.9V22h2v-3.1A7 7 0 0 0 19 12z" />
            </svg>
          </button>
          <p className="status">{status}</p>
        </section>

        {k.buttons.length > 0 && (
          <section className="buttons">
            {k.buttons.map((b) => (
              <button key={b.label} className={`big ${b.kind ?? "option"}`} onClick={() => k.inject(b.send)}>{b.label}</button>
            ))}
          </section>
        )}

        {!started && (
          <section className="langs" aria-label={S.chooseLanguage}>
            {LANGS.filter((l) => l.core && l.code !== "hinglish").map((l) => (
              <button key={l.code} className="big option" onClick={() => k.startIn(l.code)}>{l.native}</button>
            ))}
          </section>
        )}

        {!started && (
          <p className="demo-link">
            <a
              href="?demo=1"
              onClick={(e) => {
                e.preventDefault(); // stay in this tap so audio is allowed
                window.history.replaceState(null, "", "?demo=1");
                k.startDemo();
              }}
            >
              Demo mode (no mic)
            </a>
          </p>
        )}

        {started && (
          <form className="typebox" onSubmit={submit} data-waiting={k.waiting}>
            <input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={S.typePlaceholder}
              aria-label={S.typeInstead}
              inputMode="text"
            />
            <button type="submit">{S.send}</button>
          </form>
        )}

        {chips.length > 0 && (
          <section className="chips">
            <h2>{S.yourDetails}</h2>
            <p className="hint">{S.tapToCorrect}</p>
            <div>
              {chips.map((c) => (
                <button key={c.slot} className="chip" onClick={() => k.editSlot(c.slot)}>
                  <b>{c.label}</b> {c.value}
                </button>
              ))}
            </div>
          </section>
        )}

        {k.schemes.length > 0 && (
          <section className="schemes">
            <h2>{S.schemesTitle}</h2>
            {k.schemes.map((s, i) => (
              <article key={s.id} className={k.selected?.id === s.id ? "scheme sel" : "scheme"}>
                <h3>{i + 1}. {s.name[ui]}</h3>
                <p>{s.benefit[ui]}</p>
              </article>
            ))}
            <p className="hint">{S.sampleNote}</p>
          </section>
        )}

        {started && (
          <section className="tools">
            <button onClick={() => k.inject("repeat")}>{S.repeat}</button>
            <button onClick={() => k.inject("back")}>{S.back}</button>
            <button onClick={k.startOver}>{S.startOver}</button>
          </section>
        )}

        {!started && k.hasSaved && (
          <section className="tools">
            <button onClick={k.resume}>{S.resume}</button>
            <button onClick={k.clearData}>{S.clearData}</button>
          </section>
        )}
      </main>

      {k.phase === "done" && k.selected && (
        <section className="sheet">
          <h2 className="no-print">{S.formTitle}</h2>
          <div className="paper">
            <h1>{k.selected.name[ui]}</h1>
            <table>
              <tbody>
                <tr><th>{S.fName}</th><td>{k.form.name}</td></tr>
                <tr><th>{S.fAge}</th><td>{p.age ?? ""}</td></tr>
                <tr><th>{S.fOccupation}</th><td>{k.occupationLabel(p)}</td></tr>
                {p.landAcres !== undefined && <tr><th>{S.fLand}</th><td>{p.landAcres} {S.acres}</td></tr>}
                <tr><th>{S.fIncome}</th><td>{k.incomeLabel(p.income)}</td></tr>
                <tr><th>{S.fDistrict}</th><td>{k.form.district}</td></tr>
                <tr><th>{S.fMobile}</th><td>{k.form.mobile}</td></tr>
                <tr><th>{S.fScheme}</th><td>{k.selected.name[ui]}</td></tr>
              </tbody>
            </table>
            <h3>{S.docsTitle}</h3>
            <ul>{k.selected.docs.map((d) => <li key={d.en}>{d[ui]}</li>)}</ul>
            <p className="hint">{S.sampleNote}</p>
          </div>
          <button className="big yes no-print" onClick={() => window.print()}>{S.printPdf}</button>
        </section>
      )}
    </div>
  );
}
