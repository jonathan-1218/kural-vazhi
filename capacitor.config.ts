import type { CapacitorConfig } from "@capacitor/cli";

// Android wrapper for the same web app (npm run android:apk). The PWA in Chrome stays the main path.
// The APK asks for the microphone (RECORD_AUDIO in android/app/src/main/AndroidManifest.xml); whether the
// WebView's speech recognition and voices work depends on the phone's Google speech services. Typing always works.
const config: CapacitorConfig = {
  appId: "app.kuralvazhi",
  appName: "Kural Vazhi",
  webDir: "dist",
  android: { allowMixedContent: false },
};
export default config;
