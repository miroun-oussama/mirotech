/**
 * MIROTECH — Réception des commandes dans Google Sheets + consultation protégée par mot de passe.
 *
 * À coller dans Extensions > Apps Script du Google Sheet des commandes.
 * Voir INSTALLATION.md. Le mot de passe admin n'est JAMAIS écrit ici :
 * il se règle dans Paramètres du projet > Propriétés du script > ADMIN_PASSWORD (6 caractères minimum).
 *
 * @OnlyCurrentDoc
 */

const SHEET_NAME = "Commandes";
const HEADERS = ["Date", "N° commande", "Nom et prénom", "Téléphone", "Ville et adresse", "Articles", "Total (DH)", "Paiement", "Statut", "Meta fbp", "Meta fbc", "User Agent", "Meta Purchase Status", "WhatsApp Token Confirm", "WhatsApp Token Cancel", "WhatsApp Status", "WhatsApp Message ID"];
const COLUMN_FORMATS = ["@", "@", "@", "@", "@", "@", "0", "@", "@", "@", "@", "@", "@", "@", "@", "@", "@"]; // texte partout (garde le 0 du téléphone), nombre pour le total
const STATUS_NEW = "Nouvelle";
const STATUS_COLORS = new Map([
  [STATUS_NEW, "#fce8b2"],
  ["En attente", "#e8def8"],
  ["Confirmée", "#d2e3fc"],
  ["Livrée", "#ceead6"],
  ["Annulée", "#fce8e6"],
]);
const TIMEZONE = "Africa/Casablanca";
const MAX_LIST_ROWS = 500;
const MIN_ADMIN_PASSWORD = 6; // mot de passe court accepté : le blocage après échecs ci-dessous compense
const MAX_FAILED_LOGINS = 5; // 5 mots de passe faux de suite...
const LOCK_MINUTES = 15; // ...et la connexion admin est bloquée 15 minutes
const SESSION_SECONDS = 1800; // la session admin dure 30 minutes
const MAX_ORDERS_PER_WINDOW = 30; // plafond global anti-spam
const WINDOW_SECONDS = 600;
const MAX_TOTAL_QTY = 99;

// Prix officiels : le serveur recalcule le total, il ne fait jamais confiance au prix envoyé par le navigateur.
// Ils viennent de catalogue.json, généré par le site à partir de src/data/products.js : un nouveau produit
// ou un nouveau prix se publie avec le site, SANS modifier ce script.
// Le bloc ci-dessous n'est qu'un secours, utilisé si le site n'a encore jamais pu être lu : ne pas le tenir à jour.
// CATALOGUE-SECOURS-START
const FALLBACK_CATALOGUE = {
  "ai-premium": {
    "name": "AI Box Android — Série Premium",
    "variants": [
      { "label": "2 Go RAM / 16 Go", "price": 590, "soldOut": true },
      { "label": "2 Go RAM / 32 Go", "price": 750, "soldOut": true },
      { "label": "4 Go RAM / 64 Go", "price": 990, "soldOut": true }
    ]
  },
  "ai-standard": {
    "name": "AI Box Android — Série Standard",
    "variants": [
      { "label": "2 Go RAM / 16 Go", "price": 499 },
      { "label": "2 Go RAM / 32 Go", "price": 650 }
    ],
    "freeDelivery": true
  },
  "charger-5in1": {
    "name": "Station de charge sans fil 5-en-1",
    "variants": [{ "label": "Station 5-en-1", "price": 385 }]
  },
  "carplay-2in1": {
    "name": "Adaptateur sans fil CarPlay & Android Auto 2-en-1",
    "variants": [{ "label": "Adaptateur 2-en-1", "price": 219 }],
    "freeDelivery": true
  },
  "smartwatch-hk10-mini": {
    "name": "Smartwatch HK10 mini — Écran AMOLED",
    "variants": [{ "label": "HK10 mini", "price": 280 }],
    "freeDelivery": true
  },
  "smartwatch-hk10-pro-max-plus": {
    "name": "Smartwatch HK10 PRO MAX+ — Écran AMOLED",
    "variants": [{ "label": "HK10 PRO MAX+", "price": 320 }],
    "freeDelivery": true
  }
};
// CATALOGUE-SECOURS-END

const CATALOGUE_URL = "https://mirotech.ma/catalogue.json";
const CATALOGUE_CACHE_SECONDS = 60; // un changement publié sur le site est pris en compte en une minute

// Livraison : ces règles doivent rester identiques à src/lib/delivery.js.
const FREE_DELIVERY_MIN = 300;
const DELIVERY_ZONES = {
  casablanca: { label: "Casablanca", fee: 20 },
  autre: { label: "autre ville", fee: 40 },
};


/* ------------------------------ Points d'entrée ------------------------------ */

// Change ce numéro à chaque modification : il permet de vérifier que la NOUVELLE version est bien en ligne.
const VERSION = "2026-12-24-catalogue-automatique-v1";
const ORDER_SHEET_STYLE = "mirotech-orders-style-v1";

function doGet() {
  return json_({ ok: true, service: "mirotech-orders", version: VERSION });
}

function doPost(e) {
  try {
    const raw = e && e.postData && e.postData.contents;
    if (!raw || raw.length > 20000) return json_({ ok: false, error: "Requête invalide." });
    const body = JSON.parse(raw);
    if (body.action === "order") return json_(createOrder_(body));
    if (body.action === "trackOrder") return json_(trackOrder_(body));
    if (body.action === "push") return json_(registerPush_(body));
    if (body.action === "list") return json_(listOrders_(body));
    if (body.action === "updateStatus") return json_(updateOrderStatus_(body));
    if (body.action === "logout") return json_(logout_(body));
    if (body.action === "whatsappReply") return json_(handleWhatsAppReply_(body));
    if (body.action === "metaEvent") return json_(sendMetaWebsiteEvent_(body));
    return json_({ ok: false, error: "Action inconnue." });
  } catch (err) {
    return json_({ ok: false, error: "Requête invalide." });
  }
}

/* --------------------------------- Catalogue --------------------------------- */

// Ordre : cache court, site, dernière copie valide, secours intégré.
function getCatalogue_() {
  return loadCatalogue_().catalogue;
}

function loadCatalogue_() {
  const cache = CacheService.getScriptCache();
  const cached = parseCatalogue_(cache.get("catalogue"));
  if (cached) return { catalogue: cached, source: "cache" };

  const props = PropertiesService.getScriptProperties();
  let text = null;
  try {
    const response = UrlFetchApp.fetch(CATALOGUE_URL, { muteHttpExceptions: true });
    if (response.getResponseCode() === 200) text = response.getContentText("UTF-8");
    else console.warn("Catalogue : HTTP " + response.getResponseCode());
  } catch (err) {
    console.warn("Catalogue : " + err.message);
  }

  // Une page HTML renvoyée avec un code 200 (fichier absent) est rejetée ici.
  let catalogue = parseCatalogue_(text);
  let source = "site";
  if (catalogue) {
    try {
      if (props.getProperty("CATALOGUE_COPY") !== text) props.setProperty("CATALOGUE_COPY", text);
    } catch (err) {
      console.warn("Catalogue : copie non enregistrée, " + err.message);
    }
  } else {
    text = props.getProperty("CATALOGUE_COPY");
    catalogue = parseCatalogue_(text);
    source = "dernière copie";
    if (!catalogue) {
      catalogue = FALLBACK_CATALOGUE;
      text = JSON.stringify(catalogue);
      source = "secours intégré";
    }
  }
  try {
    cache.put("catalogue", text, CATALOGUE_CACHE_SECONDS);
  } catch (err) {
    console.warn("Catalogue : cache impossible, " + err.message);
  }
  return { catalogue: catalogue, source: source };
}

