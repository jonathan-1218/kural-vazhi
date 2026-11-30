// Builds docs/deck/Kural-Vazhi-Pitch-Deck.pdf from docs/deck/deck.html, and a PNG of every slide for checking.
// Run: node docs/deck/build.mjs
import { chromium } from "playwright";
import { statSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const html = "file://" + join(here, "deck.html");
const pdf = join(here, "Kural-Vazhi-Pitch-Deck.pdf");
mkdirSync(join(here, "preview"), { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(html, { waitUntil: "networkidle" });
await page.evaluate(() => document.fonts.ready);

const slides = await page.$$(".slide");
let overflow = 0;
for (let i = 0; i < slides.length; i++) {
  // a slide overflows when its content runs past the slide box
  const over = await slides[i].evaluate((el) => {
    const box = el.getBoundingClientRect();
    return [...el.querySelectorAll("*")].some((c) => c.getBoundingClientRect().bottom > box.bottom - 44 && !c.closest(".foot, .cv-foot") && getComputedStyle(c).position !== "absolute");
  });
  if (over) { overflow++; console.log(`slide ${i + 1}: content runs past the bottom`); }
  await slides[i].screenshot({ path: join(here, "preview", `slide-${String(i + 1).padStart(2, "0")}.png`) });
}
await page.pdf({ path: pdf, width: "1280px", height: "720px", printBackground: true });
await browser.close();
console.log(`${slides.length} slides, ${(statSync(pdf).size / 1e6).toFixed(2)} MB, overflowing slides: ${overflow}`);
