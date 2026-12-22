import { getProductWarehouseInfo } from "../data/locations";

export function ProductCard({ product, location, onAddToCart, isSlide = false, compact = false }) {
  const whInfo = location ? getProductWarehouseInfo(product, location) : null;
  const displayPrice =
    whInfo && product.type === "standard" ? whInfo.regionalPriceDisplay : product.priceDisplay;

  return (
    <article
      className={`exact-product-card ${isSlide ? "product-slide" : ""} ${
        compact ? "product-card--compact" : ""
      }`}
    >
      <a href={`/product/${encodeURIComponent(product.id)}`} className="exact-product-card__media">
        <img src={product.imageUrl} alt={product.name} loading="lazy" />
      </a>

      <div className="exact-product-card__body">
        <h3 className="exact-product-card__title">
          <a href={`/product/${encodeURIComponent(product.id)}`}>{product.name}</a>
        </h3>

        <div className="exact-product-card__attrs">
          <div>
            <span>Item #:</span> <strong>{product.sku}</strong>
          </div>
          <div>
            <span>Brand:</span> <strong>{product.brand}</strong>
          </div>
        </div>

        <div className="exact-product-card__stock">
          {whInfo ? (
            <span>
              Network: <strong>{whInfo.totalNetwork}</strong> • Local:{" "}
              <strong>{whInfo.localQty}</strong>
            </span>
          ) : (
            <span>{product.stockBadge}</span>
          )}
        </div>

        <div className="exact-product-card__footer">
          <span className="exact-product-card__price">{displayPrice}</span>

          {product.type === "configurable" || product.type === "quote" ? (
            <a href={`/product/${encodeURIComponent(product.id)}`} className="exact-card-btn">
              VIEW ITEM
            </a>
          ) : (
            <button
              type="button"
              className="exact-card-btn"
              onClick={() =>
                onAddToCart(
                  {
                    ...product,
                    price: whInfo?.regionalPrice || product.price,
                    deliveryEstimate: whInfo?.deliveryEstimate || product.deliveryEstimate,
                  },
                  1
                )
              }
            >
              ADD TO CART
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
