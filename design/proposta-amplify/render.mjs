// Proposta Amplify: gera a prévia (preview.html, abre direto no navegador) e o PDF 1920 × 1080
// (proposta-amplify.pdf) a partir de deck.json + slides/*.html, no formato do artifact de Slides.
// x-icon e x-shape são elementos do editor de Slides; aqui viram SVG e div. As notas de orador (<aside>)
// aparecem embaixo de cada slide na prévia e ficam fora do PDF.
// Rodar: cd design/proposta-amplify && NODE_PATH=$(npm root -g) node render.mjs [pasta-para-pngs]
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const deck = JSON.parse(readFileSync(here + "deck.json", "utf8"));
const ICONS = {
  Check: '<path d="M20 6 9 17l-5-5"/>',
  Clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  Chat: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  Users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  Star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
};

function slideHtml(id) {
  return readFileSync(`${here}slides/${id}.html`, "utf8")
    .replace(/<x-icon name="(\w+)" style="([^"]*)"><\/x-icon>/g, (_, name, style) =>
      `<svg viewBox="0 0 24 24" style="${style};flex:none;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round">${ICONS[name] || ""}</svg>`)
    .replace(/<x-shape kind="line" style="([^"]*)"><\/x-shape>/g, (_, style) => `<div style="${style}"></div>`);
}

const fonts = Object.values(deck.faces).map(f => `<link rel="stylesheet" href="${f.href}">`).join("");
const base = `* { margin: 0; box-sizing: border-box; }
section { width: 1920px; height: 1080px; position: relative; overflow: hidden; }
ul, ol { padding-left: 34px; }`;
const slides = deck.order.map(slideHtml);

// Prévia para o navegador: cada slide encolhido para caber na janela, com a nota de orador embaixo.
const preview = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${deck.title}</title>${fonts}<style>
${base}
body { background: #1a2219; padding: 32px 0 64px; font-family: 'Nunito Sans', sans-serif; }
.wrap { width: min(1200px, 94vw); margin: 0 auto 40px; }
.frame { width: 100%; aspect-ratio: 16 / 9; overflow: hidden; border-radius: 8px; box-shadow: 0 8px 30px #0006; }
.frame > section { transform-origin: 0 0; }
.frame aside { display: none; }
.note { margin-top: 10px; color: #b9c2b4; font-size: 15px; line-height: 1.5; }
.note b { color: #d4ae63; letter-spacing: 2px; font-size: 12px; }
</style></head><body>
${slides.map((s, i) => {
  const note = (s.match(/<aside>([\s\S]*?)<\/aside>/) || [])[1] || "";
  return `<div class="wrap"><div class="frame">${s}</div><p class="note"><b>SLIDE ${i + 1} · NOTA DE ORADOR</b><br>${note}</p></div>`;
}).join("\n")}
<script>
function fit() { document.querySelectorAll('.frame').forEach(f => { f.firstElementChild.style.transform = 'scale(' + f.clientWidth / 1920 + ')'; }); }
addEventListener('resize', fit); fit();
</script></body></html>`;
writeFileSync(here + "preview.html", preview);

// No PDF a página é montada com setContent, sem pasta base: as fotos de img/ vão embutidas.
const data = f => `data:image/jpeg;base64,${readFileSync(here + f).toString("base64")}`;
const inline = html => html
  .replace(/src="(img\/[^"]+)"/g, (_, f) => `src="${data(f)}"`)
  .replace(/url\((img\/[^)]+)\)/g, (_, f) => `url(${data(f)})`);
const pdfHtml = `<!doctype html><html><head><meta charset="utf-8">${fonts}<style>
@page { size: 1920px 1080px; margin: 0; }
${base}
section { break-after: page; } aside { display: none; }
</style></head><body>${inline(slides.join("\n"))}</body></html>`;

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
await p.setContent(pdfHtml, { waitUntil: "networkidle" });
await p.evaluate(() => document.fonts.ready);
await p.pdf({ path: here + "proposta-amplify.pdf", preferCSSPageSize: true, printBackground: true });
const shots = process.argv[2];
if (shots) {
  const sections = await p.$$("section");
  for (const [i, s] of sections.entries()) await s.screenshot({ path: `${shots}/slide-${i + 1}.png` });
}
await b.close();
console.log("gerou preview.html e proposta-amplify.pdf,", deck.order.length, "slides");
