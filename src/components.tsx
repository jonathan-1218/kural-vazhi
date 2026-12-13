// Kural Vazhi "Signboard" components. Plain React, no libraries. Styles: styles.css (from docs/design).
// Ported from docs/design/Components.jsx. Deliberate additions are marked "added".
import React, { useEffect, useRef, useState } from "react";

const P: Record<string, React.ReactNode> = {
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
  contrast: <><circle cx="12" cy="12" r="9" /><path d="M12 3v18a9 9 0 0 0 0-18z" fill="currentColor" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
  moon: <path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" />,
  chevr: <path d="M9 6l6 6-6 6" />,
  shield: <><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z" /><path d="M9 12l2 2 4-4" /></>,
  trash: <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" />,
  lock: <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  warn: <path d="M12 3l10 18H2L12 3zM12 10v5M12 18v.5" />,
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" /></>,
  // added: document and person icons for the Settings rows
  doc: <path d="M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5" />,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4-6 8-6s7 2 8 6" /></>,
  text: <path d="M4 19l5-14 5 14M6 14h6M16 19l3-8 3 8M17 17h4" />,
  share: <path d="M12 3v12M7 8l5-5 5 5M5 14v6h14v-6" />,
  help: <><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 17v.5" /></>,
  speed: <path d="M4 18a8 8 0 1 1 16 0M12 18l4-6" />,
};

export const Icon = ({ name, size = 28, sw = 2.4 }: { name: string; size?: number; sw?: number }) => (
  <svg className="ic" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
       strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[name]}</svg>
);

export type MicPhase = "idle" | "speaking" | "listening" | "disabled";
const MIC_CLASS: Record<MicPhase, [string, string]> = {
  idle: ["", ""], speaking: ["talk", "talk"], listening: ["on", "on"], disabled: ["off", "warn"],
};
const MIC_ICON: Record<MicPhase, string> = { idle: "mic", speaking: "volume", listening: "wave", disabled: "micoff" };

export function Mic({ phase = "idle", small, onPress, label }: { phase?: MicPhase; small?: boolean; onPress?: () => void; label: string }) {
  return (
    <button className={`mic ${MIC_CLASS[phase][0]} ${small ? "sm" : ""}`} onClick={onPress} disabled={phase === "disabled"} aria-label={label}>
      <Icon key={phase} name={phase === "listening" ? "mic" : MIC_ICON[phase]} size={small ? 52 : 84} sw={2.2} />
    </button>
  );
}

/** Never colour alone: every state has an icon and a label. data-state is used by the tests. */
export const Status = ({ phase = "idle", label, retry }: { phase?: MicPhase; label: string; retry?: boolean }) => (
  <p className={`status ${MIC_CLASS[phase][1]}`} role="status" data-state={retry ? "retry" : phase}>
    <Icon name={retry ? "mic" : MIC_ICON[phase]} size={26} /><span>{label}</span>
  </p>
);

export const Stage = ({ caption, phase, interim, heard, row, onMic, micLabel, statusLabel, retry }: {
  caption: string; phase: MicPhase; interim?: string; heard?: string; row?: boolean; onMic: () => void; micLabel: string; statusLabel: string; retry?: boolean;
}) => {
  const live = phase === "listening";
  const extras = live && (
    <>
      <div className="wave" aria-hidden="true">{Array.from({ length: 11 }, (_, i) => <i key={i} />)}</div>
      <p className="interim">{interim ? `“${interim}”` : ""}</p>
    </>
  );
  const heardLine = !live && heard ? <p className="heard" role="status">{heard}</p> : null;
  if (row) {
    return (
      <section className="stage row">
        <Mic phase={phase} small onPress={onMic} label={micLabel} />
        <div className="grow">
          <p className="caption" key={caption} aria-live="polite">{caption}</p>
          <Status phase={phase} label={statusLabel} retry={retry} />
          {heardLine}
          {extras}
        </div>
      </section>
    );
  }
  return (
    <section className="stage">
      <p className={`caption ${live ? "sm" : ""}`} key={caption} aria-live="polite">{caption}</p>
      <Mic phase={phase} onPress={onMic} label={micLabel} />
      <Status phase={phase} label={statusLabel} retry={retry} />
      {heardLine}
      {extras}
    </section>
  );
};

