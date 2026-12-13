/**
 * Voice layer.
 *
 * Competition rule note: this app uses ONLY the browser's built-in Web Speech API.
 *   - Speech recognition: window.SpeechRecognition / webkitSpeechRecognition
 *   - Speech synthesis:   window.speechSynthesis
 * There are no API keys, no third-party speech services, and no backend of ours.
 * (The browser vendor may process audio on its own servers. See README, Privacy.)
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
const w = window as any;
const SR: any = w.SpeechRecognition || w.webkitSpeechRecognition;

// Inside the Android app the WebView has no Web Speech API; engine.ts uses Android's own recogniser and TTS.
export const isNativeApp = !!w.Capacitor?.isNativePlatform?.();
export const speechSupported = !!SR || isNativeApp;
export const ttsSupported = typeof window !== "undefined" && "speechSynthesis" in window;

export interface RecResult {
  text: string;
  confidence: number;
  /** Other transcripts the engine considered, best first. Lets the app pick the one that makes sense for the question. */
  alts?: string[];
  error?: string;
}

export class Listener {
  private rec: any = null;
  private finish: ((r: RecResult) => void) | null = null;

  /** Listen for one utterance. Resolves with the final text, or an error code. */
  start(lang: string, onInterim: (t: string) => void, onReady?: () => void): Promise<RecResult> {
    return new Promise<RecResult>((resolve) => {
      if (!SR) return resolve({ text: "", confidence: 0, error: "unsupported" });
      this.abort();

      const rec = new SR();
      rec.lang = lang;
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 5;

      let finalText = "";
      let altTexts: string[] = [];
      let lastInterim = ""; // short answers ("yes") sometimes end with only an interim guess
      let confidence = 0;
      let done = false;
      let watchdog = 0;
      const finish = (r: RecResult) => {
        if (done) return;
        done = true;
        window.clearTimeout(watchdog);
        // Detach handlers so a late event from this session cannot touch the next one.
        rec.onresult = rec.onerror = rec.onend = rec.onstart = null;
        if (this.rec === rec) { this.rec = null; this.finish = null; }
        resolve(r);
      };
      // Chrome can end with a final result for the first part of a phrase while the
      // last words are still marked interim. Keep both pieces instead of silently
      // dropping the interim half (which makes the conversation repeat its question).
      const heardText = () => {
        const final = finalText.trim();
        const interim = lastInterim.trim();
        if (!final) return interim;
        if (!interim || final === interim) return final;
        if (interim.startsWith(final)) return interim;
        if (final.endsWith(interim)) return final;
        return `${final} ${interim}`;
      };
      this.finish = finish;
      // Some engines never fire onend/onerror (permission prompt ignored, audio focus lost).
      // After `ms`, ask the engine to stop; if it still says nothing 3 s later, give up.
      const arm = (ms: number) => {
        window.clearTimeout(watchdog);
        watchdog = window.setTimeout(() => {
          try { rec.stop(); } catch { /* ignore */ }
          watchdog = window.setTimeout(
            () => finish(heardText() ? { text: heardText(), confidence: confidence || 0.6, alts: altTexts } : { text: "", confidence: 0, error: "no-speech" }), 3000);
        }, ms);
      };
      arm(30000);
      rec.onstart = () => { arm(15000); onReady?.(); };

      // Keep every alternative of every final segment, so the caller can choose between them.
      const segments: Array<Array<{ t: string; c: number }>> = [];
      rec.onresult = (e: any) => {
        let interim = "";
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const res = e.results[i];
          if (res.isFinal) {
            const alts: Array<{ t: string; c: number }> = [];
            for (let j = 0; j < res.length; j++) alts.push({ t: res[j].transcript, c: res[j].confidence || 0 });
            segments[i] = alts;
            confidence = alts[0]?.c || 0.8; // some browsers report 0 when unknown
          } else {
            interim += res[0].transcript;
          }
        }
        const done = segments.filter(Boolean);
        finalText = done.map((a) => a[0].t).join("");
        const maxAlt = Math.max(0, ...done.map((a) => a.length));
        altTexts = [];
        for (let j = 1; j < maxAlt; j++) {
          const joined = done.map((a) => (a[j] ?? a[0]).t).join("").trim();
          if (joined && joined !== finalText.trim() && !altTexts.includes(joined)) altTexts.push(joined);
        }
        lastInterim = interim.trim();
        onInterim((finalText + " " + interim).trim());
      };
      rec.onerror = (e: any) => finish({ text: heardText(), confidence, alts: altTexts, error: e.error || "error" });
      rec.onend = () => {
        const heard = heardText();
        if (heard) finish({ text: heard, confidence: confidence || (finalText ? 0.8 : 0.6), alts: altTexts }); // keep the trailing interim too
        else finish({ text: "", confidence: 0, error: "no-speech" });
      };

      this.rec = rec;
      try {
        rec.start();
      } catch {
        finish({ text: "", confidence: 0, error: "start-failed" });
      }
    });
  }

  get active() { return !!this.rec; }

  /** Stop listening and keep whatever was heard so far. */
  stop() {
    try { this.rec?.stop(); } catch { /* ignore */ }
  }

  /** Throw the current utterance away. */
  abort() {
    const finish = this.finish;
    const rec = this.rec;
    finish?.({ text: "", confidence: 0, error: "aborted" }); // detaches handlers first
    try { rec?.abort(); } catch { /* ignore */ }
  }
}

