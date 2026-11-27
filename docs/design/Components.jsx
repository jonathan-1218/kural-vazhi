// Kural Vazhi v2 "Signboard" — React components. Plain React, no libraries. Pair with kural-vazhi.css.
// Class names match the existing app: .app .top .notice .stage .caption .interim .mic(.on/.talk)
// .status .buttons button.big(.yes/.no/.option) .typebox .tools .chips .chip .schemes .scheme(.sel)
// .sheet .paper .hint .demo-link and `no-print`.
import React, { useState, useEffect } from 'react';

const P = {
  mic: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></>,
  volume: <><path d="M4 9v6h4l5 4V5L8 9H4z" /><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /></>,
  micoff: <path d="M3 3l18 18M9 6a3 3 0 0 1 6 0v5M15 14a3 3 0 0 1-6-2M5 11a7 7 0 0 0 11 5.7M12 18v3" />,
  repeat: <path d="M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5" />,
  back: <path d="M10 6l-6 6 6 6M4 12h16" />,
  restart: <path d="M4 4v6h6M5.5 15a8 8 0 1 0 1-7.5L4 10" />,
  pencil: <path d="M4 20l1-4L16 5l3 3L8 19l-4 1zM14 7l3 3" />,
  check: <path d="M4 12.5l5 5L20 6.5" />,
  x: <path d="M5 5l14 14M19 5L5 19" />,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.5v.5" /></>,
  wave: <path d="M4 12h.5M8 8v8M12 4v16M16 8v8M20 12h.5" />,
  printer: <path d="M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7z" />,
  arrow: <path d="M4 12h16M14 6l6 6-6 6" />,
  keyboard: <><rect x="2" y="6" width="20" height="12" rx="2" /><path d="M6 10h.5M10 10h.5M14 10h.5M18 10h.5M7 14h10" /></>,
  wifioff: <path d="M3 3l18 18M5 9.5a11 11 0 0 1 4-2.3M19 9.5a11 11 0 0 0-3.5-2.1M8.5 13a6 6 0 0 1 3-1.5M12 18v.5" />,
  spkoff: <path d="M4 9v6h4l5 4V5L8 9H4zM17 9l5 6M22 9l-5 6" />,
  sliders: <><path d="M4 7h10M18 7h2M4 17h2M10 17h10" /><circle cx="16" cy="7" r="2" /><circle cx="8" cy="17" r="2" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
  moon: <path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" />,
  chevr: <path d="M9 6l6 6-6 6" />,
  shield: <><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z" /><path d="M9 12l2 2 4-4" /></>,
  trash: <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" />,
  lock: <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  warn: <path d="M12 3l10 18H2L12 3zM12 10v5M12 18v.5" />,
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" /></>,
};
export const Icon = ({ name, size = 28, sw = 2.4 }) => (
  <svg className="ic" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
       strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[name]}</svg>
);

// ---- strings: add hi / hinglish the same way ----
export const STR = {
  ta: { tap: 'பேச தொடவும்', listening: 'கேட்கிறேன்...', speaking: 'பேசுகிறேன் · தொட்டால் நிறுத்தும்', yes: 'ஆம்', no: 'இல்லை',
        repeat: 'மீண்டும்', back: 'பின்', start: 'முதலில்', typeHere: 'இங்கே எழுதவும்', send: 'அனுப்பு',
        sample: 'மாதிரி தகவல் — உங்கள் அலுவலகத்தில் உறுதி செய்யவும்', print: 'அச்சிடு / PDF சேமி', startOver: 'முதலில் இருந்து', demo: 'டெமோ முறை (மைக் இல்லை)',
        retry: 'மைக்கை தொட்டு மீண்டும் முயற்சிக்கவும்', mic: 'மைக்' },
  en: { tap: 'Tap to speak', listening: 'Listening...', speaking: 'Speaking · tap to stop', yes: 'Yes', no: 'No',
        repeat: 'Repeat', back: 'Back', start: 'Start over', typeHere: 'Type here', send: 'Send',
        sample: 'Sample data — confirm at your local office', print: 'Print / Save PDF', startOver: 'Start over', demo: 'Demo mode (no mic)',
        retry: 'Tap the mic to try again', mic: 'Mic' },
};

