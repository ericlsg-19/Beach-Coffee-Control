// Renders cover.html to beach-coffee-facebook-cover.png (1640 × 856) and a preview with the Facebook crops.
// Run: cd design/facebook && node render-cover.mjs
import { createRequire } from "node:module";
import { readFileSync, writeFileSync, unlinkSync } from "node:fs";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");
const here = fileURLToPath(new URL(".", import.meta.url));
const { WORDMARK_SVG } = await import(new URL("../../telegram-bot/src/wordmark.js", import.meta.url));
const tmp = here + ".cover-render.html";
writeFileSync(tmp, readFileSync(here + "cover.html", "utf8").replace("<!--WORDMARK-->", WORDMARK_SVG.replace('fill="#ffffff"', 'fill="#f6e7d2"')));
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1640, height: 856 }, deviceScaleFactor: 1 });
p.on("pageerror", e => { console.error("page error:", e.message); process.exitCode = 1; });
await p.goto("file://" + tmp, { waitUntil: "networkidle" });
await p.evaluate(() => document.fonts.ready);
await p.screenshot({ path: here + "beach-coffee-facebook-cover.png" });
await b.close();
unlinkSync(tmp);

// Preview: the full image with the desktop crop (centre 1640 × 624) and the mobile crop (centre 1524 × 856) outlined,
// and where the profile picture usually sits.
const b2 = await chromium.launch();
const q = await b2.newPage({ viewport: { width: 1640, height: 856 } });
await q.setContent(`<body style="margin:0"><div style="position:relative;width:1640px;height:856px;background:url(data:image/png;base64,${readFileSync(here + "beach-coffee-facebook-cover.png").toString("base64")})">
  <div style="position:absolute;left:0;top:116px;width:1636px;height:620px;border:2px dashed #ff5a5a"></div>
  <div style="position:absolute;left:58px;top:0;width:1520px;height:852px;border:2px dashed #5ab4ff"></div>
  <div style="position:absolute;left:40px;top:560px;width:330px;height:330px;border-radius:50%;background:rgba(255,255,255,.25);border:3px solid #fff"></div>
  <div style="position:absolute;left:12px;top:8px;font:600 18px sans-serif;color:#ff5a5a">desktop</div>
  <div style="position:absolute;left:70px;top:30px;font:600 18px sans-serif;color:#5ab4ff">mobile</div></div></body>`);
await q.waitForTimeout(300);
await q.screenshot({ path: here + "preview-crops.png" });
await b2.close();