function parseCatalogue_(text) {
  if (!text) return null;
  try {
    const data = JSON.parse(text);
    const ids = data && typeof data === "object" && !Array.isArray(data) ? Object.keys(data) : [];
    const valid = ids.length > 0 && ids.every(function (id) {
      const product = data[id];
      return product && typeof product.name === "string" && Array.isArray(product.variants) && product.variants.length > 0 &&
        product.variants.every(function (v) {
          return v && typeof v.label === "string" && Number.isFinite(v.price) && v.price > 0;
        });
    });
    return valid ? data : null;
  } catch (err) {
    return null;
  }
}

// À lancer à la main dans l'éditeur pour vérifier que le script lit bien le catalogue du site.
function checkCatalogue() {
  CacheService.getScriptCache().remove("catalogue");
  const result = loadCatalogue_();
  console.log("Source : " + result.source);
  Object.keys(result.catalogue).forEach(function (id) {
    console.log(id + " : " + result.catalogue[id].variants.map(function (v) { return v.price + " DH"; }).join(", "));
  });
}

/* --------------------------------- Commandes --------------------------------- */

function createOrder_(body) {
  if (body.website) return { ok: true, orderId: "MT-OK" };

  const customer = body.customer || {};
  const name = clean_(customer.name, 60);
  const address = clean_(customer.address, 150);
  const phone = normalizePhone_(customer.phone);
  const meta = body.meta || {};
  const fbp = String(meta.fbp || "").slice(0, 200);
  const fbc = String(meta.fbc || "").slice(0, 200);
  const userAgent = String(meta.userAgent || "").slice(0, 500);

  if (!/^[\p{L}][\p{L}'’.-]*(?:\s+[\p{L}][\p{L}'’.-]*)*$/u.test(name)) return { ok: false, error: "Indiquez votre nom ou votre prénom." };
  if (!phone) return { ok: false, error: "Numéro de téléphone marocain invalide." };
  if (!address) return { ok: false, error: "Indiquez votre ville et votre adresse." };

  const items = Array.isArray(body.items) ? body.items.slice(0, 20) : [];
  const lines = [];
  let subtotal = 0;
  let totalQty = 0;
  let freeProduct = false;
  const catalogue = getCatalogue_();
  for (const it of items) {
    const id = String(it && it.id);
    const product = Object.prototype.hasOwnProperty.call(catalogue, id) ? catalogue[id] : null;
    const variantIndex = Number(it && it.variantIndex);
    const variant = product && Number.isInteger(variantIndex) ? product.variants[variantIndex] : null;
    const qty = Math.floor(Number(it && it.qty));
    if (!product || !variant || !(qty >= 1) || qty > MAX_TOTAL_QTY) {
      return { ok: false, error: "Panier invalide. Rechargez la page et réessayez." };
    }
    if (variant.soldOut) {
      return { ok: false, error: product.name + " " + variant.label + " : rupture de stock. Retirez-le du panier." };
    }
    totalQty += qty;
    if (product.freeDelivery) freeProduct = true;
    const lineTotal = variant.price * qty;
    subtotal += lineTotal;
    lines.push(product.name + " — " + variant.label + " × " + qty + " — " + variant.price + " DH × " + qty + " = " + lineTotal + " DH");
  }
  if (!lines.length) return { ok: false, error: "Votre panier est vide." };
  if (totalQty > MAX_TOTAL_QTY) return { ok: false, error: "Quantité totale trop élevée. Contactez-nous directement." };

  // La livraison suit exactement les règles affichées par le site.
  let total = subtotal;
  const zoneId = String(body.delivery || "");
  if (freeProduct || subtotal > FREE_DELIVERY_MIN) {
    lines.push("Livraison gratuite");
  } else if (Object.prototype.hasOwnProperty.call(DELIVERY_ZONES, zoneId)) {
    const zone = DELIVERY_ZONES[zoneId];
    total += zone.fee;
    lines.push("Livraison " + zone.label + " — " + zone.fee + " DH");
  } else {
    return { ok: false, error: "Choisissez votre ville de livraison." };
  }

  const requestId = typeof body.requestId === "string" ? body.requestId.slice(0, 64) : "";
  const cache = CacheService.getScriptCache();
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return { ok: false, error: "Le serveur est occupé. Réessayez dans quelques secondes." };

  let order = null;
  try {
    if (requestId) {
      const done = cache.get("idem:" + requestId);
      if (done) return { ok: true, orderId: done, total: total };
    }
    const dupKey = "dup:" + phone;
    if (cache.get(dupKey)) return { ok: false, error: "Votre commande vient d'être reçue. Patientez une minute avant d'en envoyer une autre." };
    const recent = Number(cache.get("window") || "0");
    if (recent >= MAX_ORDERS_PER_WINDOW) return { ok: false, error: "Beaucoup de commandes en ce moment. Réessayez dans quelques minutes ou écrivez-nous sur WhatsApp." };

    const sheet = getSheet_();
    const props = PropertiesService.getScriptProperties();
    const seq = Number(props.getProperty("ORDER_SEQ") || "0") + 1;
    props.setProperty("ORDER_SEQ", String(seq));
    const now = new Date();
    const orderId = "MT-" + Utilities.formatDate(now, TIMEZONE, "yyMMdd") + "-" + ("0000" + seq).slice(-4);
    const confirmToken = Utilities.getUuid() + Utilities.getUuid().replace(/-/g, "");
    const cancelToken = Utilities.getUuid() + Utilities.getUuid().replace(/-/g, "");

    sheet.insertRowBefore(2);
    const range = sheet.getRange(2, 1, 1, HEADERS.length);
    range.setNumberFormats([COLUMN_FORMATS]);
    range.setValues([[
      Utilities.formatDate(now, TIMEZONE, "yyyy-MM-dd HH:mm:ss"), orderId,
      safeCell_(name), phone, safeCell_(address), lines.join("\n"), total,
      "Paiement à la livraison", STATUS_NEW, fbp, fbc, userAgent, "",
      confirmToken, cancelToken, "En attente d'envoi", ""
    ]]);
    range.setBackground(STATUS_COLORS.get(STATUS_NEW));
    range.setVerticalAlignment("middle").setWrap(true);
    SpreadsheetApp.flush();

    cache.put("dup:" + phone, "1", 60);
    cache.put("window", String(recent + 1), WINDOW_SECONDS);
    if (requestId) cache.put("idem:" + requestId, orderId, 21600);
    order = { orderId, name, phone, address, lines, total, row: 2, confirmToken, cancelToken };
  } finally {
    lock.releaseLock();
  }

  // Les appels externes se font après libération du verrou Sheets.
  if (order) {
    notify_(order.orderId, order.name, order.phone, order.address, order.lines, order.total);
    try { sendPush_(order.orderId); } catch (_) { console.warn("Envoi push impossible"); }
    sendWhatsAppConfirmation_(order);
    return { ok: true, orderId: order.orderId, total: order.total };
  }
  return { ok: false, error: "La commande n'a pas pu être enregistrée." };

}

