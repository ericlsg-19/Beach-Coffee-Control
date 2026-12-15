// Makes the site's images (WebP) into public/site/, served by the worker at /site/<name>.webp.
// hero.webp is the picture the bot already serves at /eventos, decoded from its module, so it isn't stored
// twice. The others come from design/ (the bag is the neutral one, not the Island DAO edition of /web3). Run by `npm run dev` and `npm run build`.
import sharp from "sharp";
import { mkdirSync, writeFileSync } from "node:fs";
import { EVENTS_HERO_WEBP } from "../../telegram-bot/src/eventshero.js";

const root = new URL("../../", import.meta.url);
const out = new URL("../public/site/", import.meta.url);
mkdirSync(out, { recursive: true });
const cup = new URL("design/facebook/photo-cup.jpg", root).pathname; // 2048 × 1152

writeFileSync(new URL("hero.webp", out), Buffer.from(EVENTS_HERO_WEBP, "base64"));
await sharp(new URL("design/sticker/bag-mockup-neutral-transparent.png", root).pathname)
  .resize({ width: 600 }).webp({ quality: 80, alphaQuality: 90 }).toFile(new URL("bag.webp", out).pathname);

// Crops of the cup photo: the phone hero (portrait) and the three cards of "Do grão à xícara".
const crops = {
  "hero-m": { left: 1060, top: 230, width: 740, height: 880, resize: 740 },
  "step-1": { left: 720, top: 352, width: 640, height: 800, resize: 640 },
  "step-2": { left: 1050, top: 230, width: 720, height: 900, resize: 640 },
  "step-3": { left: 1328, top: 0, width: 720, height: 900, resize: 640 },
};
for (const [name, c] of Object.entries(crops)) {
  await sharp(cup).extract({ left: c.left, top: c.top, width: c.width, height: c.height })
    .resize({ width: c.resize }).webp({ quality: 70 }).toFile(new URL(`${name}.webp`, out).pathname);
}

// The T-shirt mockup (front and back), without the labels under it.
await sharp(new URL("design/shirt/mockup-final.svg", root).pathname, { density: 144 })
  .extract({ left: 0, top: 0, width: 1800, height: 1060 })
  .resize({ width: 1000 }).webp({ quality: 78 }).toFile(new URL("shirt.webp", out).pathname);

console.log("public/site: hero, hero-m, step-1..3, bag, shirt");
