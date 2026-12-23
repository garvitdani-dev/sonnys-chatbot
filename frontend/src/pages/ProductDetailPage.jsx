import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ChevronDown,
  ChevronLeft,
  HelpCircle,
  Mail,
  MapPin,
  Printer,
  Share2,
} from "lucide-react";
import { PRODUCTS } from "../data/catalog";
import {
  formatHeaderLocationLabel,
  getProductWarehouseInfo,
  resolveZipLocation,
  validatePostalCode,
} from "../data/locations";
import { AddressRadioDropdown } from "../components/AddressRadioDropdown";
import { ProductCard } from "../components/ProductCard";

export function ProductDetailPage({
  variant = "prototype-1",
  productId,
  location,
  communityState,
  onSubmitCommunity,
  onAddToCart,
}) {
  const product = PRODUCTS.find((p) => p.id === productId) || PRODUCTS[0];
  const [selectedLength, setSelectedLength] = useState(null);
  const [selectedColor, setSelectedColor] = useState(null);
  const [qty, setQty] = useState(1);
  const [activeThumb, setActiveThumb] = useState(0);
  const [listMenuOpen, setListMenuOpen] = useState(false);
  const [addedToListMsg, setAddedToListMsg] = useState("");
  const listWrapRef = useRef(null);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [quoteSent, setQuoteSent] = useState(false);
  const [qaFormOpen, setQaFormOpen] = useState(false);
  const [authorName, setAuthorName] = useState("");
  const [questionText, setQuestionText] = useState("");
  const [pdpPostalInput, setPdpPostalInput] = useState(location?.zip || "33896");
  const [pdpOverrideLocation, setPdpOverrideLocation] = useState(null);
  const [pdpError, setPdpError] = useState("");
  const [pdpDropdownOpen, setPdpDropdownOpen] = useState(false);
  const pdpDropdownRef = useRef(null);

  useEffect(() => {
    setSelectedLength(null);
    setSelectedColor(null);
    setQty(1);
    setActiveThumb(0);
    setListMenuOpen(false);
    setAddedToListMsg("");
    setQuoteOpen(false);
    setQuoteSent(false);
    setQaFormOpen(false);
    setPdpOverrideLocation(null);
    setPdpPostalInput(location?.zip || "33896");
    setPdpError("");
    setPdpDropdownOpen(false);
  }, [productId, location?.addressId, location?.zip]);

  useEffect(() => {
    if (!pdpDropdownOpen) return undefined;
    const handleOutside = (e) => {
      if (pdpDropdownRef.current && !pdpDropdownRef.current.contains(e.target)) {
        setPdpDropdownOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === "Escape") setPdpDropdownOpen(false);
    };
    document.addEventListener("pointerdown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("pointerdown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [pdpDropdownOpen]);

  useEffect(() => {
    if (!listMenuOpen) return undefined;
    const handleOutside = (e) => {
      if (listWrapRef.current && !listWrapRef.current.contains(e.target)) {
        setListMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [listMenuOpen]);

  const activePdpLocation = pdpOverrideLocation || location;
  const whInfo = getProductWarehouseInfo(product, activePdpLocation);
  const isConfigurable = product.type === "configurable" && product.options?.length > 0;
  const activePriceFactor = whInfo.isFallbackLargestWarehouse
    ? 1.0
    : whInfo.activeWarehouse.priceFactor;

  let resolvedPrice = whInfo.regionalPrice || product.price;
  let resolvedSku = product.sku;
  let isReadyToAdd = true;
  let missingMsg = "";

  if (isConfigurable) {
    const lenOpt = product.options.find((o) => o.id === "length");
    const colOpt = product.options.find((o) => o.id === "color");

    if (selectedLength) {
      const foundLen = lenOpt?.values.find((v) => v.value === selectedLength);
      if (foundLen?.price) {
        resolvedPrice = Number((foundLen.price * activePriceFactor).toFixed(2));
      }
    }

    const missing = [];
    if (lenOpt && !selectedLength) missing.push(lenOpt.label);
    if (colOpt && !selectedColor) missing.push(colOpt.label);

    if (missing.length) {
      isReadyToAdd = false;
      missingMsg = `Select ${missing.join(" and ")} to enable Add to Cart.`;
    } else if (colOpt?.skuMap) {
      resolvedSku = colOpt.skuMap[`${selectedLength}|${selectedColor}`] || `${product.sku}-${selectedLength}`;
    }
  }

  const availableColors = isConfigurable
    ? product.options.find((o) => o.id === "color")?.valuesByLength?.[
        selectedLength || product.options.find((o) => o.id === "length")?.values[0]?.value
      ] || []
    : [];

  const handleLengthSelect = (val) => {
    setSelectedLength(val);
    const allowed = product.options.find((o) => o.id === "color")?.valuesByLength?.[val] || [];
    if (!allowed.includes(selectedColor)) setSelectedColor(null);
  };

  const handleAdd = () => {
    if (!isReadyToAdd) return;
    if (isConfigurable) {
      onAddToCart(
        { ...product, deliveryEstimate: whInfo.deliveryEstimate },
        qty,
        {
          label: `${selectedLength} / ${selectedColor}`,
          price: resolvedPrice,
          sku: resolvedSku,
        }
      );
    } else {
      onAddToCart(
        {
          ...product,
          price: resolvedPrice,
          deliveryEstimate: whInfo.deliveryEstimate,
        },
        qty
      );
    }
  };

  const stored = communityState?.[product.id] || { qa: [] };
  const qaList = [...(stored.qa || []), ...(product.qa || [])];

  const sameCatRelated = PRODUCTS.filter((p) => p.id !== product.id && p.category === product.category);
  const otherRelated = PRODUCTS.filter((p) => p.id !== product.id && p.category !== product.category);
  const related = [...sameCatRelated, ...otherRelated].slice(0, 5);

  const specEntries = Object.entries(product.specs || {});
  const thumbs = [product.imageUrl];

  const handlePdpLocationCheck = (e) => {
    e.preventDefault();
    const trimmed = pdpPostalInput.trim();
    const validation = validatePostalCode(trimmed);

    if (!validation.valid) {
      setPdpError(validation.error);
      return;
    }

    setPdpError("");
    if (validation.isEmpty) {
      setPdpOverrideLocation(null);
      setPdpPostalInput(location?.zip || "33896");
      return;
    }
    if (trimmed === (location?.zip || "")) {
      setPdpOverrideLocation(null);
      return;
    }
    setPdpOverrideLocation(resolveZipLocation(trimmed));
  };

  const handleAskSubmit = (e) => {
    e.preventDefault();
    if (!authorName.trim() || !questionText.trim()) return;
    onSubmitCommunity?.(product.id, {
      type: "question",
      author: authorName.trim(),
      body: questionText.trim(),
    });
    setAuthorName("");
    setQuestionText("");
    setQaFormOpen(false);
  };

  const mobileBackLabel =
    product.subcategory && product.subcategory !== product.category
      ? product.subcategory
      : product.category;
  const mobileBackHref =
    product.subcategory && product.subcategory !== product.category
      ? `/products?category=${encodeURIComponent(product.category)}`
      : `/products?category=${encodeURIComponent(product.category)}`;

  return (
    <div className="exact-pdp-page">
      <nav className="breadcrumbs pdp-breadcrumbs-desktop" aria-label="Breadcrumb">
        <a href="/">Home</a> <span>&gt;</span>
        <a href="/shop">Shop</a> <span>&gt;</span>
        <a href={`/products?category=${encodeURIComponent(product.category)}`}>
          {product.category}
        </a>{" "}
        <span>&gt;</span>
        {product.subcategory && product.subcategory !== product.category && (
          <>
            <span>{product.subcategory}</span> <span>&gt;</span>
          </>
        )}
        <span>{product.name}</span>
      </nav>

      <a href={mobileBackHref} className="pdp-mobile-back">
        <ChevronLeft size={16} aria-hidden="true" />
        <span>Back To {mobileBackLabel}</span>
      </a>

      {/* Main 2-Column Sonny's Direct Product View */}
      <section className="exact-pdp-top">
        {/* Title, Item #, Brand & Warehouse Inventory (right column on desktop, top above image on mobile) */}
        <div className="exact-pdp-header-info">
          <h1 className="exact-pdp-title">{product.name}</h1>

          <div className="exact-pdp-item-brand">
            <span>
              <strong>ITEM #:</strong> {resolvedSku}
            </span>
            <span>
              <strong>BRAND:</strong>{" "}
              <a href={`/products?brand=${encodeURIComponent(product.brand)}`}>
                {product.brand}
              </a>
            </span>
          </div>

          {/* Ticket 2: Green Inventory Line (exact match to Sonny's traditional PDP) */}
          <div className="exact-pdp-inventory" aria-label="Warehouse inventory">
            <span>
              Total Network Inventory: <strong>{whInfo.totalNetwork}</strong>
            </span>
            <span
              className={whInfo.localQty === 0 ? "is-zero" : ""}
              title={`Fulfilling from ${whInfo.activeWarehouse.name}`}
            >
              Local Warehouse Inventory: <strong>{whInfo.localQty}</strong>
            </span>
          </div>
        </div>

        {/* Left on Desktop / Middle on Mobile: Thumbnails + Main Image Box */}
        <div className={`exact-pdp-gallery ${thumbs.length <= 1 ? "is-single-image" : ""}`}>
          <div className="exact-pdp-thumbs" aria-label="Product thumbnails">
            {thumbs.map((src, idx) => (
              <button
                key={`${src}-${idx}`}
                type="button"
                className={`exact-pdp-thumb ${activeThumb === idx ? "is-active" : ""}`}
                onClick={() => setActiveThumb(idx)}
                aria-label={`View image ${idx + 1} of ${product.name}`}
              >
                <img src={src} alt="" />
              </button>
            ))}
          </div>

          <div className="exact-pdp-main-img">
            <img src={thumbs[activeThumb] || product.imageUrl} alt={product.name} />
          </div>
        </div>

        {/* Right on Desktop / Below Image on Mobile: Config, Price, Location Check, Qty, Cart, List */}
        <div className="exact-pdp-buy-info">

          {isConfigurable && (
            <div className="pdp-configurator" style={{ marginBlockEnd: "1rem" }}>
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
                      {v.label} (${Number(v.price * activePriceFactor).toFixed(2)})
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
              <AlertTriangle size={16} />
              <span>{missingMsg}</span>
            </div>
          )}

          {/* Price */}
          <div className="exact-pdp-price-row">
            <span className="exact-pdp-price">
              {isConfigurable && !selectedLength
                ? product.priceDisplay
                : product.type === "quote"
                ? "Request a Quote"
                : `$${resolvedPrice.toFixed(2)}`}
            </span>
          </div>

          {/* Product-Only Location Selector: Radio Dropdown on slash endpoint, Postal Check on prototypes 1-3 */}
          {variant === "slash" ? (
            <div className="pdp-location-bar" ref={pdpDropdownRef}>
              <div className="pdp-location-bar__row pdp-location-bar__row--dropdown">
                <span className="pdp-location-bar__label">
                  <MapPin size={14} aria-hidden="true" />
                  <span>Location:</span>
                </span>
                <div className="pdp-location-dropdown-anchor">
                  <button
                    type="button"
                    className="pdp-location-dropdown-trigger"
                    aria-expanded={pdpDropdownOpen}
                    onClick={() => setPdpDropdownOpen((o) => !o)}
                    aria-label={`Select shipping location for ${product.name}. Currently ${formatHeaderLocationLabel(
                      activePdpLocation
                    )}`}
                  >
                    <span className="pdp-location-dropdown-trigger__text">
                      {formatHeaderLocationLabel(activePdpLocation)}
                    </span>
                    <ChevronDown size={14} aria-hidden="true" />
                  </button>

                  {pdpDropdownOpen && (
                    <AddressRadioDropdown
                      selectedLocation={activePdpLocation}
                      name="slash-pdp-location"
                      align="start"
                      onSelectAddress={(addr) => {
                        setPdpOverrideLocation({
                          mode: "saved",
                          addressId: addr.id,
                          name: addr.name,
                          city: addr.city,
                          state: addr.state,
                          zip: addr.zip,
                          street: addr.street,
                          warehouseId: addr.warehouseId,
                          isServiceable: true,
                          isFallbackLargestWarehouse: false,
                        });
                        setPdpDropdownOpen(false);
                      }}
                    />
                  )}
                </div>
              </div>
            </div>
          ) : (
            <form className="pdp-location-bar" onSubmit={handlePdpLocationCheck}>
              <div className="pdp-location-bar__row">
                <span className="pdp-location-bar__label">
                  <MapPin size={14} aria-hidden="true" />
                  <label htmlFor="pdp-location-input">Location:</label>
                </span>
                <div className="pdp-location-group">
                  <input
                    id="pdp-location-input"
                    type="text"
                    inputMode="numeric"
                    maxLength={12}
                    placeholder="Postal code"
                    value={pdpPostalInput}
                    onChange={(e) => {
                      setPdpPostalInput(e.target.value);
                      if (pdpError) setPdpError("");
                    }}
                    aria-label={`Check ${product.name} availability and pricing for postal code`}
                    aria-invalid={Boolean(pdpError)}
                  />
                  <button type="submit" className="pdp-location-group__btn">
                    Check
                  </button>
                </div>
              </div>

              {pdpError ? (
                <div className="pdp-location-msg is-error" role="alert">
                  {pdpError}
                </div>
              ) : whInfo.isFallbackLargestWarehouse ? (
                <div className="pdp-location-msg is-coverage" role="status">
                  Out of service coverage — showing stock from {whInfo.largestWarehouse.shortName}.
                </div>
              ) : null}
            </form>
          )}

          {/* Quantity Pill + Yellow Pill ADD TO CART + Have a Question? */}
          {product.type === "quote" ? (
            <div className="exact-pdp-actions-row">
              <button
                type="button"
                className="exact-add-to-cart-btn"
                onClick={() => setQuoteOpen((o) => !o)}
              >
                {quoteOpen ? "HIDE QUOTE FORM" : "REQUEST A QUOTE"}
              </button>
              <a
                href="#qa"
                className="exact-question-link"
                onClick={(e) => {
                  e.preventDefault();
                  setQaFormOpen(true);
                  document.getElementById("qa")?.scrollIntoView({ behavior: "smooth" });
                }}
              >
                <HelpCircle size={16} />
                <span>Have a Question?</span>
              </a>
            </div>
          ) : (
            <div className="exact-pdp-actions-row">
              <div className="exact-qty-pill">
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
                className="exact-add-to-cart-btn"
                disabled={!isReadyToAdd}
                onClick={handleAdd}
              >
                ADD TO CART
              </button>

              <a
                href="#qa"
                className="exact-question-link"
                onClick={(e) => {
                  e.preventDefault();
                  setQaFormOpen(true);
                  document.getElementById("qa")?.scrollIntoView({ behavior: "smooth" });
                }}
              >
                <HelpCircle size={16} />
                <span>Have a Question?</span>
              </a>
            </div>
          )}

          {quoteOpen && (
            <form
              className="feedback-form"
              style={{ marginBlockEnd: "1rem", maxInlineSize: 420 }}
              onSubmit={(e) => {
                e.preventDefault();
                setQuoteSent(true);
              }}
            >
              {quoteSent ? (
                <div style={{ color: "var(--success)", fontWeight: 700, fontSize: "0.9rem" }}>
                  Quote request submitted for {product.sku}.
                </div>
              ) : (
                <>
                  <input type="text" required placeholder="Name / Wash Facility" />
                  <input type="email" required placeholder="Work Email" />
                  <button type="submit" className="btn-navy-solid">
                    Submit Quote Request
                  </button>
                </>
              )}
            </form>
          )}

          {/* Add to Shopping List + Circular Social Icons (matching sandbox screenshot) */}
          <div className="exact-pdp-list-share-row">
            <div className="exact-shopping-list-wrap" ref={listWrapRef}>
              <button
                type="button"
                className="exact-shopping-list-btn"
                onClick={() => setListMenuOpen((o) => !o)}
                aria-expanded={listMenuOpen}
              >
                <span>Add to Shopping List</span>
                <ChevronDown size={15} />
              </button>
              {listMenuOpen && (
                <div className="exact-shopping-list-menu">
                  {["Tunnel Wash Supplies", "Monthly Restock", "Favorites"].map((listName) => (
                    <button
                      key={listName}
                      type="button"
                      onClick={() => {
                        setListMenuOpen(false);
                        setAddedToListMsg(`Added to "${listName}"`);
                      }}
                    >
                      {listName}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="exact-social-row" aria-label="Share product">
              <button type="button" className="exact-social-btn" aria-label="Share on Facebook">
                f
              </button>
              <button type="button" className="exact-social-btn" aria-label="Email product">
                <Mail size={15} />
              </button>
              <button
                type="button"
                className="exact-social-btn"
                aria-label="Print specifications"
                onClick={() => window.print()}
              >
                <Printer size={15} />
              </button>
              <button type="button" className="exact-social-btn" aria-label="Share link">
                <Share2 size={15} />
              </button>
            </div>
          </div>

          {addedToListMsg && (
            <div style={{ fontSize: "0.82rem", color: "#15803d", fontWeight: 600, marginBlockStart: "0.45rem" }}>
              {addedToListMsg}
            </div>
          )}
        </div>
      </section>

      {/* Section: Specifications (exact blue underline + table) */}
      <section className="exact-pdp-section" id="specifications">
        <div className="exact-section-header">
          <h2>Specifications</h2>
          <div className="exact-section-rule">
            <span />
          </div>
        </div>

        <div className="exact-specs-layout">
          {product.usedOn?.length ? (
            <div className="exact-used-on">
              <div className="exact-used-on__title">USED ON:</div>
              {product.usedOn.map((u) => (
                <div key={u} className="exact-used-on__val">
                  {u}
                </div>
              ))}
            </div>
          ) : null}

          <table className="exact-specs-table">
            <tbody>
              <tr>
                <th scope="row">Brand</th>
                <td>{product.brand}</td>
              </tr>
              <tr>
                <th scope="row">Manufacturer Part #</th>
                <td>{resolvedSku}</td>
              </tr>
              {specEntries
                .filter(([k]) => !["Brand", "Manufacturer Part #", "Part Number"].includes(k))
                .map(([k, v]) => (
                  <tr key={k}>
                    <th scope="row">{k}</th>
                    <td>{v}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section: Detail */}
      <section className="exact-pdp-section" id="detail">
        <div className="exact-section-header">
          <h2>Detail</h2>
          <div className="exact-section-rule">
            <span />
          </div>
        </div>
        <p className="exact-detail-text">{product.shortDescription}</p>
      </section>

      {/* Section: Q&A */}
      <section className="exact-pdp-section" id="qa">
        <div className="exact-section-header">
          <h2>Q&amp;A</h2>
          <div className="exact-section-rule">
            <span />
          </div>
        </div>

        <div className="exact-qa-list">
          {qaList.length ? (
            qaList.map((q) => (
              <div key={q.id} className="exact-qa-item">
                <div className="exact-qa-q">
                  <strong>Q:</strong> {q.question}
                </div>
                <div className="exact-qa-a">
                  <strong>A:</strong> {q.answer}{" "}
                  <span style={{ color: "var(--text-muted)", fontSize: "0.82rem" }}>
                    — {q.answeredBy} ({q.date})
                  </span>
                </div>
              </div>
            ))
          ) : (
            <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem", margin: "0 0 0.75rem" }}>
              No questions have been asked about this part yet.
            </p>
          )}

          <button
            type="button"
            className="btn-pill-outline"
            onClick={() => setQaFormOpen((o) => !o)}
          >
            {qaFormOpen ? "Cancel" : "Ask a Question"}
          </button>

          {qaFormOpen && (
            <form
              className="feedback-form"
              style={{ marginBlockStart: "0.85rem", maxInlineSize: 480 }}
              onSubmit={handleAskSubmit}
            >
              <input
                type="text"
                required
                placeholder="Your Name"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
              />
              <textarea
                rows={3}
                required
                placeholder="Ask a question about compatibility or delivery..."
                value={questionText}
                onChange={(e) => setQuestionText(e.target.value)}
              />
              <button type="submit" className="btn-navy-solid" style={{ alignSelf: "flex-start" }}>
                Submit Question
              </button>
            </form>
          )}
        </div>
      </section>

      {/* Section: You May Also Like */}
      <section className="exact-pdp-section" id="you-may-also-like">
        <div className="exact-section-header">
          <h2>You May Also Like</h2>
          <div className="exact-section-rule">
            <span />
          </div>
        </div>

        <div className="product-grid-exact">
          {related.map((rel) => (
            <ProductCard
              key={rel.id}
              product={rel}
              location={location}
              onAddToCart={onAddToCart}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