// ------------------------------------------------------------------ synthesis

let voicesCache: SpeechSynthesisVoice[] = [];
function loadVoices() {
  if (ttsSupported) voicesCache = window.speechSynthesis.getVoices();
}
if (ttsSupported) {
  loadVoices();
  window.speechSynthesis.addEventListener?.("voiceschanged", loadVoices);
}

/** Higher = more natural. Neural / enhanced / network voices beat compact local ones. */
function voiceScore(v: SpeechSynthesisVoice, want: string): number {
  const tag = v.lang.replace("_", "-").toLowerCase();
  let n = tag === want ? 10 : 0;
  const name = v.name.toLowerCase();
  if (/natural|neural|premium|enhanced|siri|wavenet|online/.test(name)) n += 8;
  if (/google/.test(name)) n += 5;
  if (!v.localService) n += 2; // network voices are usually neural
  if (/compact|espeak|robot|novelty/.test(name)) n -= 6;
  return n;
}

export function findVoice(lang: string): SpeechSynthesisVoice | undefined {
  const want = lang.toLowerCase();
  const prefix = want.slice(0, 2);
  const matches = voicesCache.filter((v) => v.lang.replace("_", "-").toLowerCase().startsWith(prefix));
  return matches.sort((a, b) => voiceScore(b, want) - voiceScore(a, want))[0];
}

export const hasVoice = (lang: string) => isNativeApp || !!findVoice(lang);

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Split so long replies do not hit Chrome's ~15 second cut-off. */
const chunks = (text: string) => text.match(/[^.!?।]+[.!?।]*/g)?.map((s) => s.trim()).filter(Boolean) ?? [text];

let cancelFlag = 0;
let waitedForVoices = false;

/** Speaking speed, set from Settings (slow / normal / fast). */
let speechRate = 0.9;
export const setSpeechRate = (r: number) => { speechRate = r; };

export function cancelSpeech() {
  cancelFlag++;
  if (ttsSupported) window.speechSynthesis.cancel();
}

/** Chrome fills the voice list a moment after load. Without a voice a Tamil sentence can be
 *  read by an English voice, which sounds like nonsense. Wait up to 1.2 s for the list, once. */
export async function ensureVoices() {
  for (let i = 0; i < 12 && voicesCache.length === 0 && !waitedForVoices; i++) { loadVoices(); if (voicesCache.length) break; await sleep(100); }
  waitedForVoices = true; // only the first sentence pays this wait
}

/** Speak text aloud. Resolves when finished or cancelled; always resolves. True when sound actually played,
 *  so the caller can end its "speaking" animation with the sound instead of padding the time. */