// Notification par e-mail apres enregistrement de la commande.
function notify_(orderId, name, phone, address, lines, total) {
  try {
    const to = PropertiesService.getScriptProperties().getProperty("NOTIFY_EMAIL");
    if (!to) {
      console.warn("NOTIFY_EMAIL absent : notification e-mail non envoyée.");
      return;
    }

    MailApp.sendEmail(
      to,
      "Nouvelle commande " + orderId + " — " + total + " DH",
      name + " — " + phone + " — " + address + "\n\n" + lines.join("\n") + "\n\nTotal : " + total + " DH (paiement à la livraison)"
    );
  } catch (err) {
    console.error("MIROTECH MailApp: " + (err && err.message ? err.message : String(err)));
  }
}

/* ---------------------------- WhatsApp / Kapso ---------------------------- */

// Les clés et identifiants Kapso restent dans les Propriétés du script, jamais dans GitHub.
const KAPSO_TEMPLATE_NAME = "mirotech_confirmation_commande";
const KAPSO_TEMPLATE_LANGUAGE = "fr";

function sendWhatsAppConfirmation_(order) {
  const props = PropertiesService.getScriptProperties();
  const apiKey = props.getProperty("KAPSO_API_KEY");
  const phoneNumberId = props.getProperty("KAPSO_PHONE_NUMBER_ID");
  const templateName = props.getProperty("KAPSO_TEMPLATE_NAME") || KAPSO_TEMPLATE_NAME;
  const templateLanguage = props.getProperty("KAPSO_TEMPLATE_LANGUAGE") || KAPSO_TEMPLATE_LANGUAGE;
  if (!apiKey || !phoneNumberId) {
    updateWhatsAppLog_(order.orderId, "Échec : KAPSO_API_KEY / KAPSO_PHONE_NUMBER_ID manquant", "");
    return false;
  }
  const to = "212" + order.phone.substring(1);
  const payload = {
    messaging_product: "whatsapp",
    to: to,
    type: "template",
    template: {
      name: templateName,
      language: { code: templateLanguage },
      components: [
        { type: "body", parameters: [
          { type: "text", parameter_name: "customer_name", text: String(order.name) },
          { type: "text", parameter_name: "order_id", text: String(order.orderId) },
          { type: "text", parameter_name: "order_total", text: String(order.total) }
        ]},
        { type: "button", sub_type: "quick_reply", index: "0", parameters: [{ type: "payload", payload: order.confirmToken }] },
        { type: "button", sub_type: "quick_reply", index: "1", parameters: [{ type: "payload", payload: order.cancelToken }] }
      ]
    }
  };
  try {
    const response = UrlFetchApp.fetch("https://api.kapso.ai/meta/whatsapp/v24.0/" + encodeURIComponent(phoneNumberId) + "/messages", {
      method: "post", contentType: "application/json",
      headers: { "X-API-Key": apiKey }, payload: JSON.stringify(payload), muteHttpExceptions: true
    });
    const code = response.getResponseCode();
    const text = response.getContentText();
    let result = {};
    try { result = JSON.parse(text); } catch (_) {}
    const wamid = result && result.messages && result.messages[0] ? String(result.messages[0].id || "") : "";
    if (code >= 200 && code < 300) {
      updateWhatsAppLog_(order.orderId, "Message envoyé à Kapso", wamid);
      return true;
    }
    updateWhatsAppLog_(order.orderId, "Échec HTTP " + code + " : " + text.slice(0, 300), "");
    console.error("Kapso WhatsApp template HTTP " + code + " : " + text);
    return false;
  } catch (err) {
    updateWhatsAppLog_(order.orderId, "Erreur : " + String(err && err.message || err).slice(0, 250), "");
    console.error("Kapso WhatsApp : " + (err && err.message ? err.message : String(err)));
    return false;
  }
}

function updateWhatsAppLog_(orderId, status, messageId) {
  try {
    const sheet = getSheet_();
    const lastRow = sheet.getLastRow();
    if (lastRow < 2) return;
    const ids = sheet.getRange(2, 2, lastRow - 1, 1).getDisplayValues();
    const matches = [];
    ids.forEach((r, i) => { if (String(r[0]) === String(orderId)) matches.push(i + 2); });
    if (matches.length !== 1) return;
    const row = matches[0];
    sheet.getRange(row, 16).setValue(status);
    if (messageId) sheet.getRange(row, 17).setValue(messageId);
  } catch (err) {
    console.error("Journal WhatsApp : " + err.message);
  }
}

function handleWhatsAppReply_(body) {
  const props = PropertiesService.getScriptProperties();
  const expected = props.getProperty("KAPSO_WEBHOOK_SECRET") || "";
  const supplied = String(body.secret || "");
  if (!expected || !safeEqual_(supplied, expected)) return { ok: false, error: "Non autorisé." };

  const phone = normalizePhone_(body.phone);
  const token = String(body.payload || "").trim();
  if (!phone || !token || token.length > 200) return { ok: false, error: "Réponse invalide." };

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return { ok: false, error: "Feuille occupée." };
  let result = null;
  try {
    const sheet = getSheet_();
    const lastRow = sheet.getLastRow();
    if (lastRow < 2) return { ok: false, error: "Commande introuvable." };
    const values = sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues();
    for (let i = 0; i < values.length; i++) {
      const r = values[i];
      const row = i + 2;
      const storedPhone = normalizePhone_(r[3]);
      const isConfirm = safeEqual_(String(r[13] || ""), token);
      const isCancel = safeEqual_(String(r[14] || ""), token);
      if ((isConfirm || isCancel) && storedPhone && safeEqual_(storedPhone, phone)) {
        const currentStatus = String(r[8] || "");
        if (currentStatus !== STATUS_NEW && currentStatus !== "En attente") {
          result = { ok: true, duplicate: true, status: currentStatus, orderId: String(r[1]) };
          break;
        }
        const nextStatus = isConfirm ? "Confirmée" : "Annulée";
        sheet.getRange(row, 9).setValue(nextStatus);
        sheet.getRange(row, 1, 1, HEADERS.length).setBackground(STATUS_COLORS.get(nextStatus));
        sheet.getRange(row, 14, 1, 2).clearContent(); // invalider les deux boutons après la première réponse
        sheet.getRange(row, 16).setValue("Réponse client : " + nextStatus);
        SpreadsheetApp.flush();
        result = { ok: true, status: nextStatus, orderId: String(r[1]), phone: phone };
        break;
      }
    }
  } finally {
    lock.releaseLock();
  }
  if (!result) return { ok: false, error: "Réponse expirée ou commande introuvable." };
  if (!result.duplicate) {
    const msg = result.status === "Confirmée"
      ? "Merci ! Votre commande " + result.orderId + " est confirmée. Notre équipe MIROTECH vous contactera pour la livraison."
      : "Votre commande " + result.orderId + " a été annulée comme demandé. Merci d'avoir informé MIROTECH.";
    sendWhatsAppText_(result.phone, msg);
  }
  return { ok: true, status: result.status, duplicate: !!result.duplicate };
}