// phase: 'idle' | 'speaking' | 'listening' | 'disabled'
const MIC = { idle: ['', 'mic', 'tap', ''], speaking: ['talk', 'volume', 'speaking', 'talk'],
              listening: ['on', 'wave', 'listening', 'on'], disabled: ['off', 'micoff', 'tap', 'warn'] };

export function Mic({ phase = 'idle', small, onPress, s = STR.en }) {
  const [cls, icon] = MIC[phase];
  return (
    <button className={`mic ${cls} ${small ? 'sm' : ''}`} onClick={onPress} disabled={phase === 'disabled'}
            aria-label={s.mic}><Icon name={phase === 'speaking' ? 'volume' : phase === 'disabled' ? 'micoff' : 'mic'} size={small ? 52 : 84} sw={2.2} /></button>
  );
}
export const Status = ({ phase = 'idle', label, s = STR.en }) => {
  const [, icon, key, cls] = MIC[phase];
  return <p className={`status ${cls}`} role="status"><Icon name={icon === 'mic' ? 'mic' : icon} size={26} /><span>{label ?? s[key]}</span></p>;
};

export const Stage = ({ caption, phase, interim, small, onMic, s, children }) => (
  <section className="stage">
    <p className={`caption ${phase === 'listening' ? 'sm' : ''}`}>{caption}</p>
    <Mic phase={phase} small={small} onPress={onMic} s={s} />
    <Status phase={phase} s={s} />
    {phase === 'listening' && (<><div className="wave" aria-hidden="true">{Array.from({ length: 11 }, (_, i) => <i key={i} />)}</div>
      <p className="interim">{interim ? `“${interim}”` : ''}</p></>)}
    {children}
  </section>
);

// Logo: voice waveform (3 bars) + kolam dot. Bars take the hero colour via .logo .b
export const Logo = () => (
  <svg className="logo" width="44" height="44" viewBox="0 0 44 44" aria-hidden="true">
    <rect x="2" y="2" width="40" height="40" rx="12" fill="currentColor" />
    <g className="b"><rect x="9" y="19" width="5" height="10" rx="2.5" /><rect x="17" y="11" width="5" height="26" rx="2.5" />
      <rect x="25" y="16" width="5" height="16" rx="2.5" /><circle cx="35.5" cy="12" r="3" /></g>
  </svg>
);
export const Top = ({ name, onSettings })    => (   
  <header className="top no-print">
    <div className="brand"><Logo /><span>{name}</span></div>
    <button className="iconbtn" onClick={onSettings} aria-label="Settings"><Icon name="sliders" size={28} /></button>
  </header>
);
// The hero changes colour with the app state: '' idle (marigold) | 'on' listening (chilli) | 'talk' speaking (navy) | 'off' | 'ok' done
export const Hero = ({ state = '', top, children }) => <div className={`hero ${state} no-print`}>{top}{children}</div>;
export const Dock = ({ children }) => <div className="dock">{children}</div>;   // white answer area below the hero

export const Notice = ({ icon, text, action, onAction, calm }) => (
  <div className={`notice ${calm ? 'info' : ''}`} role="status"><span className="ico"><Icon name={icon} size={28} /></span><p>{text}</p><button onClick={onAction}>{action}</button></div>
);

export const YesNo = ({ onYes, onNo, s }) => (
  <div className="buttons">
    <button className="big yes" onClick={onYes}><Icon name="check" size={40} sw={3} /><span>{s.yes}</span></button>
    <button className="big no" onClick={onNo}><Icon name="x" size={40} sw={3} /><span>{s.no}</span></button>
  </div>
);
export const Options = ({ items, onPick }) => (   // items: [{id,label,icon?}]
  <div className="buttons">{items.map(o => (
    <button key={o.id} className="big option" onClick={() => onPick(o.id)}>{o.icon && <Icon name={o.icon} size={30} />}<span>{o.label}</span></button>))}</div>
);

