// Génère les variantes WebP responsives (public/img) et src/data/image-manifest.json.
// Sources : public/assets/<nom>.jpg|png (jamais modifiées). Sorties :
//   public/img/<nom>-<largeur>.<hash>.webp   variantes pour srcset (cache immutable, cf. public/_headers)
//   public/assets/<nom>.webp                 version pleine résolution (chemin utilisé par le catalogue / JSON-LD)
// Usage : node scripts/optimize-images.mjs
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import sharp from "sharp";

const SRC = "public/assets";
const OUT = "public/img";
const WIDTHS = [168, 360, 540, 720, 1080];
const LOGO_WIDTHS = [270, 420, 840];
// Les visuels déjà en WebP (héros, catégories) et les images Open Graph (jpg exigé par les réseaux sociaux) restent tels quels.
const files = fs.readdirSync(SRC).filter((f) => /\.(jpe?g|png)$/i.test(f) && !f.startsWith("og-") && !f.startsWith("hero-"));

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const manifest = {};

for (const file of files) {
  const name = path.parse(file).name;
  const input = path.join(SRC, file);
  const { width: w, height: h } = await sharp(input).metadata();
  const isLogo = name.includes("logo");
  const candidates = isLogo ? LOGO_WIDTHS : WIDTHS;
  const widths = [...new Set(candidates.filter((x) => x < w).concat(candidates.some((x) => x >= w) ? [w] : []))].sort((a, b) => a - b);
  const hash = crypto.createHash("sha1").update(fs.readFileSync(input)).digest("hex").slice(0, 8);
  const options = isLogo ? { quality: 82, alphaQuality: 85, effort: 6 } : { quality: 78, effort: 6 };
  for (const width of widths) {
    await sharp(input).resize({ width, withoutEnlargement: true }).webp(options).toFile(path.join(OUT, `${name}-${width}.${hash}.webp`));
  }
  fs.copyFileSync(path.join(OUT, `${name}-${widths.at(-1)}.${hash}.webp`), path.join(SRC, `${name}.webp`));
  manifest[`/assets/${name}.webp`] = { w, h, widths, base: `/img/${name}`, hash };
}
fs.writeFileSync("src/data/image-manifest.json", JSON.stringify(manifest, null, 1) + "\n");
console.log(`${files.length} images → ${fs.readdirSync(OUT).length} variantes`);
