// Catalogue des prix publié avec le site (dist/catalogue.json) et lu par google-apps-script/Code.gs.
// L'ordre des variantes compte : une commande désigne sa variante par son index.
export function serverCatalogue(products) {
  return Object.fromEntries(
    products.map((p) => [
      p.id,
      {
        name: p.name,
        variants: p.variants.map((v) => ({ label: v.label, price: v.price, ...(v.soldOut && { soldOut: true }) })),
        ...(p.freeDelivery && { freeDelivery: true }),
      },
    ]),
  );
}