export const Chips = ({ items, onEdit }) => (     // items: [{id,label,value}]
  <div className="chips">{items.map(c => (
    <button key={c.id} className="chip" onClick={() => onEdit(c.id)} aria-label={`${c.label} ${c.value}`}>
      <span>{c.label} · <b>{c.value}</b></span><span className="pen"><Icon name="pencil" size={22} /></span></button>))}</div>
);

export const Schemes = ({ items, selected, onPick }) => (  // items: [{id,name,benefit}]
  <ul className="schemes">{items.map((x, i) => (
    <li key={x.id}><button className={`scheme ${selected === x.id ? 'sel' : ''}`} onClick={() => onPick(x.id)} aria-pressed={selected === x.id}>
      <span className="rank">{i + 1}</span><span className="txt"><span className="name">{x.name}</span><span className="benefit">{x.benefit}</span></span>
      <span className="tick"><Icon name="check" size={22} sw={3} /></span></button></li>))}</ul>
);
export const SampleHint = ({ s }) => <p className="hint"><Icon name="info" size={26} /><span>{s.sample}</span></p>;

export const Digits = ({ value = '', length = 10 }) => (   // spaced, large; no letter-spacing
  <div className="digits" aria-label={value.split('').join(' ')}>
    {Array.from({ length }, (_, i) => (<React.Fragment key={i}>{i === 5 && <span className="gap" />}
      <span className={value[i] ? '' : 'blank'}>{value[i] ?? '0'}</span></React.Fragment>))}</div>
);

export const Sheet = ({ title, rows, scheme, docsTitle, docs, foot, s, onPrint, onStart }) => (
  <section className="sheet">
    <article className="paper">
      <h2>{title}</h2>
      <dl><dt>{scheme.label}</dt><dd>{scheme.name}</dd>{rows.map(r => (<React.Fragment key={r[0]}><dt>{r[0]}</dt><dd>{r[1]}</dd></React.Fragment>))}</dl>
      <h3>{docsTitle}</h3><ul>{docs.map(d => <li key={d}>{d}</li>)}</ul><p className="foot">{foot}</p>
    </article>
    <div className="buttons one no-print">
      <button className="big go" onClick={onPrint ?? (() => window.print())}><Icon name="printer" size={34} /><span>{s.print}</span></button>
      <button className="big ghost" onClick={onStart}><Icon name="restart" size={30} /><span>{s.startOver}</span></button>
    </div>
  </section>
);

export const Tools = ({ onRepeat, onBack, onStart, s }) => (
  <nav className="tools no-print" aria-label="Tools">
    <button onClick={onRepeat}><Icon name="repeat" size={26} /><span>{s.repeat}</span></button>
    <button onClick={onBack}><Icon name="back" size={26} /><span>{s.back}</span></button>
    <button onClick={onStart}><Icon name="restart" size={26} /><span>{s.start}</span></button>
  </nav>
);
export const TypeBox = ({ value, onChange, onSend, s }) => (
  <form className="typebox no-print" onSubmit={e => { e.preventDefault(); onSend(value); }}>
    <input value={value} onChange={e => onChange(e.target.value)} placeholder={s.typeHere} aria-label={s.typeHere} inputMode="text" />
    <button type="submit"><Icon name="arrow" size={26} /><span>{s.send}</span></button>
  </form>
);
export const DemoLink = ({ onClick, s }) => <button className="demo-link no-print" onClick={onClick}>{s.demo}</button>;

// Usage per screen:
//   <App><Hero state={phase==='listening'?'on':phase==='speaking'?'talk':''} top={<Top .../>}><Stage .../></Hero><Dock>…answers…<Tools/></Dock></App>
// Compact screens: wrap Mic(small) + caption + Status in <section className="stage row"><Mic small/><div className="grow">…</div></section>
// Done: <Hero state="ok" top={<Top/>}/> then <Dock><Sheet/></Dock>, so the paper form is the first thing under the header.
export const App = ({ children }) => <main className="app">{children}</main>;

