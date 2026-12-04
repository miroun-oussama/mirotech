// Point d'entrée du prérendu (scripts/prerender.mjs) : jamais chargé par le navigateur.
import { prerender } from "react-dom/static";
import { StaticRouter } from "react-router-dom";
import App from "./App";
import { products } from "./data/products";
import { SIZES, imgProps } from "./lib/img";
import { productMeta } from "./lib/productMeta";

/** Pages à prérendre : une par fiche produit (la photo de départ de la galerie est l'image LCP). */
export function pages() {
  return products.map((p) => ({
    url: `/produit/${p.id}`,
    ...productMeta(p),
    lcp: imgProps(p.gallery[Math.max(0, p.gallery.indexOf(p.image))], SIZES.gallery),
  }));
}

export async function render(url) {
  const { prelude } = await prerender(
    <StaticRouter location={url}>
      <App />
    </StaticRouter>,
  );
  return new Response(prelude).text();
}
