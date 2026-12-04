import { SITE } from "./format";

/** Titre, description et URL canonique d'une fiche produit (partagés par la page et le prérendu). */
export function productMeta(product) {
  return {
    title: `${product.name} — MIROTECH`,
    description: product.description,
    canonical: `${SITE.url}/produit/${product.id}`,
  };
}
