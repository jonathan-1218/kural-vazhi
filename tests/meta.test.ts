// SEO / share-card metadata in index.html, plus the files it points at.
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const html = readFileSync("index.html", "utf8");
const attr = (tag: string, key: string, val: string, want: string) =>
  [...html.matchAll(new RegExp(`<${tag}\\b[^>]*>`, "g"))].map((m) => m[0]).find((t) => t.includes(`${key}="${val}"`))?.match(new RegExp(`${want}="([^"]*)"`))?.[1];
const meta = (key: "name" | "property", val: string) => attr("meta", key, val, "content");

assert.match(html, /<html lang="[a-z]{2}"/, "html lang");
assert.match(html, /<title>[^<]{3,}<\/title>/, "title");
assert.ok((meta("name", "description") ?? "").length >= 50, "meta description");
assert.equal(attr("link", "rel", "canonical", "href"), "https://kural-vazhi.vercel.app/", "canonical");
for (const p of ["og:title", "og:description", "og:type", "og:url", "og:image"]) assert.ok(meta("property", p), p);
for (const n of ["twitter:card", "twitter:title", "twitter:description", "twitter:image"]) assert.ok(meta("name", n), n);
const img = meta("property", "og:image")!;
assert.match(img, /^https:\/\/kural-vazhi\.vercel\.app\/[^/]+\.png$/, "og:image is an absolute URL");
const file = "public/" + img.split("/").pop();
assert.ok(existsSync(file), `${file} exists`);
const png = readFileSync(file);
assert.equal(png.readUInt32BE(16), 1200, "og-image width");
assert.equal(png.readUInt32BE(20), 630, "og-image height");

const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)![1]);
assert.equal(ld["@type"], "WebApplication");
for (const k of ["name", "description", "applicationCategory", "operatingSystem", "url"]) assert.ok(ld[k], `ld ${k}`);
assert.deepEqual(ld.inLanguage, ["ta", "hi", "en"]);
assert.equal(Number(ld.offers.price), 0);

const robots = readFileSync("public/robots.txt", "utf8");
assert.match(robots, /Sitemap: https:\/\/kural-vazhi\.vercel\.app\/sitemap\.xml/);
assert.match(readFileSync("public/sitemap.xml", "utf8"), /<loc>https:\/\/kural-vazhi\.vercel\.app\/<\/loc>/);
console.log("meta ok");

// Licence notices must survive regeneration of docs/SCHEMES.md.
const notice = readFileSync("NOTICE.md", "utf8");
assert.match(notice, /Yojana Sahayak/); assert.match(notice, /Apache/); assert.match(notice, /OFL|Open Font License/);
assert.match(readFileSync("docs/SCHEMES.md", "utf8"), /NOTICE\.md/, "SCHEMES.md must link the notice after regeneration");
assert.match(readFileSync("LICENSE", "utf8"), /NOTICE\.md/);
assert.ok(existsSync("src/fonts/kv-tamil/OFL.txt"));