function sendWhatsAppText_(localPhone, message) {
  const props = PropertiesService.getScriptProperties();
  const apiKey = props.getProperty("KAPSO_API_KEY");
  const phoneNumberId = props.getProperty("KAPSO_PHONE_NUMBER_ID");
  if (!apiKey || !phoneNumberId) return false;
  const payload = { messaging_product: "whatsapp", to: "212" + localPhone.substring(1), type: "text", text: { body: message } };
  try {
    const response = UrlFetchApp.fetch("https://api.kapso.ai/meta/whatsapp/v24.0/" + encodeURIComponent(phoneNumberId) + "/messages", {
      method: "post", contentType: "application/json", headers: { "X-API-Key": apiKey },
      payload: JSON.stringify(payload), muteHttpExceptions: true
    });
    return response.getResponseCode() >= 200 && response.getResponseCode() < 300;
  } catch (err) {
    console.error("Réponse WhatsApp : " + err.message);
    return false;
  }
}

/* ------------------------------ Administration ------------------------------ */

// Connexion : mot de passe -> jeton de session (30 min). Ensuite le navigateur n'envoie plus que le jeton.
function listOrders_(body) {
  const cache = CacheService.getScriptCache();
  let token = typeof body.token === "string" ? body.token : "";

  if (!(token && cache.get("tok:" + token))) {
    const props = PropertiesService.getScriptProperties();
    const expected = props.getProperty("ADMIN_PASSWORD");
    if (!expected || expected.length < MIN_ADMIN_PASSWORD) {
      // La raison exacte n'est visible que par vous (menu « Exécutions » d'Apps Script), jamais par le public.
      console.error(!expected ? "ADMIN_PASSWORD absent : créez la propriété du script." : "ADMIN_PASSWORD trop court (" + expected.length + " caractères, minimum " + MIN_ADMIN_PASSWORD + ").");
      return { ok: false, error: "Administration indisponible." };
    }
    const lockedUntil = Number(props.getProperty("LOGIN_LOCKED_UNTIL") || "0");
    if (Date.now() < lockedUntil) {
      const minutes = Math.ceil((lockedUntil - Date.now()) / 60000);
      return { ok: false, error: "Trop de tentatives. Réessayez dans " + minutes + " min." };
    }
    if (!safeEqual_(String(body.password || ""), expected)) {
      registerFailedLogin_();
      Utilities.sleep(700); // ralentit aussi les essais en rafale
      return { ok: false, error: token ? "Session expirée. Reconnectez-vous." : "Mot de passe incorrect." };
    }
    props.deleteProperty("LOGIN_FAILS");
    token = Utilities.getUuid();
  }
  cache.put("tok:" + token, "1", SESSION_SECONDS);

  const sheet = getSheet_();
  applyOrdersSheetStyleOnce_(sheet);
  const lastRow = sheet.getLastRow();
  const orders = [];
  if (lastRow > 1) {
    const values = sheet.getRange(2, 1, Math.min(lastRow - 1, MAX_LIST_ROWS), HEADERS.length).getValues();
    for (let i = 0; i < values.length; i++) {
      const r = values[i];
      orders.push({
        row: i + 2,
        date: String(r[0]),
        id: String(r[1]),
        name: String(r[2]),
        phone: String(r[3]),
        address: String(r[4]),
        items: String(r[5]),
        total: Number(r[6]) || 0,
        payment: String(r[7]),
        status: String(r[8]),
      });
    }
  }
  const sheetUrl = sheet.getParent().getUrl() + "#gid=" + sheet.getSheetId();
  return { ok: true, token: token, orders: orders, sheetUrl: sheetUrl };
}

function trackOrder_(body) {
  const orderId = typeof body.orderId === "string" ? body.orderId.trim().toUpperCase() : "";
  const phone = normalizePhone_(body.phone);
  if (!/^MT-\d{6}-\d{4}$/.test(orderId) || !phone) {
    return { ok: false, error: "Vérifiez le numéro de commande et le téléphone." };
  }

  const cache = CacheService.getScriptCache();
  const key = "track:" + orderId;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(3000)) return { ok: false, error: "Suivi occupé. Réessayez dans un instant." };
  try {
    const attempts = Number(cache.get(key) || 0);
    if (attempts >= 12) return { ok: false, error: "Trop de tentatives. Réessayez dans quelques minutes." };
    cache.put(key, String(attempts + 1), 300);
  } finally {
    lock.releaseLock();
  }

  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
  const count = sheet ? sheet.getLastRow() - 1 : 0;
  if (count > 0) {
    const rows = sheet.getRange(2, 2, count, HEADERS.length - 1).getValues();
    const matches = rows.filter(([id, , storedPhone]) => id === orderId &&
      safeEqual_(normalizePhone_(storedPhone) || "", phone));
    if (matches.length === 1) {
      const status = matches[0][7]; // La plage commence en B : index 7 = colonne I.
      return { ok: true, status: STATUS_COLORS.has(status) ? status : "En cours de traitement" };
    }
  }
  return { ok: false, error: "Aucune commande trouvée avec ces informations." };
}


function updateOrderStatus_(body) {
  const cache = CacheService.getScriptCache();
  const token = typeof body.token === "string" ? body.token : "";

  if (!token || !cache.get("tok:" + token)) {
    return { ok: false, error: "Session expirée. Reconnectez-vous." };
  }

  if (!STATUS_COLORS.has(body.status) ||
      typeof body.orderId !== "string" ||
      !body.orderId.trim()) {
    return { ok: false, error: "Commande ou statut invalide." };
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) {
    return { ok: false, error: "Google Sheets est occupé. Réessayez." };
  }

  let row;
  let previousStatus;
  let purchaseData = null;

  try {
    const sheet = getSheet_();
    const lastRow = sheet.getLastRow();

    row = body.row;

    if (!Number.isInteger(row) || row < 2 || row > lastRow ||
        String(sheet.getRange(row, 2).getValue()) !== body.orderId) {

      const ids = lastRow > 1
        ? sheet.getRange(2, 2, lastRow - 1, 1).getValues()
        : [];

      const matches = [];

      ids.forEach(([id], index) => {
        if (String(id) === body.orderId) matches.push(index + 2);
      });

      if (matches.length !== 1) {
        return {
          ok: false,
          error: "Commande introuvable ou en double. Actualisez la liste et réessayez."
        };
      }

      [row] = matches;
    }

    // Récupérer les données avant de modifier le statut.
    const order = sheet.getRange(row, 1, 1, HEADERS.length).getValues()[0];

    previousStatus = String(order[8] || "");

    // Enregistrer le nouveau statut.
    sheet.getRange(row, 9).setValue(body.status); // Colonne I : Statut.

    sheet.getRange(row, 1, 1, HEADERS.length)
      .setBackground(STATUS_COLORS.get(body.status));

    SpreadsheetApp.flush();

    // Préparer Purchase uniquement lors du premier passage à Livrée.
   if (body.status === "Livrée" && previousStatus !== "Livrée") {
  purchaseData = {
    orderId: String(order[1]),
    name: String(order[2]),
    phone: String(order[3]),
    total: Number(order[6]) || 0,
    fbp: String(order[9] || ""),
    fbc: String(order[10] || ""),
    userAgent: String(order[11] || "")
  };
}

  } finally {
    lock.releaseLock();
  }

  // Envoyer à Meta après avoir libéré le verrou Google Sheets.
let metaSent = false;

if (purchaseData) {
  console.log("Déclenchement Purchase pour : " + purchaseData.orderId);

  try {
    metaSent = sendMetaDeliveredPurchase_(purchaseData);

    console.log("Résultat Purchase : " + metaSent);

    const sheet = getSheet_();

    sheet.getRange(row, 13).setValue(
      metaSent
        ? "Purchase envoyé / confirmé ✅"
        : "Échec Meta ❌"
    );

  } catch (err) {
    console.error("Erreur Meta : " + err.message);

    const sheet = getSheet_();
    sheet.getRange(row, 13).setValue("Erreur Meta ❌");

    metaSent = false;
  }

} else {
  console.log("Aucun Purchase : statut = " + body.status);
}

  return {
    ok: true,
    status: body.status,
    row: row,
    metaPurchaseSent: metaSent
  };
}


