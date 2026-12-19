import { useEffect, useState } from "react";
import { Bell, BellOff } from "lucide-react";
import { registerPush } from "../lib/orders";

const key = "mirotech-push-device";
const config = {
  projectId: import.meta.env.VITE_FCM_PROJECT_ID,
  apiKey: import.meta.env.VITE_FCM_API_KEY,
  messagingSenderId: import.meta.env.VITE_FCM_SENDER_ID,
  appId: import.meta.env.VITE_FCM_APP_ID,
};
const vapidKey = import.meta.env.VITE_FCM_VAPID_KEY;

async function subscribe(token, device) {
  const [{ initializeApp }, { getMessaging, getToken }] = await Promise.all([
    import("firebase/app"), import("firebase/messaging"),
  ]);
  const serviceWorkerRegistration = await navigator.serviceWorker.getRegistration("/");
  if (!serviceWorkerRegistration?.active) throw Error("Rechargez l’application puis réessayez.");
  const registration = await getToken(getMessaging(initializeApp(config)), { vapidKey, serviceWorkerRegistration });
  if (!registration) throw Error("Inscription impossible.");
  await registerPush(token, device, registration);
}

export default function OrderAlerts({ token }) {
  const [device, setDevice] = useState(() => localStorage.getItem(key));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (!device || window.Notification?.permission !== "granted") return;
    let active = true;
    setBusy(true);
    subscribe(token, device).catch(() => {
      if (active) setMessage("Impossible de synchroniser les alertes.");
    }).finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [token]);

  async function toggle() {
    setBusy(true);
    try {
      if (device) {
        await registerPush(token, device, "");
        localStorage.removeItem(key);
        setDevice(null);
        setMessage("Alertes désactivées sur cet appareil.");
        return;
      }
      if (!window.Notification || !navigator.serviceWorker || !window.PushManager)
        throw Error("Push indisponible. Sur iPhone, ouvrez l’app depuis l’écran d’accueil.");
      if (!vapidKey || !Object.values(config).every(Boolean)) throw Error("Firebase reste à configurer.");
      if (await Notification.requestPermission() !== "granted")
        throw Error("Autorisez les notifications dans les réglages de cet appareil.");
      const id = crypto.randomUUID();
      await subscribe(token, id);
      localStorage.setItem(key, id);
      setDevice(id);
      setMessage("Alertes actives sur cet appareil, même après déconnexion.");
    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  }

  const Icon = device ? BellOff : Bell;
  return <>
    <button className="button button-outline" disabled={busy} onClick={toggle}>
      <Icon size={15} aria-hidden="true" /> {device ? "Désactiver les alertes" : "Activer les alertes"}
    </button>
    {message && <small role="status">{message}</small>}
  </>;
}
