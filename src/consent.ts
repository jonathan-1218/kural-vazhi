/** Remote AI help is off until the person turns it on. Stored on this device only, apart from history and the microphone permission. */
const KEY = "kural-vazhi-ai-consent";
export const aiAllowed = (): boolean => { try { return localStorage.getItem(KEY) === "1"; } catch { return false; } };
export const setAiAllowed = (on: boolean) => { try { if (on) localStorage.setItem(KEY, "1"); else localStorage.removeItem(KEY); } catch { /* private mode: stays off */ } };
