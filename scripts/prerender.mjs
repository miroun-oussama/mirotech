// Prérendu des fiches produit : lance après `vite build`, injecte le HTML React rendu côté serveur dans
// dist/produit/<id>.html (+ titre, description, canonical, précharge de l'image LCP).
// Le client « hydrate » ce HTML (src/main.jsx) ; sans lui, dist/index.html reste le repli SPA.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "vite";

const root = process.cwd();
const dist = path.join(root, "dist");
const ssrDir = path.join(root, "dist-ssr");

await build({
  configFile: path.join(root, "vite.config.js"),
  logLevel: "warn",
  build: { ssr: "src/entry-server.jsx", outDir: ssrDir, emptyOutDir: true },
});

const server = await import(pathToFileURL(path.join(ssrDir, "entry-server.js")).href);
const template = fs.readFileSync(path.join(dist, "index.html"), "utf8");
if (!template.includes('<div id="root"></div>')) throw new Error("dist/index.html : <div id=\"root\"></div> introuvable");

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const replaceOnce = (html, re, value, label) => {
  if (!re.test(html)) throw new Error(`dist/index.html : balise introuvable (${label})`);
  return html.replace(re, () => value);
};

// Accueil (chargé à la demande) : précharge son chunk dès le HTML pour éviter la cascade index → Home.
const manifestPath = path.join(dist, ".vite", "manifest.json");
const home = Object.values(JSON.parse(fs.readFileSync(manifestPath, "utf8"))).find((c) => c.src === "src/pages/Home.jsx");
if (!home) throw new Error("manifest Vite : chunk src/pages/Home.jsx introuvable");
const homeHtml = replaceOnce(template, /<\/head>/, `  <link rel="modulepreload" crossorigin href="/${home.file}">
</head>`, "</head>");
fs.writeFileSync(path.join(dist, "index.html"), homeHtml);
const adminHtml = replaceOnce(template, /<link rel="manifest" href="\/manifest\.webmanifest">/,
  '<meta name="robots" content="noindex">\n  <link rel="manifest" href="/admin.webmanifest">', "manifest admin");
fs.writeFileSync(path.join(dist, "miro.html"), adminHtml);
fs.rmSync(path.join(dist, ".vite"), { recursive: true, force: true });

for (const page of server.pages()) {
  const app = await server.render(page.url);
  if (/<template id="B:|\$RC\(/.test(app)) throw new Error(`${page.url} : le prérendu contient des segments Suspense différés`);
  let html = template;
  html = replaceOnce(html, /<title>.*?<\/title>/s, `<title>${esc(page.title)}</title>`, "title");
  html = replaceOnce(html, /<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(page.description)}">`, "description");
  html = replaceOnce(html, /<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${esc(page.canonical)}">`, "canonical");
  html = replaceOnce(html, /<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${esc(page.title)}">`, "og:title");
  html = replaceOnce(html, /<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${esc(page.description)}">`, "og:description");
  html = replaceOnce(html, /<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${esc(page.image)}">`, "og:image");
  html = replaceOnce(html, /<meta name="twitter:image" content="[^"]*">/, `<meta name="twitter:image" content="${esc(page.image)}">`, "twitter:image");
  html = replaceOnce(html, /<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${esc(page.canonical)}">`, "og:url");
  // Image LCP découvrable dès le HTML : mêmes srcset/sizes que l'<img> de la galerie (sinon double téléchargement).
  const preload = `<link rel="preload" as="image" href="${esc(page.lcp.src)}" imagesrcset="${esc(page.lcp.srcSet)}" imagesizes="${esc(page.lcp.sizes)}" fetchpriority="high">`;
  const fontsAt = html.indexOf('<link rel="preload" href="/fonts/');
  if (fontsAt < 0) throw new Error("dist/index.html : préchargement des polices introuvable");
  html = `${html.slice(0, fontsAt)}${preload}\n  ${html.slice(fontsAt)}`;
  html = html.replace('<div id="root"></div>', () => `<div id="root">${app}</div>`);

  const out = path.join(dist, `${page.url}.html`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, html);
  console.log(`prerender ${page.url} → ${path.relative(root, out)} (${(html.length / 1024).toFixed(1)} Kio)`);
}

fs.rmSync(ssrDir, { recursive: true, force: true });
