import { useEffect, useState } from "react";

export function TrackOrderPage({ orders, initialOrderId = "" }) {
  const [orderInput, setOrderInput] = useState(initialOrderId);
  const [searchedId, setSearchedId] = useState(initialOrderId);

  useEffect(() => {
    setOrderInput(initialOrderId);
    setSearchedId(initialOrderId);
  }, [initialOrderId]);

  const matchedOrder = searchedId ? orders[searchedId.trim().toUpperCase()] : null;

  const handleSubmit = (e) => {
    e.preventDefault();
    setSearchedId(orderInput);
  };

  return (
    <>
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <a href="/shop">Shop</a> <span>›</span> <span>Track Order</span>
      </nav>

      <div className="summary-card" style={{ maxInlineSize: 660, marginInline: "auto" }}>
        <h1 className="section-title" style={{ marginBlockEnd: "0.4rem" }}>
          Track Your Order
        </h1>
        <p style={{ marginTop: 0, color: "var(--text-secondary)" }}>
          Find your order number in your <strong>Sonny's Direct confirmation email</strong> (format:{" "}
          <code>SD-2026-XXXX</code>).
        </p>

        <form onSubmit={handleSubmit} style={{ display: "flex", flexWrap: "wrap", gap: "0.65rem", marginBlock: "1rem" }}>
          <div className="form-field" style={{ flex: 1, minInlineSize: 220 }}>
            <label htmlFor="order-number-input">Order Number</label>
            <input
              id="order-number-input"
              type="text"
              required
              placeholder="e.g. SD-2026-8492"
              value={orderInput}
              onChange={(e) => setOrderInput(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-primary" style={{ alignSelf: "flex-end" }}>
            Track Order
          </button>
        </form>

        <div style={{ fontSize: "0.84rem", color: "var(--text-secondary)", marginBlockEnd: "1rem" }}>
          Try sample order:{" "}
          <button
            type="button"
            className="btn btn-outline"
            style={{ minBlockSize: 30, padding: "0.2rem 0.6rem", fontSize: "0.8rem" }}
            onClick={() => {
              setOrderInput("SD-2026-8492");
              setSearchedId("SD-2026-8492");
            }}
          >
            SD-2026-8492
          </button>{" "}
          • Can't find your order? <a href="/tech-support">Contact Customer Support</a>
        </div>

        {searchedId && (
          matchedOrder ? (
            <div style={{ borderBlockStart: "1px solid var(--border)", paddingBlockStart: "1rem" }}>
              <span className="badge badge--success" style={{ marginBlockEnd: "0.5rem" }}>
                {matchedOrder.status}
              </span>
              <h2 style={{ margin: "0 0 0.25rem", fontSize: "1.1rem" }}>Order #{matchedOrder.id}</h2>
              <p style={{ margin: "0 0 0.75rem", fontSize: "0.9rem", color: "var(--text-secondary)" }}>
                {matchedOrder.eta} • Fulfilled from {matchedOrder.warehouse}
              </p>
              <ul style={{ margin: 0, paddingInlineStart: "1.25rem", fontSize: "0.88rem" }}>
                {matchedOrder.items.map((item, i) => (
                  <li key={i}>
                    {item.qty} × {item.name} (SKU: {item.sku})
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="pdp-validation-hint" role="alert">
              No order found matching "{searchedId}". Double-check your confirmation email or call 1-800-327-8723.
            </div>
          )
        )}
      </div>
    </>
  );
}