// Compte les échecs (sous verrou, dans les propriétés du script : fiable même sous requêtes parallèles).
function registerFailedLogin_() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(3000)) return;
  try {
    const props = PropertiesService.getScriptProperties();
    const fails = Number(props.getProperty("LOGIN_FAILS") || "0") + 1;
    if (fails >= MAX_FAILED_LOGINS) {
      props.setProperty("LOGIN_LOCKED_UNTIL", String(Date.now() + LOCK_MINUTES * 60000));
      props.deleteProperty("LOGIN_FAILS");
    } else {
      props.setProperty("LOGIN_FAILS", String(fails));
    }
  } finally {
    lock.releaseLock();
  }
}

function logout_(body) {
  if (typeof body.token === "string" && body.token) CacheService.getScriptCache().remove("tok:" + body.token);
  return { ok: true };
}

/* -------------------------------- Diagnostic --------------------------------- */

// À lancer à la main dans l'éditeur (bouton Exécuter, fonction « checkSetup ») : affiche l'état de la configuration
// dans le journal, SANS montrer le mot de passe.
function checkSetup() {
  const pw = PropertiesService.getScriptProperties().getProperty("ADMIN_PASSWORD");
  console.log("Propriété ADMIN_PASSWORD : " + (pw ? "présente, " + pw.length + " caractères" : "ABSENTE"));
  console.log("Longueur minimale acceptée par ce code : " + MIN_ADMIN_PASSWORD);
  console.log(pw && pw.length >= MIN_ADMIN_PASSWORD ? "OK : la connexion admin est possible." : "PROBLÈME : la connexion admin sera refusée.");
  console.log("Feuille : " + SpreadsheetApp.getActiveSpreadsheet().getUrl());
}

// À exécuter une fois depuis l’éditeur après publication pour réordonner les commandes existantes.
function sortExistingOrdersNewestFirst() {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = getSheet_();
    const count = sheet.getLastRow() - 1;
    if (count < 2) return;
    sheet.getRange(2, 1, count, sheet.getLastColumn()).sort([
      { column: 1, ascending: false },
      { column: 2, ascending: false },
    ]);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
}

/* -------------------------------- Utilitaires -------------------------------- */

// À exécuter dans l’éditeur pour appliquer le style au classeur déjà utilisé.
function formatOrdersSheet() {
  formatExistingOrders_(getSheet_());
}

function formatExistingOrders_(sheet) {
  formatOrdersSheet_(sheet);
  const count = sheet.getLastRow() - 1;
  if (count > 0) {
    sheet.getRange(2, 1, count, HEADERS.length).setVerticalAlignment("middle").setWrap(true);
    sheet.autoResizeRows(2, count);
  }
}

function applyOrdersSheetStyleOnce_(sheet) {
  const isStyled = () => sheet.getDeveloperMetadata().some((entry) => entry.getKey() === ORDER_SHEET_STYLE);
  const lock = LockService.getScriptLock();
  try {
    if (isStyled() || !lock.tryLock(3000)) return;
    try {
      if (isStyled()) return;
      formatExistingOrders_(sheet);
      SpreadsheetApp.flush();
      sheet.addDeveloperMetadata(ORDER_SHEET_STYLE);
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    console.error("Mise en forme de l’onglet Commandes : " + err.message);
  }
}

function formatOrdersSheet_(sheet) {
  sheet.getRange(1, 1, 1, HEADERS.length)
    .setBackground("#e8edf3")
    .setFontColor("#172331")
    .setFontSize(11)
    .setFontWeight("bold")
    .setVerticalAlignment("middle")
    .setWrap(true);
  sheet.setRowHeight(1, 42);
  sheet.setFrozenRows(Math.max(1, sheet.getFrozenRows()));
  const widths = [155, 140, 175, 130, 255, 280, 100, 170, 120, 150, 150, 190, 190, 220, 220, 210, 230];
  widths.forEach((width, index) => sheet.setColumnWidth(index + 1, width));
}

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(SHEET_NAME);

  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, HEADERS.length).setNumberFormats([COLUMN_FORMATS.map(function () { return "@"; })]);
    sheet.appendRow(HEADERS);
    formatOrdersSheet_(sheet);
  } else {
    const lastColumn = sheet.getLastColumn();

    if (lastColumn < HEADERS.length) {
      const newHeaders = HEADERS.slice(lastColumn);
      sheet.getRange(1, lastColumn + 1, 1, newHeaders.length).setValues([newHeaders]);
      sheet.getRange(1, lastColumn + 1, sheet.getMaxRows(), newHeaders.length).setNumberFormat("@");
    }
  }

  return sheet;
}

// Numéro marocain (05/06/07 + 8 chiffres, ou +212 / 00212) -> "0612345678", sinon null.
function normalizePhone_(value) {
  const digits = String(value == null ? "" : value)
    .replace(/[٠-٩]/g, function (d) { return String(d.charCodeAt(0) - 0x660); })
    .replace(/[۰-۹]/g, function (d) { return String(d.charCodeAt(0) - 0x6f0); })
    .replace(/[\s.-]/g, "");
  const m = digits.match(/^(?:\+212|00212|212|0)([5-7]\d{8})$/);
  return m ? "0" + m[1] : null;
}

function clean_(value, max) {
  return String(value == null ? "" : value).replace(/\s+/g, " ").trim().slice(0, max);
}

// Neutralise les formules (=, +, -, @) au cas où la feuille serait exportée en CSV puis ouverte dans Excel.
function safeCell_(text) {
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}

