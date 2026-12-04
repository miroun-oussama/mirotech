// Génère les variantes WebP responsives (public/img) et src/data/image-manifest.json.
// Sources : assets-src/catalog et assets-src/site. Sorties :
//   public/img/<nom>-<largeur>.<hash>.webp   variantes pour srcset (cache immutable, cf. public/_headers)
//   public/assets/<nom>.webp                 images du catalogue et de partage
// Usage : node scripts/optimize-images.mjs
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import sharp from "sharp";

const SRC = "assets-src/catalog";
const PUBLIC_ASSETS = "public/assets";
const OUT = "public/img";
const WIDTHS = [168, 360, 540, 720, 1080];
const LOGO_WIDTHS = [270, 420, 840];
const files = fs.readdirSync(SRC).filter((file) => /\.jpe?g$/i.test(file));
const inputs = files.map((file) => path.join(SRC, file));
inputs.push(path.join(PUBLIC_ASSETS, "mirotech-logo-transparent.png"));

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const manifest = {};

for (const input of inputs) {
  const name = path.parse(input).name;
  const { width: w, height: h } = await sharp(input).metadata();
  const isLogo = name.includes("logo");
  const candidates = isLogo ? LOGO_WIDTHS : WIDTHS;
  const widths = [...new Set(candidates.filter((x) => x < w).concat(candidates.some((x) => x >= w) ? [w] : []))].sort((a, b) => a - b);
  const hash = crypto.createHash("sha1").update(fs.readFileSync(input)).digest("hex").slice(0, 8);
  const options = isLogo ? { quality: 82, alphaQuality: 85, effort: 6 } : { quality: 78, effort: 6 };
  for (const width of widths) {
    await sharp(input).resize({ width, withoutEnlargement: true }).webp(options).toFile(path.join(OUT, `${name}-${width}.${hash}.webp`));
  }
  if (!isLogo) {
    fs.copyFileSync(path.join(OUT, `${name}-${widths.at(-1)}.${hash}.webp`), path.join(PUBLIC_ASSETS, `${name}.webp`));
  }
  manifest[`/assets/${name}.webp`] = { w, h, widths, base: `/img/${name}`, hash };
}
await sharp("assets-src/site/og-mirotech-new.jpg")
  .webp({ quality: 88 })
  .toFile(path.join(PUBLIC_ASSETS, "og-mirotech-new.webp"));

fs.writeFileSync("src/data/image-manifest.json", JSON.stringify(manifest, null, 1) + "\n");
console.log(`${inputs.length} images → ${fs.readdirSync(OUT).length} variantes`);
