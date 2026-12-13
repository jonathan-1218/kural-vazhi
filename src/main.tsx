import "./fonts.css";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";

createRoot(document.getElementById("root")!).render(<App />);

// Hide the loading screen once the fonts are ready, but never flash it: keep it up for at least 2.2 s (the logo is shown).
const splash = document.getElementById("splash");
if (splash) {
  const shownAt = performance.now();
  const hide = () => {
    const wait = Math.max(0, 2200 - (performance.now() - shownAt));
    window.setTimeout(() => {
      splash.classList.add("out");
      window.setTimeout(() => splash.remove(), 450);
    }, wait);
  };
  const fonts = (document as Document & { fonts?: { ready: Promise<unknown> } }).fonts?.ready ?? Promise.resolve();
  Promise.race([fonts, new Promise((r) => window.setTimeout(r, 2500))]).then(hide); // a timer, not requestAnimationFrame: that never fires in a background tab
}

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => { /* offline cache is optional */ });
  });
}