// Logo: the app icon (a page with ticks, a voice waveform and a path), the same file as the PWA icon.
// The K/V mark traced from the logo artwork: vector, so it stays sharp at any size. Each copy gets its own ids (useId).
export const Logo = ({ size = 44 }: { size?: number }) => {
  const id = React.useId().replace(/:/g, "");
  return <span className="logo" style={{ width: size, height: size }} aria-hidden="true"><svg className="mark" viewBox="94 136 323 241" aria-hidden="true" focusable="false"><defs><clipPath id={`${id}a`}><polygon points="-14.5,545.9 496.7,-18.1 900.0,-400.0 -500.0,-400.0 -500.0,900.0"/></clipPath><clipPath id={`${id}v`}><polygon points="496.7,-18.1 1200.0,-18.1 1200.0,1200.0 -14.5,1200.0 -14.5,545.9"/></clipPath><linearGradient id={`${id}f`} gradientUnits="userSpaceOnUse" x1="241.1" y1="263.9" x2="254.4" y2="276.0"><stop offset="0" stopColor="#000" stopOpacity=".42"/><stop offset="1" stopColor="#000" stopOpacity="0"/></linearGradient></defs><g clipPath={`url(#${id}v)`}><path className="m-v" d="M410.5 238.6 409.9 238.2 361.1 238.4 356.0 239.1 352.4 240.1 348.2 241.8 343.9 244.0 340.6 246.2 337.5 248.8 334.0 252.2 331.1 255.5 328.1 259.9 320.5 270.2 296.1 302.8 285.8 317.0 284.9 318.0 284.2 318.2 283.9 318.1 283.1 317.5 277.5 310.2 265.0 295.2 262.9 292.4 257.4 285.9 254.9 282.6 250.6 277.8 247.8 273.9 244.8 270.5 242.8 267.8 241.1 265.9 240.8 265.1 240.8 264.6 241.1 263.9 263.0 239.5 267.2 234.5 296.0 202.8 302.0 195.9 303.9 194.0 315.2 181.1 324.8 170.9 324.9 170.0 324.4 169.6 267.1 169.6 262.5 170.2 259.1 171.4 256.4 172.8 254.2 174.1 252.2 175.6 250.5 177.4 249.0 179.4 221.5 209.8 200.5 233.1 195.9 238.5 192.5 242.0 186.4 249.0 183.6 251.9 146.6 293.4 125.6 316.5 121.0 321.9 119.1 323.8 113.8 330.0 109.2 334.8 107.0 338.0 104.2 342.5 103.0 345.0 101.2 349.2 99.4 355.0 98.4 359.6 97.6 365.8 97.4 368.9 97.5 369.8 97.9 370.2 98.6 370.5 134.8 370.5 138.4 370.0 141.5 369.2 144.4 368.2 148.2 366.4 151.2 364.5 153.9 362.5 156.9 359.6 161.8 353.9 163.5 352.1 165.6 349.5 169.8 345.0 172.6 341.5 177.0 336.8 178.9 334.4 181.4 331.8 201.0 309.2 204.1 305.9 204.9 305.6 205.2 305.8 206.1 306.6 215.4 318.8 218.0 321.8 223.5 328.9 226.9 332.8 228.4 334.9 231.8 338.9 234.4 342.4 244.9 355.4 245.5 356.4 248.8 360.2 250.5 362.8 254.6 366.4 257.1 368.1 260.2 369.9 265.0 371.6 269.1 372.6 287.8 372.8 287.9 372.9 294.2 372.9 295.5 372.6 296.6 371.5 311.2 353.9 315.5 349.1 318.1 345.8 320.6 343.0 335.9 324.6 338.0 322.4 346.6 312.1 367.6 288.0 370.0 285.0 372.4 282.5 377.0 277.0 379.6 274.2 383.4 269.8 386.2 266.8 388.4 264.1 396.9 254.8 398.9 252.2 404.1 246.5 408.1 241.8 410.0 239.9 410.5 239.0Z"/><path className="m-fold" fill={`url(#${id}f)`} d="M410.5 238.6 409.9 238.2 361.1 238.4 356.0 239.1 352.4 240.1 348.2 241.8 343.9 244.0 340.6 246.2 337.5 248.8 334.0 252.2 331.1 255.5 328.1 259.9 320.5 270.2 296.1 302.8 285.8 317.0 284.9 318.0 284.2 318.2 283.9 318.1 283.1 317.5 277.5 310.2 265.0 295.2 262.9 292.4 257.4 285.9 254.9 282.6 250.6 277.8 247.8 273.9 244.8 270.5 242.8 267.8 241.1 265.9 240.8 265.1 240.8 264.6 241.1 263.9 263.0 239.5 267.2 234.5 296.0 202.8 302.0 195.9 303.9 194.0 315.2 181.1 324.8 170.9 324.9 170.0 324.4 169.6 267.1 169.6 262.5 170.2 259.1 171.4 256.4 172.8 254.2 174.1 252.2 175.6 250.5 177.4 249.0 179.4 221.5 209.8 200.5 233.1 195.9 238.5 192.5 242.0 186.4 249.0 183.6 251.9 146.6 293.4 125.6 316.5 121.0 321.9 119.1 323.8 113.8 330.0 109.2 334.8 107.0 338.0 104.2 342.5 103.0 345.0 101.2 349.2 99.4 355.0 98.4 359.6 97.6 365.8 97.4 368.9 97.5 369.8 97.9 370.2 98.6 370.5 134.8 370.5 138.4 370.0 141.5 369.2 144.4 368.2 148.2 366.4 151.2 364.5 153.9 362.5 156.9 359.6 161.8 353.9 163.5 352.1 165.6 349.5 169.8 345.0 172.6 341.5 177.0 336.8 178.9 334.4 181.4 331.8 201.0 309.2 204.1 305.9 204.9 305.6 205.2 305.8 206.1 306.6 215.4 318.8 218.0 321.8 223.5 328.9 226.9 332.8 228.4 334.9 231.8 338.9 234.4 342.4 244.9 355.4 245.5 356.4 248.8 360.2 250.5 362.8 254.6 366.4 257.1 368.1 260.2 369.9 265.0 371.6 269.1 372.6 287.8 372.8 287.9 372.9 294.2 372.9 295.5 372.6 296.6 371.5 311.2 353.9 315.5 349.1 318.1 345.8 320.6 343.0 335.9 324.6 338.0 322.4 346.6 312.1 367.6 288.0 370.0 285.0 372.4 282.5 377.0 277.0 379.6 274.2 383.4 269.8 386.2 266.8 388.4 264.1 396.9 254.8 398.9 252.2 404.1 246.5 408.1 241.8 410.0 239.9 410.5 239.0Z"/></g><path className="m-stem" d="M186.4 139.4 185.0 139.2 184.9 139.4 144.2 139.5 138.1 140.5 136.6 141.0 135.1 141.2 131.8 142.4 128.0 144.0 123.6 146.4 119.9 148.9 116.6 151.5 112.6 155.4 110.4 158.0 106.9 163.1 104.4 167.8 102.4 172.4 101.6 174.8 100.1 181.2 100.0 183.6 99.6 186.0 99.6 323.9 99.9 324.1 100.5 324.1 101.9 322.8 104.4 319.8 107.4 316.6 116.2 306.5 117.8 305.0 120.1 302.1 131.2 290.0 140.8 279.2 143.1 276.9 148.0 271.2 165.9 251.6 170.1 246.6 176.2 240.0 178.5 237.2 185.1 230.1 186.1 228.5 186.5 227.5 187.0 225.0 187.0 140.1Z"/><g clipPath={`url(#${id}a)`}><path className="m-arm" d="M410.5 238.6 409.9 238.2 361.1 238.4 356.0 239.1 352.4 240.1 348.2 241.8 343.9 244.0 340.6 246.2 337.5 248.8 334.0 252.2 331.1 255.5 328.1 259.9 320.5 270.2 296.1 302.8 285.8 317.0 284.9 318.0 284.2 318.2 283.9 318.1 283.1 317.5 277.5 310.2 265.0 295.2 262.9 292.4 257.4 285.9 254.9 282.6 250.6 277.8 247.8 273.9 244.8 270.5 242.8 267.8 241.1 265.9 240.8 265.1 240.8 264.6 241.1 263.9 263.0 239.5 267.2 234.5 296.0 202.8 302.0 195.9 303.9 194.0 315.2 181.1 324.8 170.9 324.9 170.0 324.4 169.6 267.1 169.6 262.5 170.2 259.1 171.4 256.4 172.8 254.2 174.1 252.2 175.6 250.5 177.4 249.0 179.4 221.5 209.8 200.5 233.1 195.9 238.5 192.5 242.0 186.4 249.0 183.6 251.9 146.6 293.4 125.6 316.5 121.0 321.9 119.1 323.8 113.8 330.0 109.2 334.8 107.0 338.0 104.2 342.5 103.0 345.0 101.2 349.2 99.4 355.0 98.4 359.6 97.6 365.8 97.4 368.9 97.5 369.8 97.9 370.2 98.6 370.5 134.8 370.5 138.4 370.0 141.5 369.2 144.4 368.2 148.2 366.4 151.2 364.5 153.9 362.5 156.9 359.6 161.8 353.9 163.5 352.1 165.6 349.5 169.8 345.0 172.6 341.5 177.0 336.8 178.9 334.4 181.4 331.8 201.0 309.2 204.1 305.9 204.9 305.6 205.2 305.8 206.1 306.6 215.4 318.8 218.0 321.8 223.5 328.9 226.9 332.8 228.4 334.9 231.8 338.9 234.4 342.4 244.9 355.4 245.5 356.4 248.8 360.2 250.5 362.8 254.6 366.4 257.1 368.1 260.2 369.9 265.0 371.6 269.1 372.6 287.8 372.8 287.9 372.9 294.2 372.9 295.5 372.6 296.6 371.5 311.2 353.9 315.5 349.1 318.1 345.8 320.6 343.0 335.9 324.6 338.0 322.4 346.6 312.1 367.6 288.0 370.0 285.0 372.4 282.5 377.0 277.0 379.6 274.2 383.4 269.8 386.2 266.8 388.4 264.1 396.9 254.8 398.9 252.2 404.1 246.5 408.1 241.8 410.0 239.9 410.5 239.0Z"/></g><path className="m-acc" d="M412.8 272.4 412.1 272.2 399.0 272.4 398.2 272.8 397.2 273.8 387.4 285.6 384.6 288.6 370.8 305.1 367.9 308.2 365.0 311.9 362.1 315.0 354.5 324.2 350.4 328.9 346.8 333.4 344.9 335.4 341.9 339.1 339.9 341.2 336.9 345.0 334.2 347.9 330.6 352.4 322.0 362.4 314.1 372.0 314.2 372.6 314.9 372.9 320.8 372.9 320.9 372.8 327.9 372.9 329.0 372.6 329.5 372.2 336.2 363.9 340.9 358.6 350.9 346.5 355.5 341.2 357.9 338.1 360.6 335.1 363.2 331.8 371.5 322.2 379.6 312.4 397.9 291.1 408.9 278.0 412.8 273.8 413.1 272.9Z"/></svg></span>;
};

