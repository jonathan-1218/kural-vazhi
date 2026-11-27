import "@fontsource/baloo-thambi-2/tamil-700.css";
import "@fontsource/baloo-thambi-2/tamil-800.css";
import "@fontsource/baloo-thambi-2/latin-700.css";
import "@fontsource/baloo-thambi-2/latin-800.css";
import "@fontsource/mukta-malar/tamil-400.css";
import "@fontsource/mukta-malar/tamil-600.css";
import "@fontsource/mukta-malar/tamil-700.css";
import "@fontsource/mukta-malar/latin-400.css";
import "@fontsource/mukta-malar/latin-600.css";
import "@fontsource/mukta-malar/latin-700.css";
import "@fontsource/baloo-2/devanagari-700.css";
import "@fontsource/baloo-2/devanagari-800.css";
import "@fontsource/baloo-2/latin-700.css";
import "@fontsource/baloo-2/latin-800.css";
import "@fontsource/mukta/devanagari-400.css";
import "@fontsource/mukta/devanagari-600.css";
import "@fontsource/mukta/devanagari-700.css";
import "@fontsource/mukta/latin-400.css";
import "@fontsource/mukta/latin-600.css";
import "@fontsource/mukta/latin-700.css";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";

createRoot(document.getElementById("root")!).render(<App />);

// Hide the loading screen once the fonts are ready, but never flash it: keep it up for at least 700 ms.
const splash = document.getElementById("splash");
if (splash) {
  const shownAt = performance.now();
  const hide = () => {
    const wait = Math.max(0, 700 - (performance.now() - shownAt));
    window.setTimeout(() => {
      splash.classList.add("out");
      window.setTimeout(() => splash.remove(), 450);
    }, wait);
  };
  const fonts = (document as Document & { fonts?: { ready: Promise<unknown> } }).fonts?.ready ?? Promise.resolve();
  Promise.race([fonts, new Promise((r) => window.setTimeout(r, 2500))]).then(() => requestAnimationFrame(hide));
}

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => { /* offline cache is optional */ });
  });
}
