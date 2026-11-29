// Upgrade path placeholder (see .env.example). Reads VITE_* values and says which speech provider WOULD be used.
// No network call is made anywhere yet: the app always uses the browser's Web Speech API.
// Browser keys are public; a real deployment should point a VITE_ value at a server proxy that holds the key.
export type SpeechProvider = "browser" | "bhashini" | "sarvam" | "google" | "azure" | "ai4bharat";

const env = import.meta.env as Record<string, string | undefined>;
const ORDER: Array<[SpeechProvider, string]> = [
  ["bhashini", "VITE_BHASHINI_API_KEY"], ["sarvam", "VITE_SARVAM_API_KEY"], ["google", "VITE_GOOGLE_SPEECH_API_KEY"],
  ["azure", "VITE_AZURE_SPEECH_KEY"], ["ai4bharat", "VITE_AI4BHARAT_API_KEY"],
];

/** "browser" when no key is set (the default and the only implemented path). */
export const activeSpeechProvider = (): SpeechProvider => ORDER.find(([, k]) => env[k]?.trim())?.[0] ?? "browser";