export const Top = ({ name, onSettings, settingsLabel, onHelp, helpLabel, langLabel, onLang }: {
  name: string; onSettings: () => void; settingsLabel: string; onHelp: () => void; helpLabel: string; langLabel?: string; onLang?: () => void;
}) => (
  <header className="top no-print">
    <div className="brand"><Logo /><h1>{name}</h1></div>
    <div className="top-actions">
      {langLabel && <button className="langbtn" onClick={onLang ?? onSettings} aria-label={langLabel}><Icon name="globe" size={24} /><span>{langLabel}</span></button>}
      <button className="iconbtn" onClick={onHelp} aria-label={helpLabel}><Icon name="help" size={28} /></button>
      <button className="iconbtn" onClick={onSettings} aria-label={settingsLabel}><Icon name="sliders" size={28} /></button>
    </div>
  </header>
);

// The hero changes colour with the app state: '' idle | 'on' listening | 'talk' speaking | 'off' not heard | 'ok' done
export const Hero = ({ state = "", top, children }: { state?: string; top?: React.ReactNode; children?: React.ReactNode }) => (
  <div className={`hero ${state} no-print`}>{top}{children}</div>
);
export const Dock = ({ children }: { children?: React.ReactNode }) => <div className="dock">{children}</div>;

// added: optional action button and a role, so a notice without a useful action stays a plain message
export const Notice = ({ icon = "info", text, action, onAction, calm, role = "status" }: {
  icon?: string; text: string; action?: string; onAction?: () => void; calm?: boolean; role?: "status" | "alert";
}) => (
  <div className={`notice no-print ${calm ? "info" : ""}`} role={role}>
    <span className="ico"><Icon name={icon} size={28} /></span><p>{text}</p>
    {action && onAction && <button onClick={onAction}>{action}</button>}
  </div>
);

