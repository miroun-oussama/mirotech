import { Link, useLocation } from "react-router-dom";
import { SITE } from "../lib/format";
import { LOGO, imgProps } from "../lib/img";

export default function Footer() {
  const { pathname } = useLocation();
  return (
    <footer className="footer">
      <div className="footer-top">
        <Link className="brand brand-footer" to="/" reloadDocument={/^\/miro\/?$/.test(pathname)}>
          <img {...imgProps(LOGO, "(max-width: 650px) 154px, 210px", { fallbackWidth: 420 })} alt="MIROTECH" className="brand-logo" />
        </Link>
        <p>
          Accessoires électroniques
          <br />& technologie automobile.
        </p>
        <button className="back-top" onClick={() => window.scrollTo({ top: 0 })}>
          RETOUR EN HAUT ↑
        </button>
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} MIROTECH. Tous droits réservés.</span>
        <span>TECHNOLOGIE • CONNECTIVITÉ • QUOTIDIEN</span>
        <a href={SITE.instagramUrl} target="_blank" rel="noopener noreferrer">
          INSTAGRAM ↗
        </a>
      </div>
    </footer>
  );
}
