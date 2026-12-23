import { SITE } from "./format";
import { FREE_DELIVERY_MESSAGE } from "./delivery";
import { categoryLabelFor, minPrice, availableVariants, isSoldOut } from "../data/products";

export const DEFAULT_OG_IMAGE = `${SITE.url}/assets/og-mirotech-new.webp`;

/** Nom court utilisé dans le titre : ce que les clients tapent dans Google (« adaptateur carplay sans fil »). */
const SEO_NAMES = {
  "carplay-2in1": "Adaptateur CarPlay sans fil",
  "ai-premium": "AI Box Android Premium",
  "ai-standard": "AI Box Android Standard",
  "charger-5in1": "Station de charge sans fil 5-en-1",
  "smartwatch-hk10-mini": "Smartwatch HK10 mini AMOLED",
  "smartwatch-hk10-pro-max-plus": "Smartwatch HK10 PRO MAX+ AMOLED",
};

const firstSentence = (text) => text.match(/^[^.!?]+[.!?]/)?.[0] ?? text;

/** Titre, description, canonique et image d'une fiche produit (partagés par la page et le prérendu). */
export function productMeta(product) {
  const seoName = SEO_NAMES[product.id] ?? product.name;
  const soldOut = isSoldOut(product);
  const price = soldOut ? "" : `${availableVariants(product).length > 1 ? "dès " : ""}${minPrice(product)} DH`;
  const delivery = product.freeDelivery ? "Livraison gratuite." : `${FREE_DELIVERY_MESSAGE}.`;
  return {
    title: `${seoName} au Maroc — ${soldOut ? "rupture de stock" : price} | ${SITE.name}`,
    description: soldOut
      ? `${firstSentence(product.description)} Actuellement en rupture de stock.`
      : `${firstSentence(product.description)} Prix : ${price}, paiement à la livraison. ${delivery}`,
    canonical: `${SITE.url}/produit/${product.id}`,
    // Les réseaux sociaux lisent mal le WebP : on partage le jpg d'origine, toujours publié dans /assets.
    image: `${SITE.url}${product.image}`,
  };
}

/** Données structurées d'une fiche : Product (offres par version) + fil d'Ariane (visible sur la page). */
export function productJsonLd(product) {
  const url = `${SITE.url}/produit/${product.id}`;
  const description = product.details?.[0]?.text ?? product.description;
  return [
    {
      "@context": "https://schema.org",
      "@type": "Product",
      "@id": `${url}#product`,
      name: product.name,
      description,
      sku: product.id,
      category: categoryLabelFor(product),
      url,
      image: product.gallery.map((src) => `${SITE.url}${src}`),
      brand: { "@type": "Brand", name: SITE.name },
      offers: product.variants.map((v) => ({
        "@type": "Offer",
        name: v.label,
        price: v.price,
        priceCurrency: "MAD",
        availability: `https://schema.org/${v.soldOut ? "OutOfStock" : "InStock"}`,
        url,
        seller: { "@type": "Organization", name: SITE.name },
      })),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Accueil", item: `${SITE.url}/` },
        { "@type": "ListItem", position: 2, name: "Boutique", item: `${SITE.url}/#catalogue` },
        { "@type": "ListItem", position: 3, name: product.name, item: url },
      ],
    },
  ];
}