// Comparaison en temps constant.
function safeEqual_(a, b) {
  let diff = a.length ^ b.length;
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function registerPush_(body) {
  if (typeof body.token !== "string" || !CacheService.getScriptCache().get("tok:" + body.token))
    return { ok: false, error: "Session expirée. Reconnectez-vous." };
  const props = PropertiesService.getScriptProperties();
  if (!/^[a-f0-9-]{36}$/.test(body.device) || typeof body.registration !== "string" || body.registration.length > 4096)
    return { ok: false, error: "Appareil invalide." };
  const key = "PUSH_" + body.device;
  if (!body.registration) props.deleteProperty(key);
  else {
    if (!props.getProperty("FCM_PROJECT_ID")) return { ok: false, error: "Firebase non configuré." };
    props.setProperty(key, body.registration);
  }
  return { ok: true };
}

function sendPush_(orderId) {
  const props = PropertiesService.getScriptProperties();
  const config = props.getProperties();
  const keys = Object.keys(config).filter(k => /^PUSH_[a-f0-9-]{36}$/.test(k));
  if (!config.FCM_PROJECT_ID || !keys.length) return;
  const headers = { Authorization: "Bearer " + ScriptApp.getOAuthToken() };
  const results = UrlFetchApp.fetchAll(keys.map(k => ({
    url: "https://fcm.googleapis.com/v1/projects/" + config.FCM_PROJECT_ID + "/messages:send",
    method: "post", contentType: "application/json", headers, muteHttpExceptions: true,
    payload: JSON.stringify({ message: { token: config[k], data: { orderId: String(orderId) },
      webpush: { headers: { Urgency: "high", TTL: "86400" } } } })
  })));
  results.forEach((res, i) => {
    if (res.getResponseCode() === 200) return;
    const key = keys[i];
    if (res.getContentText().includes("UNREGISTERED") && props.getProperty(key) === config[key])
      props.deleteProperty(key);
    console.warn("FCM HTTP " + res.getResponseCode());
  });
}

/****************************************************
 * MIROTECH - META ADS CUSTOMERS
 * Synchronisation automatique des clients livrés
 *
 * Onglet source : Commandes
 * Onglet destination : Clients Meta Ads
 *
 * Colonnes source :
 * C = Nom et prénom
 * D = Téléphone
 * I = Statut
 ****************************************************/

const META_CONFIG = {
  SOURCE_SHEET: "Commandes",
  TARGET_SHEET: "Clients Meta Ads",
  DELIVERED_STATUS: "livre",
  COUNTRY: "MA",
  HEADERS: ["Name", "Phone", "Country"],
  CHECK_INTERVAL_MINUTES: 5
};


/**
 * Fonction principale :
 * Cherche les commandes livrées et ajoute les clients.
 */
function miroSyncDeliveredClients() {

  const lock = LockService.getScriptLock();

  // Évite deux synchronisations simultanées
  if (!lock.tryLock(10000)) return;

  try {

    const ss = SpreadsheetApp.getActiveSpreadsheet();

    const source = ss.getSheetByName(
      META_CONFIG.SOURCE_SHEET
    );

    if (!source) {
      throw new Error(
        'Onglet "Commandes" introuvable.'
      );
    }

    const target = getOrCreateMetaSheet_(ss);

    const lastRow = source.getLastRow();

    if (lastRow < 2) return;

    // Lire les colonnes A à I
    const orders = source
  .getRange(2, 1, lastRow - 1, 9)
  .getDisplayValues();

    // Charger les numéros déjà présents
    const existingPhones = new Set();

    const targetLastRow = target.getLastRow();

    if (targetLastRow >= 2) {

      const savedPhones = target
        .getRange(2, 2, targetLastRow - 1, 1)
        .getDisplayValues();

      savedPhones.forEach(row => {

        const phone = miroNormalizePhone_(row[0]);

        if (phone) {
          existingPhones.add(phone);
        }

      });
    }

    const newClients = [];

    orders.forEach(order => {

      // Colonnes C, D et I
      const name = String(order[2] || "").trim();

      const phone = miroNormalizePhone_(order[3]);

      const status = normalizeMetaStatus_(order[8]);

      // Ignorer les commandes non livrées
      if (status !== META_CONFIG.DELIVERED_STATUS) {
        return;
      }

      // Ignorer les informations incomplètes
      if (!name || !phone) {
        return;
      }

      // Éviter les doublons
      if (existingPhones.has(phone)) {
        return;
      }

      newClients.push([
        name,
        phone,
        META_CONFIG.COUNTRY
      ]);

      existingPhones.add(phone);

    });

    // Ajouter les nouveaux clients
    if (newClients.length > 0) {

      const startRow = target.getLastRow() + 1;

      target
        .getRange(startRow, 1, newClients.length, 3)
        .setValues(newClients);

      // Forcer la colonne téléphone au format texte
      target
        .getRange(startRow, 2, newClients.length, 1)
        .setNumberFormat("@");

    }

  } finally {

    lock.releaseLock();

  }

}


/**
 * Crée le tableau Meta Ads s'il n'existe pas.
 */
function getOrCreateMetaSheet_(ss) {

  let sheet = ss.getSheetByName(
    META_CONFIG.TARGET_SHEET
  );

  if (!sheet) {

    sheet = ss.insertSheet(
      META_CONFIG.TARGET_SHEET
    );

  }

  if (sheet.getLastRow() === 0) {

    sheet
      .getRange(1, 1, 1, 3)
      .setValues([META_CONFIG.HEADERS]);

    sheet.setFrozenRows(1);

    sheet
      .getRange(1, 1, 1, 3)
      .setFontWeight("bold");

  }

  // Format texte pour préserver les numéros
  sheet.getRange("B:B").setNumberFormat("@");

  return sheet;

}


/**
 * Normalise les numéros marocains.
 *
 * Accepte :
 * 05XXXXXXXX
 * 06XXXXXXXX
 * 07XXXXXXXX
 * 08XXXXXXXX
 * +212XXXXXXXXX
 * 00212XXXXXXXXX
 * 212XXXXXXXXX
 *
 * Résultat : 212XXXXXXXXX
 */
function miroNormalizePhone_(value) {

  let phone = String(value || "")
    .trim()
    .replace(/\D/g, "");

  if (!phone) return "";

  // Format 00212
  if (phone.startsWith("00212")) {

    phone = phone.substring(2);

  }

  // Format national 05, 06, 07, 08
  if (/^0[5678]\d{8}$/.test(phone)) {

    phone = "212" + phone.substring(1);

  }

  // Vérification finale
  if (/^212[5678]\d{8}$/.test(phone)) {

    return phone;

  }

  return "";

}


/**
 * Normalise le statut de commande.
 */
function normalizeMetaStatus_(value) {
  const status = String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  // Accepter Livré et Livrée
  if (status === "livre" || status === "livree") {
    return "livre";
  }

  return status;
}



/**
 * Installe le déclencheur automatique.
 *
 * À exécuter une seule fois.
 */
function miroSetupMetaAdsTrigger() {

  const functionName = "miroSyncDeliveredClients";

  // Supprimer les anciens déclencheurs identiques
  ScriptApp.getProjectTriggers().forEach(trigger => {

    if (
      trigger.getHandlerFunction() === functionName
    ) {

      ScriptApp.deleteTrigger(trigger);

    }

  });

  // Vérification toutes les 5 minutes
  ScriptApp.newTrigger(functionName)

    .timeBased()

    .everyMinutes(
      META_CONFIG.CHECK_INTERVAL_MINUTES
    )

    .create();

  // Première synchronisation immédiate
  miroSyncDeliveredClients();

}


/** * Fonction de test des numéros.
 * Ne modifie pas les commandes.
 */
function miroTestPhoneNormalization() {

  const examples = [
    "0612345678",
    "0712345678",
    "0512345678",
    "0812345678",
    "+212612345678",
    "00212612345678",
    "212712345678"
  ];

  examples.forEach(number => {

    Logger.log(
      number + " => " +
      miroNormalizePhone_(number)
    );

  });

}

function miroDebugMetaAds() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  console.log("Fichier :", ss ? ss.getName() : "Aucun fichier");

  const source = ss.getSheetByName("Commandes");

  console.log("Onglet Commandes trouvé :", !!source);

  if (!source) return;

  const row = source.getRange(2, 3, 1, 7).getDisplayValues()[0];

  const name = row[0];   // Colonne C
  const phone = row[1];  // Colonne D
  const status = row[6]; // Colonne I

  console.log("Nom :", name);
  console.log("Téléphone original :", phone);
  console.log("Téléphone normalisé :", miroNormalizePhone_(phone));
  console.log("Statut original :", status);
  console.log("Statut normalisé :", normalizeMetaStatus_(status));
  console.log("Statut attendu :", META_CONFIG.DELIVERED_STATUS);

  const target = ss.getSheetByName("Clients Meta Ads");

  console.log("Onglet Meta Ads trouvé :", !!target);
  console.log("Dernière ligne Meta Ads :", target ? target.getLastRow() : "N/A");
}

