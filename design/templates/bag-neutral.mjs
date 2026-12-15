// Neutral coffee bag (no Island DAO) for the home page shop: the label (80 × 110 mm + bleed, same size as the
// Island DAO sticker) and the bag mockup with a transparent background.
// Out: ../sticker/beach-coffee-sticker-cafe-especial-80x110.png and ../sticker/bag-mockup-neutral-transparent.png
// Run: cd design/templates && NODE_PATH=$(npm root -g) node bag-neutral.mjs
import { createRequire } from "node:module";
import { WORDMARK_SVG } from "../../telegram-bot/src/wordmark.js";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const word = WORDMARK_SVG.replace('fill="#ffffff"', 'fill="#f6e7d2"').replace('class="wordmark"', 'class="word"');
const label = `<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,600;0,700;1,600&family=Figtree:wght@500;600&display=swap">
<style>
html,body{margin:0;background:#0b1613}
.sheet{width:86mm;height:116mm;position:relative;overflow:hidden;color:#f6e7d2;font-family:Figtree,Arial,sans-serif;
  background:radial-gradient(70mm 60mm at 95% 0%,rgba(227,184,119,.16),transparent 70%),radial-gradient(70mm 60mm at 0% 100%,rgba(28,72,58,.55),transparent 70%),#0b1613}
.frame{position:absolute;left:5.2mm;right:5.2mm;top:5.2mm;bottom:5.2mm;border:.3mm solid rgba(227,184,119,.45);border-radius:2.4mm}
.safe{position:absolute;left:9mm;right:9mm;top:9.5mm;bottom:9mm;display:flex;flex-direction:column}
.word{height:10mm;width:auto;display:block;margin:0 auto}
.rule{height:.25mm;margin:5mm 0 5.5mm;background:linear-gradient(90deg,transparent,rgba(227,184,119,.7),transparent)}
.eye{margin:0;text-align:center;font:600 2.1mm/1.3 Figtree,sans-serif;letter-spacing:.3em;color:#e3b877}
h1{margin:4.5mm 0 0;text-align:center;font:700 15mm/.9 "Cormorant Garamond",serif;letter-spacing:-.01em}
h1 i{display:block;font-weight:600;color:#e3b877}
.facts{margin-top:8mm;display:grid;grid-template-columns:1fr 1px 1fr;align-items:center;text-align:center}
.sep{height:8mm;background:rgba(227,184,119,.35)}
.k{font:600 1.75mm/1 Figtree,sans-serif;letter-spacing:.26em;color:#a8957c}
.v{margin-top:1.8mm;font:600 4.6mm/1 "Cormorant Garamond",serif}
.bottom{margin-top:auto;text-align:center}
.verse{font:italic 600 3mm/1.3 "Cormorant Garamond",serif;color:#e3d0b6}
.ref{margin-top:1.4mm;font:600 1.7mm/1 Figtree,sans-serif;letter-spacing:.26em;color:#a8957c}
</style></head><body><div class="sheet"><div class="frame"></div><div class="safe">
${word}
<div class="rule"></div>
<p class="eye">FLORIANÓPOLIS · BRASIL</p>
<h1>Café<i>especial</i></h1>
<div class="facts">
  <div><div class="k">CAFÉ</div><div class="v">Arábica</div></div><div class="sep"></div>
  <div><div class="k">PESO</div><div class="v">250 g</div></div>
</div>
<div class="bottom">
  <div class="verse">“Temos esta esperança como âncora da alma,<br>firme e segura.”</div>
  <div class="ref">HEBREUS 6:19</div>
</div>
</div></div></body></html>`;

const b = await chromium.launch();
let p = await b.newPage({ viewport: { width: 400, height: 500 }, deviceScaleFactor: 4 });
await p.setContent(label, { waitUntil: "networkidle" });
await p.evaluate(() => document.fonts.ready);
const sticker = await p.screenshot({ clip: { x: 0, y: 0, width: 325, height: 438 }, path: new URL("../sticker/beach-coffee-sticker-cafe-especial-80x110.png", import.meta.url).pathname });

// Same bag as bag-mockup.mjs, with the new label.
const src = "data:image/png;base64," + sticker.toString("base64");
const bag = `<!doctype html><html><head><style>
html,body{margin:0;background:transparent}
.stage{width:700px;height:1120px;position:relative}
.bag{position:absolute;left:60px;top:40px;width:580px;height:1020px;border-radius:14px 14px 44px 44px;
  background:linear-gradient(90deg,#0d0d0d 0%,#1d1d1d 18%,#141414 40%,#262626 52%,#151515 66%,#1b1b1b 84%,#0a0a0a 100%);
  box-shadow:0 30px 60px rgba(0,0,0,.45)}
.seal{position:absolute;left:0;right:0;top:0;height:58px;border-radius:14px 14px 0 0;background:linear-gradient(90deg,#121212,#222 50%,#121212);border-bottom:2px solid #2c2c2c}
.hole{position:absolute;left:50%;top:92px;width:40px;height:40px;margin-left:-20px;border-radius:50%;background:#0b0b0b;border:3px solid #2a2a2a}
.label{position:absolute;left:50%;top:190px;width:360px;margin-left:-180px;border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,.5)}
</style></head><body><div class="stage"><div class="bag"><div class="seal"></div><div class="hole"></div><img class="label" src="${src}"></div></div></body></html>`;
p = await b.newPage({ viewport: { width: 700, height: 1120 }, deviceScaleFactor: 1.5 });
await p.setContent(bag);
await p.screenshot({ path: new URL("../sticker/bag-mockup-neutral-transparent.png", import.meta.url).pathname, omitBackground: true });
await b.close();
console.log("sticker + bag mockup written");
