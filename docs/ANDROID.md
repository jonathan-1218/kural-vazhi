# Android APK (Capacitor)

The APK wraps the same built web app (`dist/`) in an Android WebView. The PWA in Chrome remains the main way to use Kural Vazhi.

## Build

Needs Android Studio (its bundled JDK 21 and the Android SDK).

```bash
export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
export ANDROID_HOME="$HOME/Library/Android/sdk"
npm run android:apk
```

Output: `android/app/build/outputs/apk/debug/app-debug.apk` (about 5 MB, debug-signed, not committed).
Install on a phone with USB debugging: `adb install -r android/app/build/outputs/apk/debug/app-debug.apk`.

## What was checked (Pixel 8 emulator, Android 16)

- The app opens, the header sits below the status bar, and the welcome screen and trust card render.
- Tapping the mic shows Android's own microphone permission prompt (the manifest declares RECORD_AUDIO).

## Not verified here (needs a real phone)

- Whether speech recognition inside the WebView returns Tamil, Hindi and English text. This depends on the phone's Google speech services. If it fails, typing and the buttons still work.
- Whether the phone's Tamil and Hindi voices speak inside the WebView.
- The "microphone blocked" message mentions the browser's lock icon, which does not apply inside the APK. A phone test should decide whether a separate APK message is needed.
- A release build needs a signing key (`./gradlew assembleRelease` with your keystore). No key is in this repo.
