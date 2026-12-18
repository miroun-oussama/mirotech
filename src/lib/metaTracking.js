import { ORDERS_API_URL } from "./orders";

const ALLOWED_EVENTS = new Set(["PageView", "ViewContent", "AddToCart", "InitiateCheckout"]);

function readCookie(name) {
  if (typeof document === "undefined") return "";
  const match = document.cookie.match(new RegExp("(?:^|;\\s*)" + name + "=([^;]*)"));
  if (!match) return "";
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

function newEventId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "mt_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 14);
}

/**
 * Sends the same event to the browser Pixel and the Conversions API.
 * Pixel eventID and server event_id are identical so Meta can deduplicate them.
 * CAPI requests are sent only from MIROTECH's official domain.
 */
export function trackMetaEvent(eventName, customData = {}) {
  if (!ALLOWED_EVENTS.has(eventName) || typeof window === "undefined") return "";

  const eventId = newEventId();
  const safeData = customData && typeof customData === "object" && !Array.isArray(customData)
    ? customData
    : {};

  if (typeof window.fbq === "function") {
    window.fbq("track", eventName, safeData, { eventID: eventId });
  }

  // Never send CAPI events from localhost, preview builds or another domain.
  if (!/^https:\/\/(?:www\.)?mirotech\.ma$/.test(window.location.origin)) return eventId;

  const event = {
    name: eventName,
    eventId,
    eventTime: Math.floor(Date.now() / 1000),
    sourceUrl: window.location.origin + window.location.pathname,
    userAgent: String(navigator.userAgent || "").slice(0, 500),
    fbp: readCookie("_fbp"),
    fbc: readCookie("_fbc"),
    customData: safeData,
  };

  // Browser Pixel is queued first. The CAPI request must never block checkout/navigation.
  try {
    void fetch(ORDERS_API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "metaEvent", event }),
      keepalive: true,
    }).then(async (response) => {
      const result = await response.json();
      if (!response.ok || !result?.ok) {
        console.warn("MIROTECH Meta CAPI event not accepted:", eventName);
      }
    }).catch(() => {
      // Browser Pixel remains active if the CAPI endpoint is unavailable.
    });
  } catch {
    // A tracking error must never interrupt an order.
  }

  return eventId;
}
