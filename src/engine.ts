/**
 * Speech engines. The browser's Web Speech API is the default and needs no key.
 * Sarvam (Indian-language STT and TTS) is optional: build with VITE_SPEECH_ENGINE=sarvam and set
 * SARVAM_API_KEY on the server; audio goes through our routes api/stt.ts and api/tts.ts, never with a key
 * in the browser. Any Sarvam failure (no key, network, quota) switches the session back to the browser.
 */
import { SpeechRecognition } from "@capacitor-community/speech-recognition";
import { TextToSpeech } from "@capacitor-community/text-to-speech";
import { Listener, cancelSpeech, ensureVoices, hasVoice, isNativeApp, speak as browserSpeak, type RecResult } from "./speech";

export interface SpeechEngine {
  readonly name: "browser" | "sarvam" | "native";
  listen(lang: string, onInterim: (t: string) => void, onReady?: () => void): Promise<RecResult>;
  /** Finish listening now and use what was heard. */
  stop(): void;
  /** Throw away the current listen. */
  abort(): void;
  /** Resolves true when sound actually played (false: silent, the caption carries it). */
  speak(text: string, lang: string, onStart?: () => void): Promise<boolean>; // onStart fires when sound begins
  cancel(): void;
}

class BrowserEngine implements SpeechEngine {
  readonly name = "browser" as const;
  private l = new Listener();
  listen(lang: string, onInterim: (t: string) => void, onReady?: () => void) { return this.l.start(lang, onInterim, onReady); }
  stop() { this.l.stop(); }
  abort() { this.l.abort(); }
  speak(text: string, lang: string, onStart?: () => void) { return browserSpeak(text, lang, onStart); }
  cancel() { cancelSpeech(); }
}

// The Android app is served from its own origin, so it calls the deployed site's routes; the web app uses its own.
const API = isNativeApp ? (import.meta.env.VITE_API_BASE || "https://kural-vazhi.vercel.app") : "";

const SARVAM_LANGS = ["hi-IN", "bn-IN", "ta-IN", "te-IN", "kn-IN", "ml-IN", "mr-IN", "gu-IN", "pa-IN", "od-IN", "en-IN"];
const sarvamLang = (lang: string) => {
  const base = lang.split("-")[0];
  return SARVAM_LANGS.find((c) => c.startsWith(base + "-"));
};

class SarvamEngine implements SpeechEngine {
  readonly name = "sarvam" as const;
  private off = false; // set after the first failure: the rest of the session uses the browser
  private audio: HTMLAudioElement | null = null;
  private endSpeak: (() => void) | null = null;
  private rec: { stop: (use: boolean) => void } | null = null;
  constructor(private fallback: SpeechEngine) {}

  async speak(text: string, lang: string, onStart?: () => void): Promise<boolean> {
    const code = sarvamLang(lang);
    // Sarvam's voice costs 1.5-3 s a sentence, so use it only when this device has no voice for the language.
    // Listening is where Sarvam is far better; the phone's own voice is instant and free.
    await ensureVoices();
    if (this.off || !code || hasVoice(lang)) return this.fallback.speak(text, lang, onStart);
    this.cancel();
    let b64: string | undefined;
    try {
      const r = await fetch(API + "/api/tts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: text.slice(0, 1500), lang: code }), signal: AbortSignal.timeout(8000) });
      if (r.ok) b64 = (await r.json()).audio;
    } catch { /* fall through */ }
    if (!b64) { this.off = true; return this.fallback.speak(text, lang, onStart); }
    const audio = new Audio("data:audio/wav;base64," + b64);
    this.audio = audio;
    let played = false;
    await new Promise<void>((resolve) => {
      const end = () => { this.endSpeak = null; resolve(); };
      this.endSpeak = end;
      audio.onended = audio.onerror = end;
      audio.play().then(() => { played = true; onStart?.(); }, end);
    });
    return played;
  }

  cancel() {
    this.audio?.pause();
    this.audio = null;
    this.endSpeak?.();
    this.fallback.cancel();
  }

  async listen(lang: string, onInterim: (t: string) => void, onReady?: () => void): Promise<RecResult> {
    if (this.off || !sarvamLang(lang) || typeof MediaRecorder === "undefined") return this.fallback.listen(lang, onInterim, onReady);
    const code = "unknown"; // Sarvam works out the language from the audio; guessing one made Tamil come back as Hindi or English
    let stream: MediaStream;
    // The browser's own noise suppression, echo cancellation (our voice from the speaker) and gain for a far voice
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { noiseSuppression: true, echoCancellation: true, autoGainControl: true, channelCount: 1 } }); }
    catch { return { text: "", confidence: 0, error: "not-allowed" }; }
    const blob = await this.record(stream, onReady);
    stream.getTracks().forEach((t) => t.stop());
    if (!blob) return { text: "", confidence: 0, error: "no-speech" };
    if (blob === "aborted") return { text: "", confidence: 0, error: "aborted" };
    try {
      const r = await fetch(`${API}/api/stt?lang=${code}`, { method: "POST", headers: { "content-type": blob.type || "audio/webm" }, body: blob, signal: AbortSignal.timeout(10000) });
      if (r.ok) {
        const text = String((await r.json()).transcript ?? "").trim();
        return text ? { text, confidence: 0.9, alts: [] } : { text: "", confidence: 0, error: "no-speech" };
      }
    } catch { /* fall through */ }
    this.off = true; // the route is missing or failing: this answer and the rest go to the browser
    return this.fallback.listen(lang, onInterim, onReady);
  }

  /**
   * Record one utterance: stop after a natural pause, after 15 s at most, or after 7 s of silence.
   * The speech threshold adapts to the room: it sits above the quietest level heard so far (a noisy hall raises it).
   * In a loud room the room never goes quiet, so speech also ends when the level falls well below the
   * person's own voice (they are close to the mic, the crowd is not): a crowd cannot hold the recording open.
   */
  private record(stream: MediaStream, onReady?: () => void): Promise<Blob | "aborted" | undefined> {
    return new Promise((resolve) => {
      const mr = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      const ctx = new AudioContext();
      const an = ctx.createAnalyser();
      ctx.createMediaStreamSource(stream).connect(an);
      const buf = new Float32Array(an.fftSize);
      const t0 = performance.now();
      let spoke = 0, quietSince = 0, use = true, timer = 0, floor = 1, peak = 0;
      const finish = (u: boolean) => { use = u; window.clearInterval(timer); if (mr.state !== "inactive") mr.stop(); };
      this.rec = { stop: finish };
      mr.ondataavailable = (e) => chunks.push(e.data);
      mr.onstop = () => {
        ctx.close();
        this.rec = null;
        resolve(!use ? "aborted" : spoke ? new Blob(chunks, { type: mr.mimeType }) : undefined);
      };
      timer = window.setInterval(() => {
        an.getFloatTimeDomainData(buf);
        const rms = Math.sqrt(buf.reduce((s, v) => s + v * v, 0) / buf.length);
        const now = performance.now();
        if (!spoke) floor = Math.min(floor, rms); // background level, learned before the person speaks
        const gate = Math.min(0.15, Math.max(0.02, floor * 2.5 + 0.01));
        if (spoke) peak = Math.max(peak * 0.995, rms); // the speaker's own level, decaying slowly
        const voiced = rms > gate && (!spoke || rms > Math.max(gate, peak * 0.3)); // ponytail: 30 % of the voice peak; tune if far speakers get cut
        if (voiced) { spoke ||= now; quietSince = 0; } else if (spoke && !quietSince) quietSince = now;
        if ((quietSince && now - quietSince > 2200) || now - t0 > 15000 || (!spoke && now - t0 > 7000)) finish(true);
      }, 100);
      // Start the actual recorder before telling the UI that the mic is ready.
      // Timesliced chunks also avoid Chrome buffering the entire utterance until stop.
      try { mr.start(250); onReady?.(); }
      catch { window.clearInterval(timer); this.rec = null; ctx.close().catch(() => {}); resolve(undefined); }
    });
  }

  stop() { this.rec ? this.rec.stop(true) : this.fallback.stop(); }
  abort() { this.rec ? this.rec.stop(false) : this.fallback.abort(); }
}

