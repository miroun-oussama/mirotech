import { StrictMode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { prerendered } from "./lib/hydration";
import "./styles.css";
import "./extra.css";
import "./redesign.css";
import "./polish.css";
import "./tailwind.css";


const app = (
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>
);
const root = document.getElementById("root");
const manifestLink = document.querySelector('link[rel="manifest"]');
const manifestPath = /^\/miro\/?$/.test(window.location.pathname) ? "/admin.webmanifest" : "/manifest.webmanifest";
if (manifestLink?.getAttribute("href") !== manifestPath) manifestLink?.setAttribute("href", manifestPath);

// Pages prérendues (fiches produit) : on réutilise le HTML existant ; sinon rendu client classique.
if (prerendered) hydrateRoot(root, app);
else createRoot(root).render(app);

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  const registerWorker = () => {
    navigator.serviceWorker.register("/service-worker.js").catch((error) => {
      console.warn("Le service worker de MIROTECH n’a pas pu démarrer.", error);
    });
  };
  if (document.readyState === "complete") registerWorker();
  else window.addEventListener("load", registerWorker, { once: true });
}
