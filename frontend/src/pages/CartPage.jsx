import { Trash2, ShoppingBag } from "lucide-react";

export function CartPage({ cart, onUpdateQty, onRemoveItem, onPlaceDemoOrder }) {
  if (!cart.length) {
    return (
      <>
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <a href="/shop">Shop</a> <span>›</span> <span>Shopping Cart</span>
        </nav>
        <div className="empty-state-card">
          <ShoppingBag size={42} color="var(--navy-800)" style={{ marginInline: "auto", marginBlockEnd: "0.75rem" }} />
          <h1 style={{ marginTop: 0, color: "var(--navy-900)" }}>Your shopping cart is empty</h1>
          <p style={{ color: "var(--text-secondary)", marginBlockEnd: "1.5rem" }}>
            Browse our replacement parts, motors, and vacuum accessories to get your wash back up and running.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "0.75rem" }}>
            <a href="/products" className="btn btn-primary">
              Browse All Parts
            </a>
            <a href="/shop" className="btn btn-outline">
              Return to Shop Home
            </a>
            <a href="/track-order" className="btn btn-outline">
              Track an Existing Order
            </a>
          </div>
        </div>
      </>
    );
  }

  const totalCount = cart.reduce((s, i) => s + i.qty, 0);
  const subtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);

  return (
    <>
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <a href="/shop">Shop</a> <span>›</span> <span>Shopping Cart</span>
      </nav>

      <h1 className="section-title" style={{ marginBlockEnd: "1rem" }}>
        Shopping Cart ({totalCount} {totalCount === 1 ? "item" : "items"})
      </h1>

      <div className="cart-layout">
        <div>
          {cart.map((item, idx) => (
            <div key={item.key} className="cart-item">
              <img src={item.imageUrl} alt={item.name} />
              <div>
                <a
                  href={`/product/${encodeURIComponent(item.productId)}`}
                  style={{ fontWeight: 700, color: "var(--navy-900)", textDecoration: "none" }}
                >
                  {item.name}
                </a>
                <div style={{ fontSize: "0.82rem", color: "var(--text-muted)", marginBlock: "0.2rem" }}>
                  SKU: {item.sku} {item.variantLabel ? `• ${item.variantLabel}` : ""}
                </div>
                <div style={{ fontSize: "0.8rem", color: "var(--success)", fontWeight: 600 }}>
                  {item.deliveryEstimate}
                </div>
              </div>

              <div className="cart-item__total" style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                <div className="qty-stepper">
                  <button
                    type="button"
                    onClick={() => onUpdateQty(idx, Math.max(1, item.qty - 1))}
                    aria-label={`Decrease quantity of ${item.name}`}
                  >
                    −
                  </button>
                  <input
                    type="number"
                    min="1"
                    value={item.qty}
                    onChange={(e) => onUpdateQty(idx, Math.max(1, parseInt(e.target.value, 10) || 1))}
                    aria-label={`Quantity of ${item.name}`}
                  />
                  <button
                    type="button"
                    onClick={() => onUpdateQty(idx, item.qty + 1)}
                    aria-label={`Increase quantity of ${item.name}`}
                  >
                    +
                  </button>
                </div>
                <strong style={{ minInlineSize: 80, textAlign: "end" }}>
                  ${(item.price * item.qty).toFixed(2)}
                </strong>
                <button
                  type="button"
                  className="btn btn-outline"
                  aria-label={`Remove ${item.name}`}
                  style={{ minBlockSize: 36, padding: "0.3rem 0.6rem" }}
                  onClick={() => onRemoveItem(idx)}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>

        <aside className="summary-card">
          <h2 style={{ marginTop: 0, fontSize: "1.15rem", color: "var(--navy-900)" }}>Order Summary</h2>
          <div style={{ display: "flex", justifyContent: "space-between", marginBlockEnd: "0.5rem" }}>
            <span>Subtotal</span>
            <strong>${subtotal.toFixed(2)}</strong>
          </div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              marginBlockEnd: "1rem",
              color: "var(--text-secondary)",
              fontSize: "0.88rem",
            }}
          >
            <span>Estimated Shipping</span>
            <span>Calculated at checkout</span>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            style={{ inlineSize: "100%", marginBlockEnd: "0.65rem" }}
            onClick={onPlaceDemoOrder}
          >
            Place Demo Order
          </button>
          <a href="/products" className="btn btn-outline" style={{ inlineSize: "100%" }}>
            Continue Shopping
          </a>
        </aside>
      </div>
    </>
  );
}
