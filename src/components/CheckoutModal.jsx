import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { LazyMotion, domAnimation, m, useReducedMotion } from "motion/react";
import { CheckCircle2, Loader2, ShoppingBag, Truck, X } from "lucide-react";
import { useCart } from "../context/CartContext";
import { useDialog } from "../lib/useDialog";
import { trackMetaEvent } from "../lib/metaTracking";
import { money } from "../lib/format";
import { celebrate } from "../lib/celebrate";
import { DELIVERY_FEES, FREE_DELIVERY_MESSAGE, deliveryFee, isFreeDelivery } from "../lib/delivery";
import { ORDERS_API_URL, newRequestId, ordersEnabled, submitOrder } from "../lib/orders";
import {
  LIMITS,
  normalizeMoroccanPhone,
  limitAddress,
  sanitizeName,
  sanitizePhone,
  validateOrderForm,
} from "../lib/validation";

const EMPTY = { name: "", phone: "", address: "" };
const SANITIZERS = { name: sanitizeName, phone: sanitizePhone, address: limitAddress };
const FIELD_ORDER = ["name", "phone", "delivery", "address"];
const ZONES = [
  ["casablanca", "Casablanca"],
  ["autre", "Autre ville"],
];

export default function CheckoutModal({ apiUrl = ORDERS_API_URL }) {
  const { cart, lines, count, total, checkoutOpen, closeCheckout, clear } = useCart();
  const ref = useRef(null);
  const reduceMotion = useReducedMotion();
  const requestIdRef = useRef(newRequestId()); // reste identique tant que la commande n'a pas abouti
  const checkoutEventSentRef = useRef(false);
  const [status, setStatus] = useState("idle"); // idle | sending | done
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [orderId, setOrderId] = useState("");
  const [confirmedTotal, setConfirmedTotal] = useState(null);
  const [honeypot, setHoneypot] = useState("");
  // Les saisies restent en mémoire tant que la page est ouverte, même si la fenêtre est fermée.
  const [values, setValues] = useState(EMPTY);
  const [zone, setZone] = useState(""); // ville de livraison : "" | casablanca | autre

  const bind = (field) => ({
    id: `co-${field}`,
    name: field,
    value: values[field],
    disabled: status === "sending",
    maxLength: LIMITS[field],
    "aria-invalid": fieldErrors[field] ? "true" : undefined,
    "aria-describedby": fieldErrors[field] ? `co-${field}-err` : undefined,
    onChange: (e) => {
      const clean = SANITIZERS[field](e.target.value);
      setValues((v) => ({ ...v, [field]: clean }));
      if (fieldErrors[field]) setFieldErrors((f) => ({ ...f, [field]: undefined }));
    },
  });
  const fieldError = (field) =>
    fieldErrors[field] ? (
      <small className="field-error" id={`co-${field}-err`} role="alert">
        {fieldErrors[field]}
      </small>
    ) : null;

  const close = () => {
    if (status === "sending") return;
    if (status === "done") {
      setStatus("idle");
      setOrderId("");
      setConfirmedTotal(null);
    }
    setError("");
    setFieldErrors({});
    closeCheckout();
  };
  useDialog(checkoutOpen, close, ref);

  // Un seul InitiateCheckout par ouverture, que le client arrive du bouton produit ou du panier.
  useEffect(() => {
    if (!checkoutOpen) {
      checkoutEventSentRef.current = false;
      return;
    }
    if (checkoutEventSentRef.current || lines.length === 0) return;
    checkoutEventSentRef.current = true;
    trackMetaEvent("InitiateCheckout", {
      content_name: lines.map((line) => line.product.name).join(", "),
      content_ids: lines.map((line) => line.product.id),
      content_type: "product",
      value: total,
      currency: "MAD",
      num_items: count,
      contents: lines.map((line) => ({
        id: line.product.id,
        quantity: line.qty,
        item_price: line.variant.price,
      })),
    });
  }, [checkoutOpen, lines, count, total]);

  // Réveille Apps Script (démarrage à froid : 1 à 4 s) et ouvre la connexion pendant que le client remplit le formulaire.
  useEffect(() => {
    if (!checkoutOpen || !ordersEnabled(apiUrl) || typeof fetch !== "function") return;
    Promise.resolve(fetch(apiUrl, { method: "GET", mode: "no-cors", cache: "no-store" })).catch(() => {});
  }, [checkoutOpen, apiUrl]);

  if (!checkoutOpen) return null;

  const viaApi = ordersEnabled(apiUrl);
  const free = isFreeDelivery(total, lines);
  const fee = deliveryFee(total, zone, lines);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (status === "sending") return;
    setError("");
    if (count === 0) return setError("Votre panier est vide.");

    const errors = validateOrderForm(values);
    if (!free && !zone) errors.delivery = "Choisissez votre ville de livraison.";
    setFieldErrors(errors);
    const firstInvalid = FIELD_ORDER.find((f) => errors[f]);
    if (firstInvalid) {
      document.getElementById(`co-${firstInvalid}`)?.focus();
      return;
    }
    if (!viaApi) {
      return setError("La prise de commande en ligne n'est pas encore activée. Merci de réessayer bientôt.");
    }

    setStatus("sending");
    try {
      const customer = { ...values, phone: normalizeMoroccanPhone(values.phone) };
      const res = await submitOrder(cart, customer, {
        url: apiUrl,
        website: honeypot,
        requestId: requestIdRef.current,
        delivery: zone,
      });
      requestIdRef.current = newRequestId();
      setOrderId(res.orderId || "");
      const serverTotal = Number(res.total);
      setConfirmedTotal(Number.isFinite(serverTotal) ? serverTotal : null);
      setValues(EMPTY);
      setZone("");
      clear();
      setStatus("done");
      celebrate();
    } catch (err) {
      setStatus("idle");
      setError(`${err.message} Votre commande n'a pas été envoyée : vérifiez votre connexion puis réessayez.`);
    }
  };

  return (
    <div className="modal-backdrop show" onClick={(e) => e.target === e.currentTarget && close()}>
      {/* Entrée seulement : à la fermeture la fenêtre disparaît tout de suite (focus et scroll rendus). */}
      <LazyMotion features={domAnimation}>
      <m.div
        className="checkout-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="checkoutTitle"
        ref={ref}
        tabIndex={-1}
        initial={reduceMotion ? false : { opacity: 0, y: 80 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      >
        <button className="icon-button modal-close" onClick={close} aria-label="Fermer">
          <X size={18} aria-hidden="true" />
        </button>

        {status === "done" ? (
          <div className="checkout-done" role="status">
            <CheckCircle2 size={48} aria-hidden="true" />
            <h2 id="checkoutTitle">Votre commande a été envoyée !</h2>
            {orderId && (
              <p className="order-id">
                N° de commande : <strong>{orderId}</strong>
              </p>
            )}
            {confirmedTotal !== null && (
              <p className="order-id">
                Total confirmé : <strong>{money(confirmedTotal)}</strong>
              </p>
            )}
            <p className="checkout-note">
              Merci ! MIROTECH vous contactera très bientôt pour confirmer la disponibilité et la livraison. Le paiement
              se fait à la livraison.
            </p>
            {orderId && (
              <Link className="button button-outline" to="/suivi-commande" state={{ orderId }} onClick={close}>
                Suivre ma commande
              </Link>
            )}
            <button className="button button-primary" onClick={close}>
              Fermer
            </button>
          </div>
        ) : (
          <>
            <p className="eyebrow">DERNIÈRE ÉTAPE</p>
            <h2 id="checkoutTitle">Préparer votre commande</h2>
            <p className="checkout-note">
              Renseignez vos coordonnées. Votre commande sera transmise à MIROTECH, qui vous contactera pour la confirmer. Le
              paiement se fait à la livraison.
            </p>

            <p className="free-delivery">
              <Truck size={16} aria-hidden="true" /> {free ? "Livraison gratuite pour cette commande" : FREE_DELIVERY_MESSAGE}
            </p>

            {lines.length > 0 && (
              <ul className="checkout-summary" aria-label="Récapitulatif de la commande">
                {lines.map((l) => (
                  <li key={l.key}>
                    <span>
                      {l.product.name} <small>{l.variant.label} × {l.qty}</small>
                    </span>
                    <b>{money(l.lineTotal)}</b>
                  </li>
                ))}
                <li className="checkout-subtotal">
                  <span>Sous-total</span>
                  <b>{money(total)}</b>
                </li>
                <li>
                  <span>Livraison</span>
                  <b>{free ? "Gratuite" : fee === null ? "Choisissez la ville" : money(fee)}</b>
                </li>
                {fee !== null && (
                  <li className="checkout-total">
                    <span>Total à payer</span>
                    <b>{money(total + fee)}</b>
                  </li>
                )}
              </ul>
            )}

            <form onSubmit={onSubmit} noValidate>
              <label htmlFor="co-name">Nom ou prénom</label>
              <input {...bind("name")} required autoComplete="name" placeholder="Ex. Sara" />
              {fieldError("name")}

              <label htmlFor="co-phone">Téléphone</label>
              <input {...bind("phone")} type="tel" required inputMode="tel" autoComplete="tel" placeholder="06 12 34 56 78" />
              {fieldError("phone")}

              {!free && lines.length > 0 && (
                <fieldset className="delivery-zone" aria-describedby={fieldErrors.delivery ? "co-delivery-err" : undefined}>
                  <legend>Ville de livraison</legend>
                  {ZONES.map(([value, label], i) => (
                    <label key={value}>
                      <input
                        type="radio"
                        id={i === 0 ? "co-delivery" : undefined}
                        name="delivery"
                        value={value}
                        checked={zone === value}
                        disabled={status === "sending"}
                        aria-invalid={fieldErrors.delivery ? "true" : undefined}
                        onChange={() => {
                          setZone(value);
                          setFieldErrors((f) => ({ ...f, delivery: undefined }));
                        }}
                      />
                      <span>{label}</span>
                      <b>{money(DELIVERY_FEES[value])}</b>
                    </label>
                  ))}
                </fieldset>
              )}
              {!free && fieldError("delivery")}

              <label htmlFor="co-address">Ville et adresse</label>
              <textarea {...bind("address")} required autoComplete="street-address" placeholder="Ville, quartier, rue, n° d'immeuble, repère" />
              <small className="char-count" aria-hidden="true">
                {values.address.length}/{LIMITS.address}
              </small>
              {fieldError("address")}

              {/* Champ piège anti-robots : invisible pour les humains. */}
              <div className="hp-field" aria-hidden="true">
                <label>
                  Ne pas remplir
                  <input tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
                </label>
              </div>

              <button className="button button-primary" type="submit" disabled={count === 0 || status === "sending"}>
                {status === "sending" ? (
                  <>
                    <Loader2 size={16} className="spin" aria-hidden="true" /> Envoi en cours…
                  </>
                ) : (
                  <>
                    <ShoppingBag size={16} aria-hidden="true" /> Commander
                  </>
                )}
              </button>
              {error && (
                <p className="form-status form-error" role="alert">
                  {error}
                </p>
              )}
              <p className="privacy-note">Vos coordonnées servent uniquement à traiter et livrer votre commande.</p>
            </form>
          </>
        )}
      </m.div>
      </LazyMotion>
    </div>
  );
}
