// Product shot of the Beach Coffee Co. T-shirt, drawn in code (no AI): front and back side by side on an
// invisible "ghost mannequin" (filled, with volume and soft folds), dark cotton with the beige prints
// (front: ../shirt/front-bege.svg on the left chest; back: ../shirt/back3-cream.png under the collar),
// seamless warm-grey studio background and soft contact shadows.
// Out (../shirt/): product-<color>.png (16:9, 3200 × 1800) and product-<color>-card.png (4:5, for the site's shop).
// Run: cd design/templates && NODE_PATH=$(npm root -g) node shirt-product.mjs
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const COLORS = {
  espresso: { base: "#2b1f18", light: "#5a4536", dark: "#0e0906", inside: "#0a0705" },
  verde: { base: "#16302a", light: "#2c4c43", dark: "#08130f", inside: "#050c0a" },
};
const shirtDir = new URL("../shirt/", import.meta.url);
const frontSvg = readFileSync(new URL("front-bege.svg", shirtDir), "utf8");
const frontInner = frontSvg.replace(/^<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");
const backPng = "data:image/png;base64," + readFileSync(new URL("back3-cream.png", shirtDir)).toString("base64");

// One shirt, centred on x = 0, collar at y = 0, hem at about y = 770. Sleeves drop outward as on a mannequin.
const OUTLINE = (neckDepth) => `M-96,0 Q0,${neckDepth} 96,0 L214,36 C262,52 304,128 338,232 L258,292 C240,252 222,226 203,212
  C212,380 200,580 208,766 Q0,786 -208,766 C-200,580 -212,380 -203,212 C-222,226 -240,252 -258,292 L-338,232 C-304,128 -262,52 -214,36 Z`;

function shirt(id, c, view) {
  const front = view === "front";
  const neck = front ? 64 : 20;
  const body = OUTLINE(neck);
  return `
  <defs>
    <clipPath id="${id}-clip"><path d="${body}"/></clipPath>
    <linearGradient id="${id}-volume" x1="0" x2="1">
      <stop offset="0" stop-color="${c.dark}" stop-opacity=".9"/><stop offset=".22" stop-color="${c.dark}" stop-opacity=".25"/>
      <stop offset=".5" stop-color="#fff" stop-opacity=".02"/><stop offset=".78" stop-color="${c.dark}" stop-opacity=".25"/>
      <stop offset="1" stop-color="${c.dark}" stop-opacity=".95"/>
    </linearGradient>
    <radialGradient id="${id}-key" cx=".42" cy=".22" r=".55">
      <stop offset="0" stop-color="${c.light}" stop-opacity=".55"/><stop offset="1" stop-color="${c.light}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="${id}-fall" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity=".05"/><stop offset=".7" stop-color="#000" stop-opacity="0"/>
      <stop offset="1" stop-color="#000" stop-opacity=".35"/>
    </linearGradient>
  </defs>
  <ellipse cx="0" cy="792" rx="250" ry="20" fill="#3b3028" opacity=".38" filter="url(#soft)"/>
  <ellipse cx="0" cy="786" rx="200" ry="8" fill="#241c16" opacity=".45" filter="url(#tight)"/>
  ${front ? `<path d="M-96,0 Q0,${neck} 96,0 Q0,-26 -96,0Z" fill="${c.inside}"/>
  <path d="M-80,6 Q0,-12 80,6" fill="none" stroke="${c.base}" stroke-width="10" opacity=".55"/>` : ""}
  <path d="${body}" fill="${c.base}"/>
  <g clip-path="url(#${id}-clip)">
    <rect x="-360" y="-40" width="720" height="840" fill="url(#${id}-key)"/>
    <rect x="-360" y="-40" width="720" height="840" fill="url(#${id}-volume)"/>
    <rect x="-360" y="-40" width="720" height="840" fill="url(#${id}-fall)"/>
    <!-- roundness: the cloth darkens toward its edges, like a filled torso -->
    <path d="${body}" fill="#000" opacity=".8" filter="url(#inner)"/>
    <!-- folds: soft creases from the underarms and sleeves, gentle drape toward the hem -->
    <g filter="url(#fold)" fill="none" stroke-linecap="round">
      <path d="M-196,232 C-160,268 -128,290 -92,304" stroke="${c.dark}" stroke-width="13" opacity=".4"/>
      <path d="M-188,252 C-154,284 -124,304 -90,318" stroke="${c.light}" stroke-width="6" opacity=".18"/>
      <path d="M196,232 C160,268 128,290 92,304" stroke="${c.dark}" stroke-width="13" opacity=".4"/>
      <path d="M188,252 C154,284 124,304 90,318" stroke="${c.light}" stroke-width="6" opacity=".14"/>
      <path d="M-232,120 C-246,170 -262,214 -280,258" stroke="${c.dark}" stroke-width="12" opacity=".3"/>
      <path d="M232,120 C246,170 262,214 280,258" stroke="${c.dark}" stroke-width="12" opacity=".35"/>
      <path d="M-128,600 C-124,660 -118,716 -114,772" stroke="${c.dark}" stroke-width="12" opacity=".28"/>
      <path d="M-112,610 C-108,666 -102,720 -98,772" stroke="${c.light}" stroke-width="5" opacity=".12"/>
      <path d="M96,560 C102,630 106,700 108,772" stroke="${c.dark}" stroke-width="12" opacity=".25"/>
    </g>
    <!-- seams and stitching -->
    <g fill="none" stroke="${c.dark}" stroke-width="1.8" opacity=".45">
      <path d="M96,0 L214,36"/><path d="M-96,0 L-214,36"/>
      <path d="M214,36 C206,110 200,160 203,212"/><path d="M-214,36 C-206,110 -200,160 -203,212"/>
    </g>
    <g fill="none" stroke="${c.light}" stroke-width="1.6" stroke-dasharray="5 4" opacity=".55">
      <path d="M-210,744 Q0,764 210,744"/><path d="M-210,752 Q0,772 210,752"/>
      <path d="M-322,246 L-268,282"/><path d="M322,246 L268,282"/>
    </g>
    <!-- print -->
    ${front
      ? `<svg x="78" y="128" width="112" height="46" viewBox="-74 828 3236 1318" opacity=".93">${frontInner}</svg>`
      : `<image href="${backPng}" x="-150" y="96" width="300" height="93" opacity=".93"/>`}
    <!-- cotton texture over cloth and ink -->
    <rect x="-360" y="-40" width="720" height="840" filter="url(#knit)" opacity=".38" style="mix-blend-mode:multiply"/>
    <rect x="-360" y="-40" width="720" height="840" filter="url(#knit2)" opacity=".07" style="mix-blend-mode:screen"/>
  </g>
  <!-- rib collar -->
  <path d="M-96,0 Q0,${neck} 96,0" fill="none" stroke="${c.base}" stroke-width="17"/>
  <path d="M-96,0 Q0,${neck} 96,0" fill="none" stroke="${c.light}" stroke-width="17" opacity=".22" stroke-dasharray="1.4 2.2"/>
  <path d="M-102,6 Q0,${neck + 10} 102,6" fill="none" stroke="${c.dark}" stroke-width="2" opacity=".8"/>`;
}

function scene(color, w, h, layout) {
  const c = COLORS[color];
  const shirts = layout === "wide"
    ? `<g transform="translate(${w * 0.28},${h * 0.13}) scale(${h / 1080})">${shirt("f", c, "front")}</g>
       <g transform="translate(${w * 0.72},${h * 0.13}) scale(${h / 1080})">${shirt("b", c, "back")}</g>`
    : `<g transform="translate(${w * 0.63},${h * 0.1}) scale(${w / 1140})">${shirt("b", c, "back")}</g>
       <g transform="translate(${w * 0.39},${h * 0.255}) scale(${w / 1020})">${shirt("f", c, "front")}</g>`;
  return `<!doctype html><html><head><style>html,body{margin:0}</style></head><body>
  <svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    <defs>
      <radialGradient id="bg" cx=".5" cy=".42" r=".75"><stop offset="0" stop-color="#ece8e2"/><stop offset=".7" stop-color="#e0dad2"/><stop offset="1" stop-color="#d2cbc2"/></radialGradient>
      <filter id="soft" x="-50%" y="-200%" width="200%" height="500%"><feGaussianBlur stdDeviation="16"/></filter>
      <filter id="tight" x="-50%" y="-200%" width="200%" height="500%"><feGaussianBlur stdDeviation="5"/></filter>
      <filter id="fold" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="11"/></filter>
      <filter id="inner" x="-10%" y="-10%" width="120%" height="120%">
        <feGaussianBlur in="SourceAlpha" stdDeviation="30" result="b"/>
        <feComposite in="SourceAlpha" in2="b" operator="arithmetic" k2="1" k3="-1" result="ring"/>
        <feFlood flood-color="#000"/><feComposite in2="ring" operator="in"/>
      </filter>
      <filter id="knit" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="1.1 2.4" numOctaves="2" seed="7"/>
        <feColorMatrix values="0 0 0 0 .55  0 0 0 0 .55  0 0 0 0 .55  0 0 0 1 0"/>
      </filter>
      <filter id="knit2" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="1" seed="3"/>
        <feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .6 -.25"/>
      </filter>
    </defs>
    <rect width="${w}" height="${h}" fill="url(#bg)"/>
    ${shirts}
  </svg></body></html>`;
}

const b = await chromium.launch();
for (const color of Object.keys(COLORS)) {
  for (const [suffix, w, h, layout] of [["", 1600, 900, "wide"], ["-card", 800, 1000, "card"]]) {
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
    await p.setContent(scene(color, w, h, layout));
    await p.screenshot({ path: new URL(`product-${color}${suffix}.png`, shirtDir).pathname });
    await p.close();
  }
}
await b.close();
console.log("design/shirt/product-*.png written");
