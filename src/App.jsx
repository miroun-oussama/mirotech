import { Suspense, lazy, useEffect, useState } from "react";
import { Route, Routes, useLocation, useNavigationType } from "react-router-dom";
import FloatingContact from "./components/FloatingContact";
import Footer from "./components/Footer";
import Header from "./components/Header";
import { CartProvider, useCart } from "./context/CartContext";
import NotFound from "./pages/NotFound";
import { trackMetaEvent } from "./lib/metaTracking";
import ProductPage from "./pages/ProductPage";

// Code splitting : accueil, suivi, administration, panier et checkout ne sont téléchargés que lorsqu'ils servent.
const Home = lazy(() => import("./pages/Home"));
const Admin = lazy(() => import("./pages/Admin"));
const OrderTracking = lazy(() => import("./pages/OrderTracking"));
const CartDrawer = lazy(() => import("./components/CartDrawer"));
const CheckoutModal = lazy(() => import("./components/CheckoutModal"));

const INTERACTION_EVENTS = ["pointerdown", "keydown", "touchstart", "scroll", "wheel"];

/** Vrai après la première interaction de l'utilisateur (les modules panier/checkout sont alors chargés d'avance). */
function useFirstInteraction() {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (seen) return undefined;
    const onFirst = () => setSeen(true);
    const opts = { capture: true, passive: true };
    INTERACTION_EVENTS.forEach((e) => document.addEventListener(e, onFirst, opts));
    return () => INTERACTION_EVENTS.forEach((e) => document.removeEventListener(e, onFirst, opts));
  }, [seen]);
  return seen;
}

/** Panier et formulaire de commande : montés au premier geste (panier fermé) ou dès qu'ils sont demandés. */
function CartOverlays() {
  const { cartOpen, checkoutOpen } = useCart();
  const interacted = useFirstInteraction();
  const [checkoutSeen, setCheckoutSeen] = useState(false);
  useEffect(() => {
    if (checkoutOpen) setCheckoutSeen(true);
  }, [checkoutOpen]);
  return (
    <Suspense fallback={null}>
      {(interacted || cartOpen || checkoutOpen) && <CartDrawer />}
      {(interacted || checkoutSeen || checkoutOpen) && <CheckoutModal />}
    </Suspense>
  );
}

/** Envoie un PageView à chaque navigation SPA, sans mesurer l'espace d'administration. */
function MetaPageView() {
  const { pathname, search } = useLocation();
  useEffect(() => {
    if (pathname !== "/miro" && !pathname.startsWith("/miro/")) {
      trackMetaEvent("PageView");
    }
  }, [pathname, search]);
  return null;
}

/** Gère le scroll à la navigation : ancre (#section) si présente, sinon haut de page. */
function ScrollManager() {
  const { pathname, hash, key, state } = useLocation();
  const navType = useNavigationType();
  useEffect(() => {
    // Retour/avance du navigateur : on laisse le navigateur restaurer sa position.
    if (state?.noScroll || navType === "POP") return;
    if (hash) {
      let id = hash.slice(1);
      try {
        id = decodeURIComponent(id);
      } catch {
        /* ancre mal encodée : on l'utilise telle quelle */
      }
      document.getElementById(id)?.scrollIntoView();
    } else {
      window.scrollTo(0, 0);
    }
  }, [pathname, hash, key, state, navType]);
  return null;
}

export default function App() {
  return (
    <CartProvider>
      <MetaPageView />
      <a className="skip-link" href="#contenu">
        Aller au contenu
      </a>
      <ScrollManager />
      <Header />
      <main id="contenu" tabIndex={-1}>
        {/* Réserve la hauteur d'un écran pendant le chargement d'une page : le pied de page ne « saute » pas (CLS). */}
        <Suspense fallback={<div className="route-fallback" aria-hidden="true" />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/produit/:id" element={<ProductPage />} />
            <Route path="/suivi-commande" element={<OrderTracking />} />
            <Route path="/miro" element={<Admin />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
      <Footer />
      <FloatingContact />
      <CartOverlays />
    </CartProvider>
  );
}