export async function speak(text: string, lang: string, onStart?: () => void): Promise<boolean> {
  if (!ttsSupported) {
    await sleep(Math.min(text.length * 40, 2500));
    return false;
  }
  const myFlag = ++cancelFlag;
  window.speechSynthesis.cancel();
  await ensureVoices();
  const voice = findVoice(lang);
  // No voice for this language (or the browser hides its voice list, as Brave does): do NOT speak.
  // An English voice reading Tamil or Hindi letters says only the punctuation ("dot", "exclamation mark").
  // The caption on screen carries the message, and the app shows a "no voice installed" notice.
  if (!voice && !lang.toLowerCase().startsWith("en")) {
    await sleep(Math.min(text.length * 40, 2500));
    return false;
  }
  const t0 = Date.now();
  const deadline = t0 + 4000; // a SILENT engine (no onstart) never blocks typing longer than this
  let alive = false; // the engine has started speaking at least once
  for (const part of chunks(text)) {
    if (myFlag !== cancelFlag || (!alive && Date.now() > deadline)) return alive;
    await new Promise<void>((resolve) => {
      const u = new SpeechSynthesisUtterance(part);
      u.lang = lang;
      u.rate = speechRate; // calm by default; much slower than ~0.8 sounds more robotic, not less
      u.pitch = 1;
      if (voice) u.voice = voice;
      let ended = false;
      let started = false;
      const cs = Date.now();
      u.onstart = () => { started = true; if (!alive) onStart?.(); alive = true; };
      let timer = 0;
      const end = () => {
        if (ended) return;
        ended = true;
        window.clearTimeout(timer);
        resolve();
      };
      u.onend = end;
      u.onerror = end;
      try { window.speechSynthesis.speak(u); } catch { end(); return; }
      // Safety net if the engine never fires onend. Cancel so it cannot keep talking over the mic.
      // A silent engine (never fires onstart) is given up on at the overall deadline; a speaking one gets the full time.
      const giveUp = () => {
        if (ended) return;
        if (started && Date.now() < cs + Math.max(4000, part.length * 200)) { timer = window.setTimeout(giveUp, 1000); return; }
        if (myFlag === cancelFlag) window.speechSynthesis.cancel();
        end();
      };
      timer = window.setTimeout(giveUp, Math.max(500, deadline - Date.now()));
    });
  }
  if (alive) await sleep(300); // Chrome can report the end a moment early; do not cut the last word
  return alive;
}

// ---------------------------------------------------------------- level meter

/** Optional mic level meter, used for the live waveform and a simple noise estimate. */
class Meter {
  available = false;
  private analyser?: AnalyserNode;
  private buf?: Float32Array;
  private ctx?: AudioContext;
  private stream?: MediaStream;
  private timer?: number;
  private sum = 0;
  private n = 0;

  async start() {
    if (this.available || !navigator.mediaDevices?.getUserMedia) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { noiseSuppression: true, echoCancellation: true, autoGainControl: true },
      });
      const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext;
      this.ctx = new Ctx();
      const src = this.ctx!.createMediaStreamSource(stream);
      this.analyser = this.ctx!.createAnalyser();
      this.analyser.fftSize = 512;
      src.connect(this.analyser);
      this.buf = new Float32Array(this.analyser.fftSize);
      this.stream = stream;
      this.available = true;
      this.timer = window.setInterval(() => {
        this.sum += this.level();
        this.n++;
      }, 100);
    } catch {
      this.available = false;
    }
  }

  level(): number {
    if (!this.analyser || !this.buf) return 0;
    this.analyser.getFloatTimeDomainData(this.buf as Float32Array<ArrayBuffer>);
    let s = 0;
    for (let i = 0; i < this.buf.length; i++) s += this.buf[i] * this.buf[i];
    return Math.sqrt(s / this.buf.length);
  }

  resetStats() {
    this.sum = 0;
    this.n = 0;
  }

  /** Average mic level since resetStats(). High values with no recognised words suggest a noisy place. */
  averageLevel(): number {
    return this.n ? this.sum / this.n : 0;
  }

  stop() {
    if (this.timer) window.clearInterval(this.timer);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.ctx?.close().catch(() => {});
    this.available = false;
  }
}

export const meter = new Meter();

/**
 * The meter opens getUserMedia next to SpeechRecognition. On Android Chrome two mic consumers
 * can starve the recognizer, so it is OFF by default. Enable for testing with ?meter=1.
 * Without it, noise handling falls back to the recognizer's confidence score.
 */
export const meterEnabled = new URLSearchParams(window.location.search).get("meter") === "1";