// ================= Settings, profile, documents =================
// Theme: 'auto' follows the phone; 'light' | 'dark' forces it. Stored on this phone only.
export function useTheme() {
  const [mode, setMode] = useState(() => { try { return localStorage.getItem('kv-theme') || 'auto'; } catch { return 'auto'; } });
  useEffect(() => {
    const r = document.documentElement;
    mode === 'auto' ? r.removeAttribute('data-theme') : r.setAttribute('data-theme', mode);
    try { localStorage.setItem('kv-theme', mode); } catch {}
  }, [mode]);
  const isDark = mode === 'dark' || (mode === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  return { mode, isDark, setDark: on => setMode(on ? 'dark' : 'light') };
}
export const PageBar = ({ title, onBack, backLabel }) => (
  <header className="pagebar no-print"><button className="iconbtn" onClick={onBack} aria-label={backLabel}><Icon name="back" size={28} /></button><h1>{title}</h1></header>
);
export const Page = ({ children }) => <main className="page">{children}</main>;   // add className "paged" to <App> for the grey page ground
export const Group = ({ title, children }) => <section className="group"><h2>{title}</h2><div className="list">{children}</div></section>;
export const Row = ({ icon, title, sub, value, onClick, children }) => (
  <button className="row" onClick={onClick}>
    {icon && <span className="rico"><Icon name={icon} size={26} /></span>}
    <span className="rt">{title}{sub && <small>{sub}</small>}</span>
    {value && <span className="rv">{value}</span>}{children ?? <Icon name="chevr" size={24} />}
  </button>
);
// Toggle switch: whole row is the 56px+ tap target; state = knob position + colour + On/Off label (never colour alone)
export const SwitchRow = ({ icon, title, sub, on, onChange, labels = ['Off', 'On'], knob }) => (
  <button className="row swr" role="switch" aria-checked={on} onClick={() => onChange(!on)}>
    <span className="rico"><Icon name={icon} size={26} /></span><span className="rt">{title}</span>
    <span className="swline"><small>{sub}</small>
      <span className="sw"><span className="knob"><Icon name={knob ?? (on ? 'moon' : 'sun')} size={20} sw={2.6} /></span></span>
      <span className="swl">{labels[on ? 1 : 0]}</span></span>
  </button>
);
export const Segmented = ({ options, value, onChange }) => (   // options: [{id,label,glyphSize?}]
  <div className="seg" role="group">{options.map(o => (
    <button key={o.id} className={value === o.id ? 'sel' : ''} onClick={() => onChange(o.id)} aria-pressed={value === o.id}>
      {o.glyphSize && <span style={{ fontSize: o.glyphSize, fontWeight: 800, lineHeight: 1.1 }}>A</span>}{o.glyphSize ? <small>{o.label}</small> : o.label}</button>))}</div>
);
export const ProfileCard = ({ initial, name, sub, onClick }) => (
  <button className="profile" onClick={onClick}><span className="avatar">{initial}</span><span className="pt">{name}<small>{sub}</small></span><Icon name="pencil" size={26} /></button>
);
export const Points = ({ items }) => (   // items: [{icon, text}] plain-language bullets with icons
  <ul className="points">{items.map((p, i) => <li key={i}><span className="pi"><Icon name={p.icon} size={24} sw={2.6} /></span><span>{p.text}</span></li>)}</ul>
);
export const DocSection = ({ title, children }) => <div className="sec"><h3>{title}</h3><p>{children}</p></div>;
export const DeleteDialog = ({ title, body, yes, no, onYes, onNo }) => (   // put inside .app.dialogged
  <div className="scrim"><div className="dialog" role="alertdialog" aria-modal="true">
    <span className="dico"><Icon name="warn" size={36} sw={2.6} /></span><h2>{title}</h2><p>{body}</p>
    <div className="buttons"><button className="big yes" onClick={onNo} autoFocus><Icon name="check" size={28} sw={3} /><span>{no}</span></button>
      <button className="big no" onClick={onYes}><Icon name="trash" size={26} /><span>{yes}</span></button></div></div></div>
);
// Add the extra icon paths (sliders, sun, moon, chevr, shield, help, trash, lock, wifi, db, code, users) to P above.
