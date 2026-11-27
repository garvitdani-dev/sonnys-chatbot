import { useState } from "react";
import { FileText, ShoppingCart, SlidersHorizontal } from "lucide-react";

export function ProductCard({ product, onAddToCart, isSlide = false, compact = false }) {
  const [qty, setQty] = useState(1);

  const badgeClass =
    product.stockTone === "success"
      ? "badge--success"
      : product.stockTone === "warning"
      ? "badge--warning"
      : "badge--info";

  return (
    <article
      className={`product-card ${isSlide ? "product-slide" : ""} ${compact ? "product-card--compact" : ""}`}
    >
      <a href={`/product/${encodeURIComponent(product.id)}`} className="product-card__media">
        <span className={`badge ${badgeClass} product-card__badge`}>{product.stockBadge}</span>
        {product.clearance && <span className="product-card__clearance-tag">Clearance</span>}
        <img src={product.imageUrl} alt={product.name} loading="lazy" />
      </a>

      <div className="product-card__content">
        <div className="product-card__meta">
          <strong>{product.brand}</strong>
          <span>SKU: {product.sku}</span>
        </div>

        <h3 className="product-card__title">
          <a href={`/product/${encodeURIComponent(product.id)}`}>{product.name}</a>
        </h3>

        <p className="product-card__desc">{product.shortDescription}</p>

        <div className="product-card__info-strip">
          {product.specTag && <span className="spec-tag">{product.specTag}</span>}
          <span className="product-card__delivery">{product.deliveryEstimate}</span>
        </div>

        <div className="product-card__footer">
          <div className="product-card__price-wrap">
            <span className="product-card__price">{product.priceDisplay}</span>
            {product.type === "configurable" && (
              <span className="product-card__price-note">Select length &amp; color</span>
            )}
          </div>

          <div className="product-card__actions">
            {product.type === "configurable" ? (
              <a href={`/product/${encodeURIComponent(product.id)}`} className="btn btn-secondary">
                <SlidersHorizontal size={16} />
                Configure Options
              </a>
            ) : product.type === "quote" ? (
              <a href={`/product/${encodeURIComponent(product.id)}`} className="btn btn-secondary">
                <FileText size={16} />
                View Specs &amp; Quote
              </a>
            ) : (
              <>
                <div className="qty-stepper">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    aria-label={`Decrease quantity of ${product.name}`}
                  >
                    −
                  </button>
                  <input
                    type="number"
                    min="1"
                    value={qty}
                    onChange={(e) => setQty(Math.max(1, parseInt(e.target.value, 10) || 1))}
                    aria-label={`Quantity of ${product.name}`}
                  />
                  <button
                    type="button"
                    onClick={() => setQty((q) => q + 1)}
                    aria-label={`Increase quantity of ${product.name}`}
                  >
                    +
                  </button>
                </div>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => onAddToCart(product, qty)}
                >
                  <ShoppingCart size={16} />
                  Add to Cart
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
