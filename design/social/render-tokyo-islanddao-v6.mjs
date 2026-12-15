// Renders tokyo-islanddao-v6.html to beach-coffee-tokyo-islanddao-v6.png (1600 × 900 at 1.5×, for X).
// The Beach Coffee wordmark comes from telegram-bot/src/wordmark.js, in ink colour.
// Run: cd design/social && node render-tokyo-islanddao-v6.mjs
import { createRequire } from "node:module";
import { readFileSync, writeFileSync, unlinkSync } from "node:fs";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");
const here = fileURLToPath(new URL(".", import.meta.url));
const { WORDMARK_SVG } = await import(new URL("../../telegram-bot/src/wordmark.js", import.meta.url));
const html = readFileSync(here + "tokyo-islanddao-v6.html", "utf8").replace("<!--WORDMARK-->", WORDMARK_SVG.replace('fill="#ffffff"', 'fill="#141414"'));
const tmp = here + ".tokyo-render.html";
writeFileSync(tmp, html);
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1.5 });
p.on("pageerror", e => { console.error("page error:", e.message); process.exitCode = 1; });
await p.goto("file://" + tmp, { waitUntil: "networkidle" });
await p.evaluate(() => document.fonts.ready);
await p.screenshot({ path: here + "beach-coffee-tokyo-islanddao-v6.png" });
await b.close();
unlinkSync(tmp);
