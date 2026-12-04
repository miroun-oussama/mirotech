import { describe, expect, it } from "vitest";
import { SIZES, imgProps, imgSrc } from "./img";

describe("images responsives", () => {
  it("génère src, srcSet, sizes, width et height pour une image du manifest", () => {
    const p = imgProps("/assets/adaptateur-carplay-01.webp", SIZES.gallery);
    expect(p.src).toMatch(/^\/img\/adaptateur-carplay-01-720\.[0-9a-f]{8}\.webp$/);
    expect(p.srcSet).toContain("168w");
    expect(p.srcSet).toContain("1080w");
    expect(p.sizes).toBe(SIZES.gallery);
    expect([p.width, p.height]).toEqual([1080, 1080]);
  });

  it("choisit la variante demandée, sinon la plus grande", () => {
    expect(imgSrc("/assets/adaptateur-carplay-01.webp", 168)).toMatch(/-168\./);
    expect(imgSrc("/assets/adaptateur-carplay-01.webp", 5000)).toMatch(/-1080\./);
  });

  it("laisse intacte une image inconnue du manifest", () => {
    expect(imgProps("/assets/inconnue.jpg", "100vw")).toEqual({ src: "/assets/inconnue.jpg" });
    expect(imgSrc("/assets/inconnue.jpg")).toBe("/assets/inconnue.jpg");
  });
});
