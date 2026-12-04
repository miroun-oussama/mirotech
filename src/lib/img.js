import manifest from "../data/image-manifest.json";

export const LOGO = "/assets/mirotech-logo-transparent.webp";

// Tailles d'affichage (attribut sizes) : alignées sur les mises en page de redesign.css / extra.css.
export const SIZES = {
  gallery: "(max-width: 900px) calc(100vw - 40px), 580px",
  card: "(max-width: 900px) calc(50vw - 20px), 290px",
  thumb: "84px",
  cartRow: "70px",
  lightbox: "(max-width: 1100px) 100vw, 1100px",
  half: "(max-width: 900px) 100vw, 50vw",
};

const variantUrl = (entry, w) => `${entry.base}-${w}.${entry.hash}.webp`;

/** URL de la variante WebP la plus proche de `width` (ou du fichier d'origine si inconnu). */
export function imgSrc(src, width = 720) {
  const entry = manifest[src];
  if (!entry) return src;
  const w = entry.widths.find((x) => x >= width) ?? entry.widths[entry.widths.length - 1];
  return variantUrl(entry, w);
}

/** Attributs <img> responsives : src, srcSet, sizes, width, height (la variante choisie sert de repli). */
export function imgProps(src, sizes, { fallbackWidth = 720 } = {}) {
  const entry = manifest[src];
  if (!entry) return { src };
  return {
    src: imgSrc(src, fallbackWidth),
    srcSet: entry.widths.map((w) => `${variantUrl(entry, w)} ${w}w`).join(", "),
    sizes,
    width: entry.w,
    height: entry.h,
  };
}