/* ----------------------- META WEBSITE EVENTS (PIXEL + CAPI) ----------------------- */

/**
 * Receives browser website events and forwards them to Meta Conversions API.
 * Event names are allowlisted, URLs are restricted to MIROTECH, product data
 * is filtered against the server catalogue, and event_id matches Pixel eventID.
 */
function sendMetaWebsiteEvent_(body) {
  const allowedEvents = new Set(["PageView", "ViewContent", "AddToCart", "InitiateCheckout"]);
  const event = body && body.event && typeof body.event === "object" ? body.event : {};
  const eventName = String(event.name || "");
  const eventId = String(event.eventId || "");
  const eventTime = Number(event.eventTime);
  const sourceUrl = String(event.sourceUrl || "");
  const userAgent = String(event.userAgent || "").slice(0, 500);

  if (!allowedEvents.has(eventName)) {
    return { ok: false, error: "Événement Meta non autorisé." };
  }
  if (!/^[A-Za-z0-9_-]{8,100}$/.test(eventId)) {
    return { ok: false, error: "Identifiant d'événement invalide." };
  }
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(eventTime) ||
      eventTime < now - 7 * 24 * 60 * 60 ||
      eventTime > now + 60) {
    return { ok: false, error: "Date d'événement invalide." };
  }
  if (!/^https:\/\/(?:www\.)?mirotech\.ma(?:\/[^\s?#]*)?$/.test(sourceUrl)) {
    return { ok: false, error: "URL source non autorisée." };
  }
  if (!userAgent) {
    return { ok: false, error: "User-Agent navigateur manquant." };
  }

  const props = PropertiesService.getScriptProperties();
  const pixelId = props.getProperty("META_PIXEL_ID");
  const accessToken = props.getProperty("META_ACCESS_TOKEN");
  if (!pixelId || !accessToken) {
    console.error("Meta CAPI Web : Pixel ID ou token manquant.");
    return { ok: false, error: "Meta CAPI n'est pas configurée." };
  }

  // Prevent repeated server retries. Meta also deduplicates the browser/server pair
  // using the same event name and matching eventID/event_id.
  const cache = CacheService.getScriptCache();
  const cacheKey = "META_WEB_EVENT_" + metaSha256_(eventName + "|" + eventId).slice(0, 40);
  if (cache.get(cacheKey)) {
    return { ok: true, deduplicated: true };
  }

  const userData = { client_user_agent: userAgent };
  const fbp = String(event.fbp || "").slice(0, 200);
  const fbc = String(event.fbc || "").slice(0, 200);
  if (fbp && !/[\r\n]/.test(fbp)) userData.fbp = fbp;
  if (fbc && !/[\r\n]/.test(fbc)) userData.fbc = fbc;

  const input = event.customData && typeof event.customData === "object"
    ? event.customData
    : {};
  const customData = {};
  const validProductIds = Object.keys(getCatalogue_());

  const contentName = String(input.content_name || "").slice(0, 120);
  if (contentName) customData.content_name = contentName;

  const contentIds = Array.isArray(input.content_ids)
    ? input.content_ids.map(function(id) { return String(id); })
        .filter(function(id) { return validProductIds.indexOf(id) !== -1; })
        .slice(0, 10)
    : [];
  if (contentIds.length) customData.content_ids = contentIds;

  if (input.content_type === "product" || input.content_type === "product_group") {
    customData.content_type = input.content_type;
  }

  const value = Number(input.value);
  if (Number.isFinite(value) && value >= 0 && value <= 100000) {
    customData.value = value;
  }
  if (input.currency === "MAD") customData.currency = "MAD";

  const numItems = Number(input.num_items);
  if (Number.isInteger(numItems) && numItems >= 1 && numItems <= 99) {
    customData.num_items = numItems;
  }

  if (Array.isArray(input.contents)) {
    const contents = input.contents.slice(0, 10).reduce(function(result, item) {
      const id = String(item && item.id || "");
      const quantity = Number(item && item.quantity);
      const itemPrice = Number(item && item.item_price);
      if (validProductIds.indexOf(id) === -1 ||
          !Number.isInteger(quantity) || quantity < 1 || quantity > 99 ||
          !Number.isFinite(itemPrice) || itemPrice < 0 || itemPrice > 10000) {
        return result;
      }
      result.push({ id: id, quantity: quantity, item_price: itemPrice });
      return result;
    }, []);
    if (contents.length) customData.contents = contents;
  }

  const serverEvent = {
    event_name: eventName,
    event_time: Math.floor(eventTime),
    event_id: eventId,
    action_source: "website",
    event_source_url: sourceUrl,
    user_data: userData
  };
  if (Object.keys(customData).length) serverEvent.custom_data = customData;

  try {
    const url = "https://graph.facebook.com/v25.0/" +
      encodeURIComponent(pixelId) + "/events";
    const response = UrlFetchApp.fetch(url, {
      method: "post",
      contentType: "application/json",
      payload: JSON.stringify({
        data: [serverEvent],
        access_token: accessToken
      }),
      muteHttpExceptions: true
    });

    const responseCode = response.getResponseCode();
    const responseText = response.getContentText();
    if (responseCode < 200 || responseCode >= 300) {
      console.error("Meta CAPI Web HTTP " + responseCode + " : " + responseText);
      return { ok: false, error: "Meta n'a pas accepté l'événement." };
    }

    const result = JSON.parse(responseText);
    if (Number(result.events_received) !== 1) {
      console.error("Meta CAPI Web : événement non confirmé : " + responseText);
      return { ok: false, error: "Meta n'a pas confirmé l'événement." };
    }

    cache.put(cacheKey, "1", 21600);
    return { ok: true, eventsReceived: 1 };
  } catch (error) {
    console.error("Meta CAPI Web : " + error.message);
    return { ok: false, error: "Échec de l'envoi Meta." };
  }
}


/* ----------------------- META CONVERSIONS API ----------------------- */

function sendMetaDeliveredPurchase_(order) {
  const lock = LockService.getScriptLock();

  // Empêcher deux envois simultanés.
  if (!lock.tryLock(30000)) {
    console.error("Meta CAPI : verrou occupé. Réessayez.");
    return false;
  }

  try {
    const props = PropertiesService.getScriptProperties();

    const pixelId = props.getProperty("META_PIXEL_ID");
    const accessToken = props.getProperty("META_ACCESS_TOKEN");

    if (!pixelId || !accessToken) {
      console.error("Meta CAPI : Pixel ID ou token manquant.");
      return false;
    }

    const sentKey = "META_PURCHASE_SENT_" + order.orderId;

    // Ne jamais envoyer deux fois une commande déjà confirmée.
    if (props.getProperty(sentKey)) {
      console.log("Purchase déjà envoyé : " + order.orderId);
      return true;
    }

    const localPhone = normalizePhone_(order.phone);

    if (!localPhone || !(order.total > 0)) {
      console.error("Meta CAPI : téléphone ou montant invalide.");
      return false;
    }

    const internationalPhone = "212" + localPhone.substring(1);
    const phoneHash = metaSha256_(internationalPhone);
    const externalIdHash = metaSha256_("mirotech_" + internationalPhone);

    const normalizedName = String(order.name || "")
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");

    const firstName = normalizedName.split(/\s+/)[0];
    const firstNameHash = firstName
      ? metaSha256_(firstName)
      : null;

    const userData = {
  ph: [phoneHash],
  external_id: [externalIdHash]
};

    if (firstNameHash) {
      userData.fn = [firstNameHash];
    }

    // Identifiants Meta du navigateur.
    if (order.fbp) {
      userData.fbp = String(order.fbp);
    }

    if (order.fbc) {
      userData.fbc = String(order.fbc);
    }

    // Informations du navigateur.
    if (order.userAgent) {
      userData.client_user_agent = String(order.userAgent);
    }

    const event = {
      event_name: "Purchase",
      event_time: Math.floor(Date.now() / 1000),
      event_id: order.orderId,
      action_source: "system_generated",
      user_data: userData,
      custom_data: {
        value: order.total,
        currency: "MAD",
        order_id: order.orderId
      }
    };

    const url =
      "https://graph.facebook.com/v25.0/" +
      encodeURIComponent(pixelId) +
      "/events";

    const response = UrlFetchApp.fetch(url, {
      method: "post",
      contentType: "application/json",
      payload: JSON.stringify({
        data: [event],
        access_token: accessToken
      }),
      muteHttpExceptions: true
    });

    const responseCode = response.getResponseCode();
    const responseText = response.getContentText();

    console.log("Meta CAPI HTTP : " + responseCode);
    console.log("Meta CAPI réponse : " + responseText);

    if (responseCode < 200 || responseCode >= 300) {
      console.error("Échec Purchase : " + order.orderId);
      return false;
    }

    const result = JSON.parse(responseText);

    if (Number(result.events_received) !== 1) {
      console.error("Meta n'a pas confirmé le Purchase.");
      return false;
    }

    // Marquer comme envoyé uniquement après confirmation de Meta.
    props.setProperty(sentKey, new Date().toISOString());

    console.log("Purchase envoyé : " + order.orderId);
    return true;

  } catch (error) {
    console.error("Erreur Meta CAPI : " + error.message);
    return false;

  } finally {
    lock.releaseLock();
  }
}



function metaSha256_(value) {
  const digest = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    value,
    Utilities.Charset.UTF_8
  );

  return digest.map(function(byte) {
    return ("0" + ((byte + 256) % 256).toString(16)).slice(-2);
  }).join("");
}