export const YesNo = ({ yes, no, onYes, onNo }: { yes: string; no: string; onYes: () => void; onNo: () => void }) => (
  <div className="buttons">
    <button className="big yes" onClick={onYes}><Icon name="check" size={40} sw={3} /><span>{yes}</span></button>
    <button className="big no" onClick={onNo}><Icon name="x" size={40} sw={3} /><span>{no}</span></button>
  </div>
);
export const Options = ({ items, onPick }: { items: Array<{ id: string; label: string; icon?: string }>; onPick: (id: string) => void }) => (
  <div className="buttons">{items.map((o) => (
    <button key={o.id} className="big option" onClick={() => onPick(o.id)}>{o.icon && <Icon name={o.icon} size={30} />}<span>{o.label}</span></button>))}</div>
);

export const Chips = ({ items, onEdit }: { items: Array<{ id: string; label: string; value: string }>; onEdit: (id: string) => void }) => (
  <div className="chips">{items.map((c) => (
    <button key={c.id} className="chip" onClick={() => onEdit(c.id)} aria-label={`${c.label} ${c.value}`}>
      <span>{c.label} · <b>{c.value}</b></span><span className="pen"><Icon name="pencil" size={22} /></span></button>))}</div>
);

export const Schemes = ({ items, selected, onPick }: { items: Array<{ id: string; name: string; benefit: string; why?: string }>; selected?: string; onPick: (id: string) => void }) => (
  <ul className="schemes">{items.map((x, i) => (
    <li key={x.id}><button className={`scheme ${selected === x.id ? "sel" : ""}`} onClick={() => onPick(x.id)} aria-pressed={selected === x.id}>
      <span className="rank">{i + 1}</span><span className="txt"><span className="name">{x.name}</span><span className="benefit">{x.benefit}</span>{x.why && <span className="why">{x.why}</span>}</span>
      <span className="tick"><Icon name="check" size={22} sw={3} /></span></button></li>))}</ul>
);
export const SampleHint = ({ text }: { text: string }) => <p className="hint"><Icon name="info" size={26} /><span>{text}</span></p>;

