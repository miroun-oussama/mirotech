import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import { categoryLabelFor, minPrice, availableVariants, isSoldOut } from "../data/products";
import { money } from "../lib/format";
import { SIZES, imgProps } from "../lib/img";

export default function ProductCard({ product: p }) {
  const to = `/produit/${p.id}`;
  return (
    <Link className="product-card" to={to} aria-label={p.name}>
      <div className="product-image">
        <img {...imgProps(p.image, SIZES.card, { fallbackWidth: 540 })} alt="" loading="lazy" decoding="async" style={p.fit ? { objectFit: p.fit } : undefined} />
        <span className="product-tag">{p.label}</span>
      </div>
      <div className="product-info">
        <span className="product-category">{categoryLabelFor(p)}</span>
        <h3>{p.name}</h3>
        <p>{p.description}</p>
        <div className="product-bottom">
          {isSoldOut(p) ? (
            <span className="sold-out">Rupture de stock</span>
          ) : (
            <span className="product-price">
              {availableVariants(p).length > 1 && <small>Dès </small>}
              {money(minPrice(p))}
            </span>
          )}
          <span className="add-button" aria-hidden="true">
            <Plus size={18} aria-hidden="true" />
          </span>
        </div>
      </div>
    </Link>
  );
}
