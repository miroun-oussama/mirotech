import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import vm from "node:vm";
import { describe, expect, it, vi } from "vitest";
import { serverCatalogue } from "./catalogue";
import { products } from "./products";

const source = readFileSync(resolve(process.cwd(), "google-apps-script/Code.gs"), "utf8");
const published = { "nouveau-produit": { name: "Nouveau", variants: [{ label: "Unique", price: 123 }], freeDelivery: true } };
const reply = (code, text) => () => ({ getResponseCode: () => code, getContentText: () => text });

/** Exécute Code.gs avec des services Google simulés. */
function load(fetch, stored = {}) {
  const cache = new Map();
  const context = vm.createContext({
    console: { log: vi.fn(), warn: vi.fn(), error: vi.fn() },
    UrlFetchApp: { fetch },
    CacheService: { getScriptCache: () => ({ get: (k) => cache.get(k) ?? null, put: (k, v) => cache.set(k, v), remove: (k) => cache.delete(k) }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => stored[k] ?? null, setProperty: (k, v) => (stored[k] = v) }) },
  });
  vm.runInContext(source, context);
  return { read: () => vm.runInContext("loadCatalogue_()", context), stored };
}

describe("catalogue lu par Google Apps Script", () => {
  it("publie tous les produits du site avec prix, variantes et livraison", () => {
    const catalogue = serverCatalogue(products);
    expect(Object.keys(catalogue)).toEqual(products.map((p) => p.id));
    for (const p of products) {
      expect(catalogue[p.id].variants.map((v) => [v.label, v.price, Boolean(v.soldOut)]))
        .toEqual(p.variants.map((v) => [v.label, v.price, Boolean(v.soldOut)]));
      expect(Boolean(catalogue[p.id].freeDelivery)).toBe(Boolean(p.freeDelivery));
    }
  });

  it("accepte le catalogue publié par le site, puis le garde en copie", () => {
    const script = load(reply(200, JSON.stringify(serverCatalogue(products))));
    expect(script.read().source).toBe("site");
    expect(script.read().source).toBe("cache");
    expect(JSON.parse(script.stored.CATALOGUE_COPY)).toEqual(serverCatalogue(products));
  });

  it.each([
    ["page HTML renvoyée en 200", reply(200, "<!doctype html>")],
    ["erreur 500", reply(500, "")],
    ["prix invalide", reply(200, JSON.stringify({ a: { name: "A", variants: [{ label: "x", price: -1 }] } }))],
    ["réseau coupé", () => { throw new Error("réseau"); }],
  ])("%s : garde la dernière copie valide", (_, fetch) => {
    const result = load(fetch, { CATALOGUE_COPY: JSON.stringify(published) }).read();
    expect(result.source).toBe("dernière copie");
    expect(result.catalogue["nouveau-produit"].variants[0].price).toBe(123);
  });

  it("utilise le secours intégré tant que le site n'a jamais été lu", () => {
    const result = load(reply(404, "")).read();
    expect(result.source).toBe("secours intégré");
    expect(result.catalogue["smartwatch-hk10-mini"]).toBeTruthy();
  });
});