export const Digits = ({ value = "", length = 10 }: { value?: string; length?: number }) => (
  <div className="digits" aria-label={value.split("").join(" ")}>
    {Array.from({ length }, (_, i) => (<React.Fragment key={i}>{i === 5 && <span className="gap" />}
      <span className={value[i] ? "" : "blank"}>{value[i] ?? "0"}</span></React.Fragment>))}</div>
);

export const Sheet = ({ title, rows, scheme, docsTitle, docs, applyLabel, apply, extras, removable, onRemove, alsoLabel, shareNote, foot, printLabel, startLabel, onPrint, onStart, shareLabel, onShare, linksTitle, links, waLabel, onWhatsApp }: {
  title: string; rows: Array<[string, string]>; scheme: { label: string; name: string }; docsTitle: string; docs: string[]; applyLabel: string; apply: string; extras?: Array<{ title: string; lines: string[] }>; removable?: Array<{ id: string; label: string }>; onRemove?: (id: string) => void; alsoLabel?: string; shareNote?: string; foot: string;
  printLabel: string; startLabel: string; onPrint?: () => void; onStart: () => void; shareLabel?: string; onShare?: () => void;
  linksTitle?: string; links?: Array<{ name: string; url: string }>; waLabel?: string; onWhatsApp?: () => void;
}) => (
  <section className="sheet">
    <article className="paper">
      <h2 tabIndex={-1}>{title}</h2>
      <dl><dt>{scheme.label}</dt><dd>{scheme.name}</dd>{rows.map((r) => (<React.Fragment key={r[0]}><dt>{r[0]}</dt><dd>{r[1]}</dd></React.Fragment>))}</dl>
      <h3>{docsTitle}</h3><ul>{docs.map((d) => <li key={d}>{d}</li>)}</ul>
      <h3>{applyLabel}</h3><p className="apply" style={{ whiteSpace: "pre-line" }}>{apply}</p>
      {links && links.length > 0 && <><h3>{linksTitle}</h3><ul className="links">{links.map((l) => <li key={l.url}><a href={l.url} target="_blank" rel="noopener noreferrer">{links.length > 1 ? `${l.name}: ` : ""}{l.url}</a></li>)}</ul></>}
      {extras?.map((x) => <React.Fragment key={x.title}><h3>{x.title}</h3><ul>{x.lines.map((l) => <li key={l}>{l}</li>)}</ul></React.Fragment>)}
      <p className="foot">{foot}</p>
    </article>
    <div className="buttons one no-print">
      <button className="big go" onClick={onPrint ?? (() => window.print())}><Icon name="printer" size={34} /><span>{printLabel}</span></button>
      {onWhatsApp && <button className="big ghost" onClick={onWhatsApp}><Icon name="share" size={30} /><span>{waLabel}</span></button>}
      {onShare && <><p className="hint"><Icon name="info" size={26} /><span>{shareNote}</span></p><button className="big ghost" onClick={onShare}><Icon name="share" size={30} /><span>{shareLabel}</span></button></>}
      {removable && removable.length > 0 && <div className="also" role="group" aria-label={alsoLabel}>{removable.map((x) => <button key={x.id} className="big ghost" onClick={() => onRemove?.(x.id)}><Icon name="x" size={22} /><span>{x.label}</span></button>)}</div>}
      <button className="big ghost" onClick={onStart}><Icon name="restart" size={30} /><span>{startLabel}</span></button>
    </div>
  </section>
);

