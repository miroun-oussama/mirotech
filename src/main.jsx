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

// Pages prérendues (fiches produit) : on réutilise le HTML existant ; sinon rendu client classique.
if (prerendered) hydrateRoot(root, app);
else createRoot(root).render(app);
