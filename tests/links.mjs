// Every local file referenced from dist/index.html and the web manifest must exist in dist/ (run after `npm run build`).
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const dist = "dist";
const html = readFileSync(join(dist, "index.html"), "utf8");
const manifest = JSON.parse(readFileSync(join(dist, "manifest.webmanifest"), "utf8"));
const refs = new Set([...html.matchAll(/(?:src|href)="([^"#]+)"/g)].map((m) => m[1]).filter((u) => !/^(https?:|data:|mailto:)/.test(u)));
for (const i of manifest.icons) refs.add(i.src);
refs.add("sw.js"); refs.add("robots.txt"); refs.add("sitemap.xml");
const og = html.match(/property="og:image" content="https:\/\/kural-vazhi\.vercel\.app\/([^"]+)"/)?.[1];
if (og) refs.add(og);

const missing = [...refs].filter((r) => !existsSync(join(dist, r.replace(/^\.?\//, ""))));
if (missing.length) { console.error("missing from dist:", missing); process.exit(1); }
console.log(`links ok (${refs.size} references resolve)`);
