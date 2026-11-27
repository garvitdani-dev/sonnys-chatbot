import { useEffect, useRef } from "react";
import { ArrowRight, ShoppingBag, Trash2, X } from "lucide-react";

export function CartDrawer({
  isOpen,
  cart,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onPlaceDemoOrder,
  onNavigate,
}) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (isOpen && !dlg.open) {
      dlg.showModal();
    } else if (!isOpen && dlg.open) {
      dlg.close();
    }
  }, [isOpen]);

  const totalCount = cart.reduce((s, i) => s + i.qty, 0);
  const subtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);

  return (
    <dialog
      ref={dialogRef}
      className="cart-drawer-dialog"
      closedby="any"
      aria-labelledby="cart-drawer-title"
      onClose={onClose}
    >
      <div className="cart-drawer-panel">
        <div className="cart-drawer-header">
          <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
            <ShoppingBag size={20} color="#004C97" />
            <h2 id="cart-drawer-title" style={{ margin: 0, fontSize: "1.12rem", color: "#0f172a" }}>
              Shopping Cart ({totalCount})
            </h2>
          </div>
          <button
            type="button"
            className="btn btn-outline"
            style={{ minBlockSize: 36, padding: "0.3rem 0.65rem" }}
            onClick={onClose}
            aria-label="Close shopping cart"
          >
            <X size={18} />
          </button>
        </div>

        <div className="cart-drawer-body">
          {!cart.length ? (
            <div style={{ textAlign: "center", paddingBlock: "2.5rem 1rem" }}>
              <ShoppingBag size={40} color="#94a3b8" style={{ marginInline: "auto", marginBlockEnd: "0.75rem" }} />
              <p style={{ fontWeight: 700, color: "#0f172a", margin: "0 0 0.4rem" }}>
                Your cart is currently empty
              </p>
              <p style={{ color: "var(--text-secondary)", fontSize: "0.88rem", margin: "0 0 1.25rem" }}>
                Explore replacement motors, vacuum hoses, valves, and conveyor parts.
              </p>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    onClose();
                    onNavigate("/products");
                  }}
                >
                  Browse All Parts
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => {
                    onClose();
                    onNavigate("/shop");
                  }}
                >
                  Explore Shop Categories
                </button>
              </div>
            </div>
          ) : (
            cart.map((item, idx) => (
              <div key={item.key} className="cart-drawer-item">
                <img src={item.imageUrl} alt={item.name} />
                <div style={{ flex: 1, minInlineSize: 0 }}>
                  <a
                    href={`/product/${encodeURIComponent(item.productId)}`}
                    style={{ fontWeight: 700, fontSize: "0.88rem", color: "#0f172a", textDecoration: "none", display: "block" }}
                    onClick={onClose}
                  >
                    {item.name}
                  </a>
                  <div style={{ fontSize: "0.76rem", color: "var(--text-muted)", marginBlock: "0.2rem" }}>
                    SKU: {item.sku} {item.variantLabel ? `• ${item.variantLabel}` : ""}
                  </div>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem", marginBlockStart: "0.45rem" }}>
                    <div className="qty-stepper" style={{ transform: "scale(0.9)", transformOrigin: "left" }}>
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
                    <strong style={{ color: "#7D192B", fontSize: "0.95rem" }}>
                      ${(item.price * item.qty).toFixed(2)}
                    </strong>
                    <button
                      type="button"
                      className="btn btn-outline"
                      aria-label={`Remove ${item.name}`}
                      style={{ minBlockSize: 30, padding: "0.2rem 0.45rem" }}
                      onClick={() => onRemoveItem(idx)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {cart.length > 0 && (
          <div className="cart-drawer-footer">
            <div style={{ display: "flex", justifyContent: "space-between", marginBlockEnd: "0.75rem", fontSize: "1rem" }}>
              <span>Subtotal</span>
              <strong style={{ color: "#7D192B", fontSize: "1.18rem" }}>${subtotal.toFixed(2)}</strong>
            </div>
            <div style={{ display: "grid", gap: "0.55rem" }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  onClose();
                  onPlaceDemoOrder();
                }}
              >
                Place Demo Order <ArrowRight size={16} />
              </button>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => {
                  onClose();
                  onNavigate("/cart");
                }}
              >
                View Full Cart Page
              </button>
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
}
