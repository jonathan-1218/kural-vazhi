# Deploying

Kural Vazhi is a static web app. Everything below works **with no keys**. Keys only add optional server features.

## 1. GitHub Pages (static, no server)

`.github/workflows/pages.yml` runs the unit tests, builds, and publishes `dist/` on every push to `main`.

1. In the GitHub repo: **Settings → Pages → Source: GitHub Actions**.
2. Push to `main` (or run the workflow by hand from the Actions tab).
3. The site appears at `https://<user>.github.io/<repo>/`. The build uses relative paths (`base: "./"`), so the sub-path works, and so do the service worker and manifest.

There are no `/api` routes on Pages. The app gets a 404, turns the optional AI and Sarvam speech off for the session, and carries on with its rules and the browser's speech.

## 2. Vercel (static app plus optional server routes)

The live link (https://kural-vazhi.vercel.app) is on Vercel. Vercel builds the Vite app and turns each file in `api/` into a Node function:

| Route | What it does | Needs |
|---|---|---|
| `POST /api/turn` | Optional AI understanding of messy speech: facts, intent, short replies grounded in our data | `LLM_PROVIDER` and that provider's key |
| `POST /api/stt` | Optional Sarvam speech-to-text (`saaras:v4`, codemix) | `SARVAM_API_KEY` |
| `POST /api/tts` | Optional Sarvam voices (`bulbul:v3`) | `SARVAM_API_KEY` |

Steps:

```bash
npm i -g vercel
vercel link
vercel env add LLM_PROVIDER production          # anthropic | gemini | sarvam (optional)
vercel env add ANTHROPIC_API_KEY production     # or GEMINI_API_KEY / SARVAM_API_KEY
vercel env add VITE_SPEECH_ENGINE production    # "sarvam" to use Sarvam speech; leave unset for browser speech
vercel --prod
```

With no key set, each route returns 501 and the app behaves exactly as on GitHub Pages. Keys stay on the server and are never sent to the browser. Before a public launch, add a spending cap on the provider side and a per-IP rate limit (for example Vercel Firewall rate limiting) on `/api/*`.

## 3. Render (static only)

Create a **Static Site** with build command `npm ci && npm run build` and publish directory `dist`. Render static sites have no functions, so the optional routes are absent and the app uses its no-key path. If you want the optional routes too, deploy the same repo on Vercel instead.

## 4. Docker (local or any host)

```bash
docker compose up --build    # http://localhost:8080
```

The microphone needs HTTPS or `localhost`.

## 5. Android APK

See [ANDROID.md](ANDROID.md).
