// Point d'entrée du prérendu (scripts/prerender.mjs) : jamais chargé par le navigateur.
import { prerender } from "react-dom/static";
import { StaticRouter } from "react-router-dom";
import App from "./App";
import { serverCatalogue } from "./data/catalogue";
import { products } from "./data/products";
import { SIZES, imgProps, imgSrc } from "./lib/img";
import { productMeta } from "./lib/productMeta";

/** Pages à prérendre : une par fiche produit (la photo de départ de la galerie est l'image LCP). */
export function pages() {
  return products.map((p) => ({
    url: `/produit/${p.id}`,
    ...productMeta(p),
    lcp: imgProps(p.gallery[Math.max(0, p.gallery.indexOf(p.image))], SIZES.gallery),
  }));
}

export const catalogue = () => serverCatalogue(products);

export function offlineProducts() {
  return products.map(({ name, description, image, variants }) => ({
    name,
    description,
    image: imgSrc(image, 360),
    variants,
  }));
}

export async function render(url) {
  const { prelude } = await prerender(
    <StaticRouter location={url}>
      <App />
    </StaticRouter>,
    // Sans cela, React « externalise » les gros blocs Suspense (> ~12 Kio) dans un segment caché déplacé par un script :
    // le contenu n'est alors visible qu'après exécution de ce script (LCP retardé, décalage de mise en page).
    { progressiveChunkSize: Number.MAX_SAFE_INTEGER },
  );
  return new Response(prelude).text();
}
