# MIROTECH — boutique React

Boutique d'accessoires automobiles et tech (AI Box Android, adaptateurs CarPlay / Android Auto, recharge sans fil).
Stack : React 19 · Vite · React Router · Motion (animations) · Lucide (icônes) · Embla (galerie tactile) · Tailwind v4 (utilitaires seuls, hero) · Vitest + Testing Library. Les commandes sont traitées par Google Apps Script et enregistrées dans Google Sheets.

## Commandes
```bash
npm install        # installer les dépendances
npm run dev        # serveur de développement (http://localhost:5173)
npm run build      # build de production dans dist/
npm run preview    # prévisualiser le build
npm test           # tests unitaires et composants
```

## Structure
- `src/data/products.js` — catalogue côté site (produits, variantes, prix, mentions de compatibilité, catégories). Pour un changement de prix ou de disponibilité, synchroniser aussi le bloc `CATALOGUE` de `google-apps-script/Code.gs` ; le serveur recalcule toujours le total et ne fait pas confiance au navigateur.
- `src/lib/` — logique pure et testée : panier (`cart.js`), message WhatsApp (`whatsapp.js`), formats/constantes (`format.js`).
- `src/context/CartContext.jsx` — état du panier (persisté dans `localStorage`, synchronisé entre onglets).
- `src/pages/` — accueil, fiche produit (`/produit/:id`, galerie + choix de version), 404.
- `src/components/` — en-tête, pied de page, tiroir panier, formulaire de commande, carte produit.
- `src/styles.css` (design d’origine) + `src/extra.css` (accessibilité, page produit) + `src/redesign.css` (refonte visuelle) + `src/tailwind.css` (utilitaires Tailwind sans reset, utilisés par `MirotechHero.jsx`). Accent : vert néon `#c4f000`, aligné sur le logo.
- `google-apps-script/` — `Code.gs` (backend Google Sheets, notification e-mail, confirmation WhatsApp/Kapso et Meta Conversions API) et guide d'installation. Le catalogue serveur doit rester synchronisé avec `src/data/products.js`.
- `public/` — images, favicon, `robots.txt`, `sitemap.xml`, `_redirects`, `_headers` (en-têtes de sécurité et de cache Netlify/Cloudflare ; `vercel.json` pour Vercel : CSP limitée à script.google.com).
- `legacy/` — ancienne version statique (HTML/JS/CSS), conservée pour référence.

## Fonctionnalités
- Filtres par catégorie (dans l'URL : `/?categorie=auto`), fiches produit avec galerie, panier avec quantités, sous-total, persistance.
- Commande : bouton **Commander maintenant** (fiche produit) ou **Commander** (panier) → formulaire avec récapitulatif → la commande est enregistrée dans un **Google Sheet** (paiement à la livraison, COD). Le serveur recalcule les prix par variante, quantité et livraison, puis renvoie le total confirmé au site.
- À chaque nouvelle commande, Apps Script peut envoyer un e-mail à l'adresse `NOTIFY_EMAIL` et un modèle WhatsApp via Kapso avec le numéro de commande et le total réel. Les boutons WhatsApp permettent de confirmer ou d'annuler.
- Le Pixel navigateur et Meta Conversions API envoient `PageView`, `ViewContent`, `AddToCart` et `InitiateCheckout` avec un identifiant partagé pour déduplication ; `Purchase` reste réservé aux commandes réellement **Livrées**.
- **Page admin** `/miro` protégée par mot de passe : liste, recherche, statuts et bouton WhatsApp vers le client. Configuration : `google-apps-script/INSTALLATION.md`.
- Accessibilité : lien d'évitement, focus visible, fenêtres avec Échap + focus piégé, panier fermé non focusable.
- SEO : titre/description/canonique par page, JSON-LD `Product`, sitemap, robots.txt.

## Performance
- `npm run build` = `vite build` + `scripts/prerender.mjs` : les 4 fiches produit sont **prérendues** (`dist/produit/<id>.html`, HTML React + titre/canonique + préchargement de l'image LCP) puis **hydratées** par le client. `dist/index.html` reste le repli SPA (accueil, suivi, admin, 404).
- Images : `node scripts/optimize-images.mjs` génère `public/img/*.webp` (variantes 168 → 1080 px, noms hachés) et `src/data/image-manifest.json`, lus par `src/lib/img.js` (`srcSet`, `sizes`, `width`, `height`). À relancer après l'ajout ou le remplacement d'une photo `public/assets/*.jpg|png`.
- Polices DM Sans / Manrope : WOFF2 locaux dans `public/fonts` (plus de requête Google Fonts).
- Meta Pixel : le stub `fbq` est inline et charge `fbevents.js` à la première interaction ou ~3 s après le chargement. Le routeur et les actions produit émettent les événements navigateur + CAPI avec le même `eventID` / `event_id` pour déduplication.
- Code splitting : accueil, suivi, admin, panier et checkout sont chargés à la demande (`src/App.jsx`). Cache : `public/_headers` (`/static`, `/img`, `/fonts` immutables).
- Sous Windows, lancer les tests depuis PowerShell/cmd (`C:\…`) : depuis Git Bash (`/c/…`), vitest échoue (« failed to find the runner »).

## Déploiement — important
Les pages produit utilisent de vraies URLs (`/produit/...`). L'hébergeur doit renvoyer `index.html` pour toute URL inconnue (« SPA fallback »), sinon un rafraîchissement sur une fiche produit donne une 404 :
- Netlify / Cloudflare Pages : `public/_redirects` est déjà fourni.
- Vercel : `vercel.json` est déjà fourni.
- Autre hébergeur statique (nginx, Railway…) : configurer la règle équivalente (`try_files $uri /index.html`).

## À confirmer avant mise en ligne
- Frais et délais de livraison, retours et garantie.
- Compatibilité exacte de chaque modèle de voiture et des appareils de recharge.
- Le paiement est à la livraison ; il n'y a pas de paiement en ligne dans le site.
- Domaine canonique prévu : `https://mirotech.ma` (dans `src/lib/format.js`, `index.html`, `public/sitemap.xml`, `public/robots.txt`). À ajuster si différent.
- La vidéo hero demandée initialement n'a pas été générée ; l'image fournie sert de visuel hero.
