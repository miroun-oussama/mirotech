import { describe, expect, it } from "vitest";
import { products } from "../data/products";
import { productJsonLd, productMeta } from "./productMeta";

describe("SEO des fiches produit", () => {
  it("titre unique, prix issu du catalogue, description courte et image WebP de partage", () => {
    const titles = products.map((p) => productMeta(p).title);
    expect(new Set(titles).size).toBe(products.length);
    const carplay = productMeta(products.find((p) => p.id === "carplay-2in1"));
    expect(carplay.title).toBe("Adaptateur CarPlay sans fil au Maroc — 219 DH | MIROTECH");
    expect(carplay.description).toContain("paiement à la livraison");
    expect(carplay.image).toMatch(/^https:\/\/mirotech\.ma\/assets\/.+\.webp$/);
    for (const p of products) expect(productMeta(p).description.length).toBeLessThanOrEqual(200);
  });

  it("Product (une offre par version) et fil d'Ariane cohérents avec le catalogue", () => {
    const p = products.find((x) => x.id === "ai-premium");
    const [product, breadcrumb] = productJsonLd(p);
    expect(product["@type"]).toBe("Product");
    expect(product.offers.map((o) => o.price)).toEqual(p.variants.map((v) => v.price));
    expect(product.offers.every((o) => o.priceCurrency === "MAD")).toBe(true);
    expect(breadcrumb.itemListElement.at(-1).item).toBe("https://mirotech.ma/produit/ai-premium");
  });
});
