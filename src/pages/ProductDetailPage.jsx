import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Headphones,
  Search,
  ShieldCheck,
  ShoppingCart,
  ThumbsUp,
  Truck,
} from "lucide-react";
import { PRODUCTS } from "../data/catalog";
import { Carousel } from "../components/Carousel";
import { ProductCard } from "../components/ProductCard";

function buildDefaultReviews(product) {
  const specSummary = Object.entries(product.specs || {})
    .slice(0, 2)
    .map(([k, v]) => `${k}: ${v}`)
    .join(" • ");

  return [
    {
      id: `def-rev-1-${product.id}`,
      author: "Derrick W.",
      role: "Tunnel Operations Manager • Verified Buyer",
      date: "Oct 18, 2026",
      title: `Exact OEM fit for our ${product.subcategory} line`,
      body: `Installed #${product.sku} during morning preventive maintenance without needing any field modifications. Build quality from ${product.brand} matches factory tunnel specs${specSummary ? ` (${specSummary})` : ""}.`,
      helpful: 7,
    },
    {
      id: `def-rev-2-${product.id}`,
      author: "Hannah R.",
      role: "Regional Maintenance Lead • Verified Buyer",
      date: "Sep 29, 2026",
      title: "Zero downtime swap & reliable local stock",
      body: `We keep two spares of ${product.name} in our backroom bin. Fast shipping from Sonny's regional warehouse kept our express tunnel running at full throughput.`,
      helpful: 4,
    },
  ];
}

function buildDefaultQa(product) {
  const firstSpec = Object.entries(product.specs || {}).find(([k]) => k !== "Brand");
  const specNote = firstSpec ? ` (${firstSpec[0]}: ${firstSpec[1]})` : "";

  return [
    {
      id: `def-qa-1-${product.id}`,
      author: "Carlos M.",
      date: "Oct 24, 2026",
      question: `Is #${product.sku} a direct drop-in replacement for existing Sonny's ${product.subcategory} assemblies?`,
      answer: `Yes. ${product.name} (${product.brand} #${product.sku}) matches OEM dimensions and mounting geometry${specNote} for direct replacement on compatible ${product.category} equipment.`,
      answeredBy: "Sonny's Technical Support",
    },
    {
      id: `def-qa-2-${product.id}`,
      author: "Brett K.",
      date: "Oct 05, 2026",
      question: "Are mounting fasteners or adapters required separately during installation?",
      answer: `All standard hardware included by ${product.brand} ships in the box. We recommend inspecting adjacent seals, clamps, or couplers at the same time and torquing fasteners evenly to manufacturer spec.`,
      answeredBy: "Sonny's Technical Support",
    },
    {
      id: `def-qa-3-${product.id}`,
      author: "Monica T.",
      date: "Sep 14, 2026",
      question: `How often should operators inspect ${product.subcategory.toLowerCase()} components for wear?`,
      answer:
        "Inspect during weekly tunnel walk-throughs (or every 15,000 vehicles) for debris, alignment drift, or chemical buildup to maximize component life.",
      answeredBy: "Sonny's Equipment Specialist",
    },
  ];
}