/** Two big controls only. Starting over is on the finished form, or say "stop". */
export const Tools = ({ onRepeat, onBack, onRestart, repeat, back, restart }: {
  onRepeat: () => void; onBack: () => void; onRestart: () => void; repeat: string; back: string; restart: string;
}) => (
  <nav className="tools no-print" aria-label="Tools">
    <button onClick={onRepeat}><Icon name="repeat" size={26} /><span>{repeat}</span></button>
    <button onClick={onBack}><Icon name="back" size={26} /><span>{back}</span></button>
    <button onClick={onRestart}><Icon name="restart" size={26} /><span>{restart}</span></button>
  </nav>
);
export const TypeBox = ({ value, onChange, onSend, placeholder, ariaLabel, send, waiting }: {
  value: string; onChange: (v: string) => void; onSend: (v: string) => void; placeholder: string; ariaLabel: string; send: string; waiting: boolean;
}) => (
  <form className="typebox no-print" onSubmit={(e) => { e.preventDefault(); onSend(value); }} data-waiting={waiting}>
    <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={ariaLabel} inputMode="text" />
    <button type="submit"><Icon name="arrow" size={26} /><span>{send}</span></button>
  </form>
);
export const DemoLink = ({ onClick, label }: { onClick: () => void; label: string }) => (
  <button className="demo-link no-print" onClick={onClick}>{label}</button>
);

export const App = ({ children, className = "" }: { children?: React.ReactNode; className?: string }) => <main className={`app ${className}`}>{children}</main>;

