import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { products } from "./products";

const appsScript = readFileSync(
  fileURLToPath(new URL("../../google-apps-script/Code.gs", import.meta.url)),
  "utf8",
);
const catalogueStart = appsScript.indexOf("// CATALOGUE-START");
const catalogueEnd = appsScript.indexOf("// CATALOGUE-END", catalogueStart);

if (catalogueStart < 0 || catalogueEnd < 0) {
  throw new Error("Le catalogue serveur est introuvable dans google-apps-script/Code.gs.");
}

const catalogueSource = appsScript.slice(catalogueStart, catalogueEnd);

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

describe("catalogue des prix côté site et côté serveur", () => {
  it("garde les prix, les variantes épuisées et la livraison gratuite synchronisés", () => {
    for (const product of products) {
      const match = catalogueSource.match(
        new RegExp(
          `"${escapeRegExp(product.id)}":\\s*\\{([\\s\\S]*?)\\n  \\}(?:,|\\n)`,
        ),
      );

      expect(match, `Produit manquant côté serveur : ${product.id}`).toBeTruthy();

      const serverVariants = Array.from(
        match[1].matchAll(
          /\{\s*"label":\s*"([^"]+)",\s*"price":\s*(\d+)(?:,\s*"soldOut":\s*(true|false))?\s*\}/g,
        ),
        ([, label, price, soldOut]) => ({
          label,
          price: Number(price),
          soldOut: soldOut === "true",
        }),
      );

      expect(serverVariants, `Variantes désynchronisées : ${product.id}`).toEqual(
        product.variants.map((variant) => ({
          label: variant.label,
          price: variant.price,
          soldOut: Boolean(variant.soldOut),
        })),
      );

      expect(match[1].includes('"freeDelivery": true')).toBe(Boolean(product.freeDelivery));
    }
  });
});
