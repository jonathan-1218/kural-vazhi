/** Remote AI help is on by default (it needs a server key and a connection; offline or without a key the built-in rules answer). The person can turn it off. Stored on this device only, apart from history and the microphone permission. */
const KEY = "kural-vazhi-ai-consent";
export const aiAllowed = (): boolean => { try { return localStorage.getItem(KEY) !== "0"; } catch { return true; } };
export const setAiAllowed = (on: boolean) => { try { localStorage.setItem(KEY, on ? "1" : "0"); } catch { /* private mode: stays at the default */ } };
