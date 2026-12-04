import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import sharp from "sharp";

const SRC = "assets-src/catalog";
const PUBLIC_ASSETS = "public/assets";
const OUT = path.join(PUBLIC_ASSETS, "img");
const WIDTHS = [168, 360, 540, 720, 1080];
const LOGO_WIDTHS = [270, 420, 840];

fs.mkdirSync(OUT, { recursive: true });
const manifest = {};
const files = fs.readdirSync(SRC).filter((file) => /\.(jpe?g|png)$/i.test(file));

for (const file of files) {
  const name = path.parse(file).name;
  const input = path.join(SRC, file);
  const { width: w, height: h } = await sharp(input).metadata();
  const isLogo = name === "mirotech-logo-transparent";
  const candidates = isLogo ? LOGO_WIDTHS : WIDTHS;
  const widths = [...new Set(candidates.map((width) => Math.min(width, w)))];
  const hash = crypto.createHash("sha1").update(fs.readFileSync(input)).digest("hex").slice(0, 8);
  const options = isLogo ? { quality: 82, alphaQuality: 85, effort: 6 } : { quality: 78, effort: 6 };

  for (const width of widths) {
    await sharp(input).resize({ width }).webp(options).toFile(path.join(OUT, `${name}-${width}.${hash}.webp`));
  }

  const largest = widths[widths.length - 1];
  fs.copyFileSync(path.join(OUT, `${name}-${largest}.${hash}.webp`), path.join(PUBLIC_ASSETS, `${name}.webp`));
  manifest[`/assets/${name}.webp`] = { w, h, widths, base: `/img/${name}`, hash };
}

for (const file of fs.readdirSync("assets-src/site").filter((file) => /\.(jpe?g|png)$/i.test(file))) {
  const output = file.endsWith(".png") ? "public" : PUBLIC_ASSETS;
  await sharp(path.join("assets-src/site", file))
    .webp(file.endsWith(".png") ? { lossless: true } : { quality: 88 })
    .toFile(path.join(output, `${path.parse(file).name}.webp`));
}

fs.writeFileSync("src/data/image-manifest.json", JSON.stringify(manifest, null, 1) + "\n");