// ================= Settings, profile, documents =================
export type ThemeMode = "auto" | "light" | "dark" | "contrast";
/** Theme: 'auto' follows the phone; 'light' | 'dark' forces it. Stored on this phone only. */
export function useTheme() {
  const [mode, setMode] = useState<ThemeMode>(() => {
    try { return (localStorage.getItem("kv-theme") as ThemeMode) || "auto"; } catch { return "auto"; }
  });
  useEffect(() => {
    const r = document.documentElement;
    if (mode === "auto") r.removeAttribute("data-theme"); else r.setAttribute("data-theme", mode);
    try { localStorage.setItem("kv-theme", mode); } catch { /* storage may be unavailable */ }
  }, [mode]);
  return { mode, setMode };
}

export const PageBar = ({ title, onBack, backLabel }: { title: string; onBack: () => void; backLabel: string }) => (
  <header className="pagebar no-print"><button className="iconbtn" onClick={onBack} aria-label={backLabel}><Icon name="back" size={28} /></button><h1>{title}</h1></header>
);
export const Page = ({ children }: { children?: React.ReactNode }) => <div className="page">{children}</div>;
export const Group = ({ title, children }: { title: string; children?: React.ReactNode }) => (
  <section className="group"><h2>{title}</h2><div className="list">{children}</div></section>
);
export const Row = ({ icon, title, sub, value, onClick, children, lang, tile }: {
  icon?: string; title: string; sub?: string; value?: string; onClick?: () => void; children?: React.ReactNode; lang?: string; tile?: boolean;
}) => (
  <button className={tile ? "row tile" : "row"} onClick={onClick} lang={lang}>
    {icon && <span className="rico"><Icon name={icon} size={26} /></span>}
    <span className="rt">{title}{sub && <small>{sub}</small>}</span>
    {value && <span className="rv">{value}</span>}{children ?? <Icon name="chevr" size={24} />}
  </button>
);
export const Segmented = ({ options, value, onChange }: { options: Array<{ id: string; label: string; icon?: string }>; value: string; onChange: (id: string) => void }) => (
  <div className="seg" role="group">{options.map((o) => (
    <button key={o.id} className={value === o.id ? "sel" : ""} onClick={() => onChange(o.id)} aria-pressed={value === o.id}>
      {o.icon && <Icon name={o.icon} size={24} />}<span>{o.label}</span></button>))}</div>
);
export const Points = ({ items }: { items: Array<{ icon: string; text: string }> }) => (
  <ul className="points">{items.map((p, i) => <li key={i}><span className="pi"><Icon name={p.icon} size={24} sw={2.6} /></span><span>{p.text}</span></li>)}</ul>
);
export const DocSection = ({ title, children }: { title: string; children?: React.ReactNode }) => <div className="sec"><h2>{title}</h2><p>{children}</p></div>;

/** Delete-my-data dialog. Traps Tab inside the dialog, closes on Escape, and returns focus to the opener. */
export function DeleteDialog({ title, body, yes, no, onYes, onNo }: {
  title: string; body: string; yes: string; no: string; onYes: () => void; onNo: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const opener = useRef(document.activeElement as HTMLElement | null); // captured at render, before autoFocus moves focus
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); onNo(); return; }
      if (e.key !== "Tab") return;
      const items = Array.from(ref.current?.querySelectorAll<HTMLElement>("button") ?? []);
      if (items.length === 0) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("keydown", key); opener.current?.focus?.(); };
  }, [onNo]);
  return (
    <div className="scrim"><div className="dialog" role="alertdialog" aria-modal="true" aria-labelledby="kv-del-title" ref={ref}>
      <span className="dico"><Icon name="warn" size={36} sw={2.6} /></span><h2 id="kv-del-title">{title}</h2><p>{body}</p>
      <div className="buttons"><button className="big yes" onClick={onNo} autoFocus><Icon name="check" size={28} sw={3} /><span>{no}</span></button>
        <button className="big no" onClick={onYes}><Icon name="trash" size={26} /><span>{yes}</span></button></div></div></div>
  );
}