/** Android app: the WebView has no Web Speech API, so use Android's own recogniser and TTS. */
class NativeEngine implements SpeechEngine {
  readonly name = "native" as const;
  private aborted = false;
  async listen(lang: string, _onInterim: (t: string) => void, onReady?: () => void): Promise<RecResult> {
    this.aborted = false;
    try {
      const p = await SpeechRecognition.checkPermissions();
      if (p.speechRecognition !== "granted" && (await SpeechRecognition.requestPermissions()).speechRecognition !== "granted")
        return { text: "", confidence: 0, error: "not-allowed" };
      onReady?.();
      const r = await SpeechRecognition.start({ language: lang, maxResults: 5, partialResults: false, popup: false });
      if (this.aborted) return { text: "", confidence: 0, error: "aborted" };
      const [text = "", ...alts] = r.matches ?? [];
      return text ? { text, confidence: 0.9, alts } : { text: "", confidence: 0, error: "no-speech" };
    } catch (err) {
      if (this.aborted) return { text: "", confidence: 0, error: "aborted" };
      const msg = String((err as Error)?.message ?? err).toLowerCase();
      if (msg.includes("permission")) return { text: "", confidence: 0, error: "not-allowed" };
      if (msg.includes("language")) return { text: "", confidence: 0, error: "language-not-supported" };
      return { text: "", confidence: 0, error: "no-speech" }; // "No match", "No speech input", timeouts
    }
  }
  stop() { void SpeechRecognition.stop().catch(() => {}); }
  abort() { this.aborted = true; this.stop(); }
  private endSpeak: (() => void) | null = null;
  speak(text: string, lang: string, onStart?: () => void): Promise<boolean> {
    this.endSpeak?.();
    onStart?.(); // the native engine has no start event; it starts at once
    // Android never settles speak() after stop(), so cancel() and a length-based cap also end the wait.
    return new Promise<boolean>((resolve) => {
      let played = false;
      const cap = window.setTimeout(() => end(), 3000 + text.length * 120);
      const end = () => { window.clearTimeout(cap); if (this.endSpeak === end) this.endSpeak = null; resolve(played); };
      this.endSpeak = end;
      TextToSpeech.speak({ text, lang, rate: 0.95 }).then(() => { played = true; end(); }, end); // a missing voice rejects: the caption carries it
    });
  }
  cancel() { this.endSpeak?.(); void TextToSpeech.stop().catch(() => {}); }
}

// What speaks and listens when Sarvam is off or fails: Android's own services in the app, the browser's elsewhere.
const base: SpeechEngine = isNativeApp ? new NativeEngine() : new BrowserEngine();
export const engine: SpeechEngine = import.meta.env.VITE_SPEECH_ENGINE === "sarvam" ? new SarvamEngine(base) : base;