function authorizeMetaExternalRequest() {
  const response = UrlFetchApp.fetch(
    "https://www.google.com",
    { muteHttpExceptions: true }
  );

  Logger.log("HTTP status: " + response.getResponseCode());
}

function testMetaCapiConnection() {
  const props = PropertiesService.getScriptProperties();
  const pixelId = props.getProperty("META_PIXEL_ID");
  const token = props.getProperty("META_ACCESS_TOKEN");

  if (!pixelId || !token) {
    throw new Error("META_PIXEL_ID ou META_ACCESS_TOKEN manquant.");
  }

  const url = "https://graph.facebook.com/v25.0/" +
    pixelId + "/events?access_token=" + encodeURIComponent(token);

  const payload = {
    data: [{
      event_name: "TestEvent",
      event_time: Math.floor(Date.now() / 1000),
      action_source: "website",
      event_source_url: "https://mirotech.ma",
      user_data: {
        external_id: [metaSha256_("mirotech-capi-test")]
      }
    }],
    test_event_code: "TEST29639"
  };

  const response = UrlFetchApp.fetch(url, {
    method: "post",
    contentType: "application/json",
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  });

  Logger.log("HTTP status: " + response.getResponseCode());
  Logger.log("Meta response: " + response.getContentText());
}


function testMetaPurchase() {
  const props = PropertiesService.getScriptProperties();

  const pixelId = props.getProperty("META_PIXEL_ID");
  const accessToken = props.getProperty("META_ACCESS_TOKEN");

  if (!pixelId || !accessToken) {
    throw new Error("Pixel ID ou token Meta manquant.");
  }

  const event = {
    event_name: "Purchase",
    event_time: Math.floor(Date.now() / 1000),
    event_id: "MIROTECH_TEST_PURCHASE_001",
    action_source: "website",
    event_source_url: "https://mirotech.ma",
    user_data: {
      external_id: [metaSha256_("mirotech_test_user_001")]
    },
    custom_data: {
      value: 199,
      currency: "MAD",
      order_id: "MIROTECH_TEST_PURCHASE_001"
    }
  };

  const url =
    "https://graph.facebook.com/v25.0/" +
    encodeURIComponent(pixelId) +
    "/events";

  const payload = {
    data: [event],
    test_event_code: "TEST51286",
    access_token: accessToken
  };

  const response = UrlFetchApp.fetch(url, {
    method: "post",
    contentType: "application/json",
    payload: JSON.stringify(payload),
    muteHttpExceptions: true 
  });

  Logger.log("HTTP status: " + response.getResponseCode());
  Logger.log("Meta response: " + response.getContentText());
}

function testerNotificationMirotech() {
  console.log("Quota MailApp restant : " + MailApp.getRemainingDailyQuota());
  const to = PropertiesService.getScriptProperties().getProperty("NOTIFY_EMAIL");
  if (!to) throw new Error("Configurez NOTIFY_EMAIL dans les Propriétés du script.");
  MailApp.sendEmail(
    to,
    "MIROTECH - Test notification",
    "Ce message confirme que Google Apps Script peut envoyer les notifications MIROTECH."
  );
  console.log("MailApp a accepte le message de test.");
}
