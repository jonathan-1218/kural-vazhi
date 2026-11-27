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

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => { /* offline cache is optional */ });
  });
}