export function ProductDetailPage({
  productId,
  communityState,
  onToggleHelpful,
  onSubmitCommunity,
  onAddToCart,
}) {
  const product = PRODUCTS.find((p) => p.id === productId) || PRODUCTS[0];
  const [selectedLength, setSelectedLength] = useState(null);
  const [selectedColor, setSelectedColor] = useState(null);
  const [qty, setQty] = useState(1);
  const [commTab, setCommTab] = useState("all");
  const [commSearch, setCommSearch] = useState("");

  // Quote request state (for quote-only equipment, UX-15)
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [quoteSent, setQuoteSent] = useState(false);

  // Rating-free community form state
  const [subType, setSubType] = useState("question");
  const [authorName, setAuthorName] = useState("");
  const [bodyText, setBodyText] = useState("");

  useEffect(() => {
    setSelectedLength(null);
    setSelectedColor(null);
    setQty(1);
    setCommTab("all");
    setCommSearch("");
    setQuoteOpen(false);
    setQuoteSent(false);
  }, [productId]);

  const stored = communityState[product.id] || { reviews: [], qa: [], helpfulVotes: {} };
  const baseReviews = product.reviews?.length ? product.reviews : buildDefaultReviews(product);
  const baseQa = product.qa?.length ? product.qa : buildDefaultQa(product);

  const cq = commSearch.trim().toLowerCase();
  const reviews = [...stored.reviews, ...baseReviews].filter(
    (r) =>
      !cq ||
      r.title.toLowerCase().includes(cq) ||
      r.body.toLowerCase().includes(cq) ||
      r.author.toLowerCase().includes(cq)
  );
  const qaList = [...stored.qa, ...baseQa].filter(
    (q) =>
      !cq ||
      q.question.toLowerCase().includes(cq) ||
      q.answer.toLowerCase().includes(cq) ||
      q.author.toLowerCase().includes(cq)
  );
  const helpfulVotes = stored.helpfulVotes || {};

  const isConfigurable = product.type === "configurable" && product.options?.length > 0;
  let resolvedPrice = product.price;
  let resolvedSku = product.sku;
  let isReadyToAdd = true;
  let missingMsg = "";

  if (isConfigurable) {
    const lenOpt = product.options.find((o) => o.id === "length");
    const colOpt = product.options.find((o) => o.id === "color");

    if (selectedLength) {
      const foundLen = lenOpt?.values.find((v) => v.value === selectedLength);
      if (foundLen?.price) resolvedPrice = foundLen.price;
    }

    const missing = [];
    if (lenOpt && !selectedLength) missing.push(lenOpt.label);
    if (colOpt && !selectedColor) missing.push(colOpt.label);

    if (missing.length) {
      isReadyToAdd = false;
      missingMsg = `Select ${missing.join(" and ")} to lock in exact SKU and enable Add to Cart.`;
    } else if (colOpt?.skuMap) {
      resolvedSku = colOpt.skuMap[`${selectedLength}|${selectedColor}`] || `${product.sku}-${selectedLength}`;
    }
  }

  const availableColors = isConfigurable
    ? product.options.find((o) => o.id === "color")?.valuesByLength?.[
        selectedLength || product.options.find((o) => o.id === "length")?.values[0]?.value
      ] || []
    : [];

  const sameCatRelated = PRODUCTS.filter((p) => p.id !== product.id && p.category === product.category);
  const otherRelated = PRODUCTS.filter((p) => p.id !== product.id && p.category !== product.category);
  const related = [...sameCatRelated, ...otherRelated].slice(0, 8);

  const handleLengthSelect = (val) => {
    setSelectedLength(val);
    const allowed = product.options.find((o) => o.id === "color")?.valuesByLength?.[val] || [];
    if (!allowed.includes(selectedColor)) setSelectedColor(null);
  };

  // Volume discount tier calculation
  const discountRate = qty >= 10 ? 0.1 : qty >= 5 ? 0.05 : 0;
  const discountedUnitPrice = Number((resolvedPrice * (1 - discountRate)).toFixed(2));
  const totalEstimate = Number((discountedUnitPrice * qty).toFixed(2));

  const handleAdd = () => {
    if (!isReadyToAdd) return;
    if (isConfigurable) {
      onAddToCart(product, qty, {
        label: `${selectedLength} / ${selectedColor}`,
        price: discountedUnitPrice,
        sku: resolvedSku,
      });
    } else {
      onAddToCart({ ...product, price: discountedUnitPrice }, qty);
    }
  };

  const handleCommunitySubmit = (e) => {
    e.preventDefault();
    if (!authorName.trim() || !bodyText.trim()) return;
    onSubmitCommunity(product.id, {
      type: subType,
      author: authorName.trim(),
      body: bodyText.trim(),
    });
    setAuthorName("");
    setBodyText("");
  };

  const specEntries = Object.entries(product.specs || {});

  return (
    <>
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <a href="/">Home</a> <span>›</span>
        <a href="/shop">Shop</a> <span>›</span>
        <a href={`/products?category=${encodeURIComponent(product.category)}`}>{product.category}</a>{" "}
        <span>›</span>
        <span>{product.name}</span>
      </nav>

      {/* Unified 3-Zone Product Showcase Stage (No fragmented unequal cards) */}
      <section className="pdp-main-stage">
        <div className="pdp-3col">
          {/* Zone 1: Clean Visual Media Gallery */}
          <div className="pdp-gallery-col">
            <div className="pdp-media">
              <img src={product.imageUrl} alt={product.name} />
            </div>
            <div className="pdp-gallery-highlights">
              <span>
                <ShieldCheck size={15} color="#004c97" /> OEM Verified Fitment
              </span>
              {product.specTag && <span className="spec-tag">{product.specTag}</span>}
            </div>
          </div>

          {/* Zone 2: Clean Amazon-Style Center Column (Brand -> Title -> Price -> Service Strip -> Key Specs -> About This Item) */}
          <div className="pdp-details-col">
            <div className="pdp-top-meta-line">
              <a href={`/products?brand=${encodeURIComponent(product.brand)}`} className="pdp-brand-link">
                Visit the {product.brand} Store
              </a>
              <span
                className={`badge ${
                  product.stockTone === "success"
                    ? "badge--success"
                    : product.stockTone === "warning"
                    ? "badge--warning"
                    : "badge--info"
                }`}
              >
                {product.stockBadge}
              </span>
              {product.clearance && <span className="badge badge--burgundy">Clearance Deal</span>}
            </div>

            <h1 className="pdp-title">{product.name}</h1>

            <div className="pdp-sku-row">
              <span>
                <strong>Part #:</strong> {resolvedSku}
              </span>
              <span>
                <strong>Department:</strong> {product.subcategory}
              </span>
            </div>

            <div className="pdp-price-block">
              <div className="pdp-price-header">
                <span className="pdp-price-highlight">
                  {isConfigurable && !selectedLength ? product.priceDisplay : `$${discountedUnitPrice.toFixed(2)}`}
                </span>
                {discountRate > 0 && (
                  <span className="badge badge--success">Save {Math.round(discountRate * 100)}% (Bulk Tier)</span>
                )}
              </div>
              <div className="pdp-price-subnote">
                Direct Factory Pricing • Save 5% on 5+ units or 10% on 10+ units
              </div>
            </div>

            {/* Clean Amazon-style 3-badge service strip */}
            <div className="pdp-service-strip" aria-label="Service guarantees">
              <div className="pdp-service-item">
                <Truck size={18} color="#004c97" />
                <span>Fast Regional Dispatch</span>
              </div>
              <div className="pdp-service-item">
                <ShieldCheck size={18} color="#004c97" />
                <span>OEM Fitment Guaranteed</span>
              </div>
              <div className="pdp-service-item">
                <Headphones size={18} color="#004c97" />
                <span>Live Tech Support</span>
              </div>
            </div>

            {isConfigurable && (
              <div className="pdp-configurator">
                <div className="config-group">
                  <label>
                    {product.options[0].label} <span style={{ color: "var(--danger)" }}>*</span>
                  </label>
                  <div className="pill-options">
                    {product.options[0].values.map((v) => (
                      <button
                        key={v.value}
                        type="button"
                        className="pill-option"
                        aria-pressed={selectedLength === v.value}
                        onClick={() => handleLengthSelect(v.value)}
                      >
                        {v.label} (${v.price.toFixed(2)})
                      </button>
                    ))}
                  </div>
                </div>

                <div className="config-group">
                  <label>
                    {product.options[1].label} <span style={{ color: "var(--danger)" }}>*</span>
                  </label>
                  <div className="pill-options">
                    {availableColors.map((c) => (
                      <button
                        key={c}
                        type="button"
                        className="pill-option"
                        aria-pressed={selectedColor === c}
                        onClick={() => setSelectedColor(c)}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {!isReadyToAdd && (
              <div className="pdp-validation-hint" role="alert">
                <AlertTriangle size={18} />
                <span>{missingMsg}</span>
              </div>
            )}

            {/* Clean key-value summary table */}
            <div className="pdp-amazon-kv">
              {specEntries.slice(0, 4).map(([k, v]) => (
                <div key={k} className="pdp-amazon-kv__row">
                  <span className="pdp-amazon-kv__key">{k}</span>
                  <span className="pdp-amazon-kv__val">{v}</span>
                </div>
              ))}
            </div>

            {/* Scannable Amazon "About this item" bullets */}
            <div className="pdp-about-item">
              <h3>About this item</h3>
              <ul>
                <li>Engineered by <strong>{product.brand}</strong> for reliable uptime in commercial car wash tunnels.</li>
                <li>Direct replacement part (#{resolvedSku}) built to factory dimensions for {product.subcategory}.</li>
                <li>Backed by Sonny&apos;s warehouse inventory ({product.inventory.network} units network-wide) and phone technical fitment support.</li>
              </ul>
            </div>
          </div>

          {/* Zone 3: Authoritative Purchase & Fulfillment Buy Box (Mobile UX-05 Priority) */}
          <aside className="pdp-buybox-col" aria-label="Purchase options and delivery">
            <div className="pdp-buybox">
              <div className="pdp-buybox__header">Order Summary</div>

              <div className="pdp-buybox__price-row">
                <span className="pdp-buybox__price">
                  {isConfigurable && !selectedLength ? product.priceDisplay : `$${totalEstimate.toFixed(2)}`}
                </span>
                {qty > 1 && product.type !== "quote" && (
                  <span className="pdp-buybox__unit">(${discountedUnitPrice.toFixed(2)} / unit)</span>
                )}
              </div>

              <div className="pdp-stock-panel">
                <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", color: "var(--success)", fontWeight: 700 }}>
                  <Truck size={16} />
                  <span>{product.deliveryEstimate}</span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", color: "var(--text-secondary)", fontSize: "0.84rem" }}>
                  <CheckCircle2 size={15} color="#004c97" />
                  <span>
                    <strong>{product.inventory.local}</strong> Local • <strong>{product.inventory.network}</strong> Network Stock
                  </span>
                </div>
              </div>

              {product.type !== "quote" && (
                <div className="pdp-price-range-box" aria-label="Interactive Quantity and Volume Price Tier Selector">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                    <label htmlFor="pdp-price-slider" style={{ fontWeight: 700, fontSize: "0.84rem", color: "var(--navy-900)" }}>
                      Volume Tier Estimator
                    </label>
                    <span className={`badge ${discountRate > 0 ? "badge--success" : "badge--info"}`}>
                      {discountRate === 0.1
                        ? "10+ Units: 10% Off"
                        : discountRate === 0.05
                        ? "5–9 Units: 5% Off"
                        : "Standard (1–4)"}
                    </span>
                  </div>

                  <input
                    id="pdp-price-slider"
                    type="range"
                    min="1"
                    max="25"
                    value={Math.min(25, qty)}
                    onChange={(e) => setQty(Number(e.target.value))}
                    style={{ inlineSize: "100%", accentColor: "#7D192B", cursor: "pointer", marginBlock: "0.5rem" }}
                  />

                  <div className="price-quick-pills">
                    {[
                      { label: "1–4", val: 1 },
                      { label: "5–9 (-5%)", val: 5 },
                      { label: "10+ (-10%)", val: 10 },
                    ].map((tier) => (
                      <button
                        key={tier.label}
                        type="button"
                        className={`price-quick-btn ${
                          (qty >= 10 && tier.val === 10) ||
                          (qty >= 5 && qty < 10 && tier.val === 5) ||
                          (qty < 5 && tier.val === 1)
                            ? "is-active"
                            : ""
                        }`}
                        onClick={() => setQty(tier.val)}
                      >
                        {tier.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {product.type === "quote" ? (
                <div>
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ inlineSize: "100%" }}
                    onClick={() => setQuoteOpen((o) => !o)}
                  >
                    {quoteOpen ? "Hide Quote Form" : "Request Equipment Quote"}
                  </button>
                  {quoteOpen && (
                    <form
                      className="feedback-form"
                      style={{ marginBlockStart: "0.75rem" }}
                      onSubmit={(e) => {
                        e.preventDefault();
                        setQuoteSent(true);
                      }}
                    >
                      {quoteSent ? (
                        <div style={{ color: "var(--success)", fontWeight: 700, fontSize: "0.9rem" }}>
                          ✓ Quote request submitted for {product.sku}. A specialist will follow up within 1 business day.
                        </div>
                      ) : (
                        <>
                          <strong style={{ fontSize: "0.9rem", color: "var(--navy-900)" }}>
                            Quote Request — {product.sku}
                          </strong>
                          <input type="text" required placeholder="Name / Wash Facility" />
                          <input type="email" required placeholder="Work Email" />
                          <button type="submit" className="btn btn-secondary">
                            Submit Quote Request
                          </button>
                        </>
                      )}
                    </form>
                  )}
                </div>
              ) : (
                <div className="pdp-buy-row">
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
                    style={{ flex: 1 }}
                    disabled={!isReadyToAdd}
                    onClick={handleAdd}
                  >
                    <ShoppingCart size={18} />
                    {isReadyToAdd ? "Add to Cart" : "Select Options"}
                  </button>
                </div>
              )}

              <div className="pdp-support-callout">
                <div style={{ display: "flex", alignItems: "center", gap: "0.55rem" }}>
                  <Headphones size={18} color="#004c97" />
                  <div style={{ fontSize: "0.82rem" }}>
                    <strong>Fitment Support:</strong> 1-800-327-8723
                  </div>
                </div>
                <a href="/tech-support" className="pdp-support-link">
                  Ask Specialist →
                </a>
              </div>
            </div>
          </aside>
        </div>
      </section>

      {/* Dedicated Structured Product Description & Technical Details BELOW Image & Price */}
      <section className="pdp-section pdp-description-section" aria-labelledby="desc-heading">
        <div className="pdp-desc-grid">
          <div className="pdp-desc-prose">
            <h2 id="desc-heading" className="section-title">
              Product Description
            </h2>
            <p className="pdp-desc-lead">{product.shortDescription}</p>
            <p className="pdp-desc-body">
              Designed specifically for high-throughput car wash operations, the{" "}
              <strong>{product.name}</strong> (SKU: <strong>{resolvedSku}</strong>) maintains consistent performance across continuous wet, chemical, and high-pressure tunnel environments.
            </p>
            <ul className="pdp-desc-checklist">
              <li>
                <CheckCircle2 size={16} color="#0f766e" />
                <span>
                  <strong>Direct OEM Fitment:</strong> Built for {product.subcategory} assemblies within {product.category} systems.
                </span>
              </li>
              <li>
                <CheckCircle2 size={16} color="#0f766e" />
                <span>
                  <strong>Minimal Downtime Replacement:</strong> Standardized mounting and port geometry for quick bay changeovers.
                </span>
              </li>
              <li>
                <CheckCircle2 size={16} color="#0f766e" />
                <span>
                  <strong>Verified Regional Fulfillment:</strong> {product.deliveryEstimate} ({product.inventory.local} units local stock).
                </span>
              </li>
            </ul>
          </div>

          <div className="pdp-desc-specs">
            <h2 className="section-title" style={{ marginBlockEnd: "0.75rem" }}>
              Technical Details
            </h2>
            <table className="specs-table">
              <tbody>
                <tr>
                  <th scope="row">Manufacturer</th>
                  <td>{product.brand}</td>
                </tr>
                <tr>
                  <th scope="row">Part Number</th>
                  <td>{resolvedSku}</td>
                </tr>
                <tr>
                  <th scope="row">Category</th>
                  <td>{product.category}</td>
                </tr>
                <tr>
                  <th scope="row">Equipment Group</th>
                  <td>{product.subcategory}</td>
                </tr>
                {specEntries
                  .filter(([k]) => !["Brand", "Part Number", "Category", "Department"].includes(k))
                  .map(([k, v]) => (
                    <tr key={k}>
                      <th scope="row">{k}</th>
                      <td>{v}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Non-Boxy Operator Field Notes & Technical Q&A (Populated for every product, Rating-Free) */}
      <section className="pdp-section" aria-labelledby="community-heading">
        <div className="pdp-editorial-header">
          <div>
            <h2 id="community-heading" className="section-title">
              Operator Notes &amp; Technical Q&amp;A
            </h2>
            <p className="section-subtitle">
              Verified tunnel operator installation reports and Sonny&apos;s engineering answers.
            </p>
          </div>

          <div className="sidebar-search-wrap" style={{ minInlineSize: "min(270px, 100%)" }}>
            <Search size={14} color="#004c97" />
            <input
              type="search"
              placeholder="Search questions & field notes..."
              value={commSearch}
              onChange={(e) => setCommSearch(e.target.value)}
              aria-label="Search customer reviews and technical Q&A"
            />
          </div>
        </div>

        <div className="community-tabs" role="tablist">
          <button
            type="button"
            className="tab-btn"
            role="tab"
            aria-selected={commTab === "all"}
            onClick={() => setCommTab("all")}
          >
            All ({reviews.length + qaList.length})
          </button>
          <button
            type="button"
            className="tab-btn"
            role="tab"
            aria-selected={commTab === "qa"}
            onClick={() => setCommTab("qa")}
          >
            Technical Q&amp;A ({qaList.length})
          </button>
          <button
            type="button"
            className="tab-btn"
            role="tab"
            aria-selected={commTab === "reviews"}
            onClick={() => setCommTab("reviews")}
          >
            Operator Notes ({reviews.length})
          </button>
        </div>

        <div className="community-grid">
          <div className="editorial-feed">
            {(commTab === "all" || commTab === "qa") &&
              qaList.map((q) => (
                <article key={q.id} className="editorial-item">
                  <div className="editorial-item__head">
                    <span className="editorial-tag editorial-tag--burgundy">Technical Q&amp;A</span>
                    <span className="editorial-date">{q.date}</span>
                  </div>
                  <h3 className="editorial-item__title">Q: {q.question}</h3>
                  <div className="editorial-item__meta">
                    Asked by <strong>{q.author}</strong>
                  </div>
                  <div className="qa-answer-editorial">
                    <strong>A ({q.answeredBy}):</strong> {q.answer}
                  </div>
                </article>
              ))}

            {(commTab === "all" || commTab === "reviews") &&
              reviews.map((r) => {
                const voteCount = (r.helpful || 0) + (helpfulVotes[r.id] ? 1 : 0);
                return (
                  <article key={r.id} className="editorial-item">
                    <div className="editorial-item__head">
                      <span className="editorial-tag editorial-tag--blue">Operator Field Note</span>
                      <span className="editorial-date">{r.date}</span>
                    </div>
                    <h3 className="editorial-item__title">{r.title}</h3>
                    <div className="editorial-item__meta">
                      <strong>{r.author}</strong> • {r.role}
                    </div>
                    <p className="editorial-item__body">{r.body}</p>
                    <button
                      type="button"
                      className={`helpful-pill ${helpfulVotes[r.id] ? "is-voted" : ""}`}
                      onClick={() => onToggleHelpful(product.id, r.id)}
                    >
                      <ThumbsUp size={13} />
                      Helpful ({voteCount})
                    </button>
                  </article>
                );
              })}

            {reviews.length + qaList.length === 0 && (
              <p style={{ color: "var(--text-secondary)", paddingBlock: "1rem" }}>
                No questions or notes matched &ldquo;{commSearch}&rdquo;. Try clearing your search filter.
              </p>
            )}
          </div>

          <form className="editorial-form" onSubmit={handleCommunitySubmit}>
            <h3 style={{ margin: 0, fontSize: "1.05rem", color: "var(--navy-900)" }}>
              Ask a Question or Share Fitment Notes
            </h3>
            <div className="form-field">
              <label htmlFor="comm-type">Submission Type</label>
              <select
                id="comm-type"
                value={subType}
                onChange={(e) => setSubType(e.target.value)}
              >
                <option value="question">Ask Technical Question</option>
                <option value="review">Share Operator Field Note</option>
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="comm-name">Your Name</label>
              <input
                id="comm-name"
                type="text"
                required
                placeholder="e.g. Alex M."
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="comm-text">
                {subType === "review" ? "Installation & Field Feedback" : "Your Technical Question"}
              </label>
              <textarea
                id="comm-text"
                rows={3}
                required
                placeholder="Ask about compatibility, thread size, or share installation details..."
                value={bodyText}
                onChange={(e) => setBodyText(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-secondary">
              Post {subType === "review" ? "Field Note" : "Question"}
            </button>
          </form>
        </div>
      </section>

      {/* Auto-Scrolling Related Products (gently glides, pauses on hover/focus) */}
      <div style={{ marginBlockStart: "2rem" }}>
        <Carousel
          ariaLabel="You May Also Like"
          title="You May Also Like"
          subtitle="Explore compatible replacement parts — gently auto-scrolling (pauses on hover)."
          autoScroll
          autoScrollIntervalMs={3400}
          slideCount={related.length}
        >
          {related.map((rel) => (
            <ProductCard key={rel.id} product={rel} onAddToCart={onAddToCart} isSlide />
          ))}
        </Carousel>
      </div>
    </>
  );
}
