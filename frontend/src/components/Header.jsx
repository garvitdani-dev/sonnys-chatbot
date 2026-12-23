import { useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  ChevronDown,
  MapPin,
  Search,
  ShoppingCart,
  User,
  Truck,
  Clock,
  Bookmark,
  Menu,
  X,
} from "lucide-react";
import { PRODUCTS, SITE_CONFIG } from "../data/catalog";
import { SAVED_ADDRESSES, WAREHOUSES, formatHeaderLocationLabel } from "../data/locations";

export function Header({
  variant = "prototype-1",
  currentRoute,
  cartCount,
  searchQuery,
  location,
  onSelectLocation,
  onOpenLocationModal,
  onShowToast,
  onSearchSubmit,
  onOpenVisualSearch,
  onOpenCartDrawer,
  onNavigate,
}) {
  const [openMenu, setOpenMenu] = useState(null);
  const [subnavOpen, setSubnavOpen] = useState(false);
  const [subnavQuery, setSubnavQuery] = useState("");
  const [inputVal, setInputVal] = useState(searchQuery || "");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const navRef = useRef(null);
  const searchRef = useRef(null);
  const subnavRef = useRef(null);
  const mobileNavRef = useRef(null);

  useEffect(() => {
    setInputVal(searchQuery || "");
  }, [searchQuery]);

  useEffect(() => {
    const onDocClick = (e) => {
      if (navRef.current && !navRef.current.contains(e.target)) {
        setOpenMenu(null);
      }
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setShowSuggestions(false);
      }
      if (subnavRef.current && !subnavRef.current.contains(e.target)) {
        setSubnavOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setSubnavOpen(false);
      }
    };
    document.addEventListener("pointerdown", onDocClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onDocClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const q = inputVal.trim().toLowerCase();
  const suggestions =
    q.length >= 2
      ? PRODUCTS.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.sku.toLowerCase().includes(q) ||
            p.brand.toLowerCase().includes(q) ||
            p.category.toLowerCase().includes(q)
        ).slice(0, 5)
      : [];

  const filteredSubnavAddresses = useMemo(() => {
    const sq = subnavQuery.trim().toLowerCase();
    if (!sq) return SAVED_ADDRESSES;
    return SAVED_ADDRESSES.filter((addr) =>
      [addr.name, addr.label, addr.street, addr.city, addr.state, addr.zip]
        .join(" ")
        .toLowerCase()
        .includes(sq)
    );
  }, [subnavQuery]);

  const handleSubmit = (e) => {
    e.preventDefault();
    setShowSuggestions(false);
    onSearchSubmit(inputVal.trim());
  };

  return (
    <header className="site-header">
      {/* Tier 1: Sonny's Blue Utility Bar */}
      <div className="utility-bar">
        <div className="header-shell utility-bar__inner">
          <a
            className="utility-bar__promo"
            href="https://sonnysdirect.com/lrn_car_wash_index"
            target="_blank"
            rel="noopener noreferrer"
          >
            <span className="hide-mobile">ARE YOU A NEW INVESTOR? WE ARE HERE TO HELP! </span>
            <span style={{ color: "#ffe047", textDecoration: "underline" }}>NEW INVESTOR GUIDE</span>
          </a>
          <div className="utility-bar__links">
            <a
              className="hide-mobile"
              href="https://sonnysdirect.com/login.php?action=create_account&show_tpa"
              target="_blank"
              rel="noopener noreferrer"
            >
              CREATE ACCOUNT
            </a>
            <a href="/tech-support">
              CONTACT US: <strong>{SITE_CONFIG.supportPhone}</strong>
            </a>
            <span className="hide-mobile" aria-hidden="true" style={{ opacity: 0.5 }}>
              |
            </span>
            <a
              className="hide-mobile"
              href="https://sonnysdirect.com/abt_car_wash_index"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "#ffe047", fontWeight: 700 }}
            >
              ABOUT US
            </a>
            {variant === "prototype-1" && (
              <>
                <span aria-hidden="true" style={{ opacity: 0.45 }}>
                  |
                </span>
                <button
                  type="button"
                  className="utility-location-btn"
                  onClick={onOpenLocationModal}
                  title={formatHeaderLocationLabel(location)}
                  aria-label={`Change shipping address. Currently ${formatHeaderLocationLabel(location)}`}
                >
                  <MapPin size={13} className="utility-location-btn__pin" aria-hidden="true" />
                  <span>{formatHeaderLocationLabel(location)}</span>
                  <ChevronDown size={13} aria-hidden="true" />
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Tier 2: Crisp White Main Header */}
      <div className="header-main-wrap">
        <div className="header-shell header-shell--flush-right header-main">
          <div className="header-main__brand">
            <button
              type="button"
              className="mobile-menu-btn"
              aria-label="Open menu"
              onClick={() => mobileNavRef.current?.showModal()}
            >
              <Menu size={22} />
            </button>
            <a className="brand-logo" href="/" aria-label="Sonny's The CarWash Factory Home">
              <img
                src={SITE_CONFIG.logoLightBg}
                alt="SONNY'S The CarWash Factory"
                width="196"
                height="48"
              />
            </a>
          </div>

          <div className="header-search" ref={searchRef}>
            <form className="search-form" onSubmit={handleSubmit} role="search">
              <label htmlFor="global-search-input" className="visually-hidden">
                Search by product name, item #, brand, etc.
              </label>
              <input
                id="global-search-input"
                type="search"
                placeholder="Search by product name, item #, brand, etc..."
                autoComplete="off"
                value={inputVal}
                onChange={(e) => {
                  setInputVal(e.target.value);
                  setShowSuggestions(true);
                }}
                onFocus={() => setShowSuggestions(true)}
              />
              <button type="submit" className="search-icon-btn" aria-label="Submit search" title="Search">
                <Search size={19} color="#004C97" />
              </button>
              <button
                type="button"
                className="search-icon-btn"
                onClick={onOpenVisualSearch}
                aria-label="Search by image"
                title="Search by Image"
              >
                <Camera size={19} color="#004C97" />
              </button>
            </form>

            {showSuggestions && q.length >= 2 && (
              <div className="search-suggestions" role="listbox">
                {suggestions.length ? (
                  suggestions.map((p) => (
                    <a
                      key={p.id}
                      href={`/product/${encodeURIComponent(p.id)}`}
                      className="search-suggestion-item"
                      onClick={() => setShowSuggestions(false)}
                    >
                      <img src={p.imageUrl} alt="" />
                      <div style={{ flex: 1, minInlineSize: 0 }}>
                        <div
                          style={{
                            fontWeight: 700,
                            fontSize: "0.88rem",
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {p.name}
                        </div>
                        <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                          SKU: {p.sku} • {p.brand}
                        </div>
                      </div>
                      <strong style={{ color: "#004C97", fontSize: "0.9rem" }}>
                        {p.priceDisplay}
                      </strong>
                    </a>
                  ))
                ) : (
                  <div style={{ padding: "0.85rem 1rem", fontSize: "0.88rem", color: "var(--text-secondary)" }}>
                    No instant matches for "{inputVal}". Press Enter to view the full catalog.
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="header-actions">
            {variant === "prototype-1" ? (
              <button
                type="button"
                className="header-tile-btn hide-mobile"
                onClick={onOpenLocationModal}
                title="Manage account & delivery locations"
              >
                <User size={19} />
                <span>{location?.name || "Jane Doe"}</span>
              </button>
            ) : (
              <div className="header-tile-btn hide-mobile" style={{ cursor: "default" }}>
                <User size={19} />
                <span>{location?.name || "Jane Doe"}</span>
              </div>
            )}
            <a
              href="/cart"
              className="header-tile-btn"
              aria-label="Open Shopping Cart"
              onClick={(e) => {
                if (onOpenCartDrawer) {
                  e.preventDefault();
                  onOpenCartDrawer();
                }
              }}
            >
              <div style={{ position: "relative", display: "inline-flex" }}>
                <ShoppingCart size={19} />
                {cartCount > 0 && <span className="cart-badge">{cartCount}</span>}
              </div>
              <span>Cart</span>
            </a>
            <a
              href="/shop"
              className="mobile-shop-pill"
            >
              SHOP
            </a>
          </div>
        </div>
      </div>

      {/* Tier 3: Charcoal Slate Nav Bar (Desktop/Tablet) with yellow SHOP on far right */}
      <nav className="primary-nav" aria-label="Primary" ref={navRef}>
        <div className="header-shell header-shell--flush-right primary-nav__inner">
          <ul className="primary-nav__list">
            <li className="primary-nav__item">
              <button
                type="button"
                className="primary-nav__link"
                aria-expanded={openMenu === "solutions"}
                aria-controls="solutions-dropdown"
                onClick={() => setOpenMenu(openMenu === "solutions" ? null : "solutions")}
              >
                OUR SOLUTIONS <ChevronDown size={14} />
              </button>
              {openMenu === "solutions" && (
                <div className="nav-dropdown" id="solutions-dropdown">
                  {SITE_CONFIG.ourSolutionsDropdown.map((item) => (
                    <a
                      key={item.text}
                      href={item.href}
                      target={item.external ? "_blank" : undefined}
                      rel={item.external ? "noopener noreferrer" : undefined}
                      onClick={() => setOpenMenu(null)}
                    >
                      <span>{item.text}</span>
                      <span>{item.external ? "↗" : "→"}</span>
                    </a>
                  ))}
                </div>
              )}
            </li>

            <li className="primary-nav__item">
              <a
                href="https://sonnysdirect.com/lrn_car_wash_index"
                target="_blank"
                rel="noopener noreferrer"
                className="primary-nav__link"
              >
                LEARNING CENTER <ChevronDown size={14} />
              </a>
            </li>

            <li className="primary-nav__item">
              <a
                href="/tech-support"
                className={`primary-nav__link ${currentRoute === "/tech-support" ? "is-active" : ""}`}
              >
                SUPPORT <ChevronDown size={14} />
              </a>
            </li>

            <li className="primary-nav__item">
              <a href="/#innovations" className="primary-nav__link">
                NEW INNOVATIONS
              </a>
            </li>

            <li className="primary-nav__item">
              <a
                href="https://sonnysdirect.com/jobs_intro"
                target="_blank"
                rel="noopener noreferrer"
                className="primary-nav__link"
              >
                CAREERS
              </a>
            </li>
          </ul>

          <div className="primary-nav__right">
            <a
              href="/track-order"
              className={`primary-nav__link ${currentRoute === "/track-order" ? "is-active" : ""}`}
            >
              <Truck size={15} /> TRACK ORDER
            </a>
            <a
              href="/products"
              className={`primary-nav__link ${currentRoute === "/products" ? "is-active" : ""}`}
            >
              <Clock size={15} /> QUICK ORDER
            </a>
            <a
              href="https://sonnysdirect.com/wishlist.php"
              target="_blank"
              rel="noopener noreferrer"
              className="primary-nav__link"
            >
              <Bookmark size={15} /> LISTS
            </a>
            <a
              href="/shop"
              className={`primary-nav__shop-cta ${currentRoute === "/shop" ? "is-active" : ""}`}
            >
              SHOP
            </a>
          </div>
        </div>
      </nav>

      {/* Prototype 3: Thin Sub-Navbar with Compact Native-Style Address Dropdown */}
      {variant === "prototype-3" && (
        <div className="subnav-location-bar" ref={subnavRef}>
          <div className="header-shell subnav-location-bar__inner">
            <div className="subnav-location-anchor">
              <button
                type="button"
                className="subnav-location-trigger"
                aria-expanded={subnavOpen}
                onClick={() => {
                  setSubnavOpen((prev) => {
                    const next = !prev;
                    if (next) setSubnavQuery("");
                    return next;
                  });
                }}
              >
                <MapPin size={14} className="subnav-location-trigger__pin" aria-hidden="true" />
                <span className="subnav-location-trigger__addr">
                  {formatHeaderLocationLabel(location)}
                </span>
                <ChevronDown size={14} className="subnav-location-trigger__chev" aria-hidden="true" />
              </button>

              {subnavOpen && (
                <div
                  className="subnav-location-dropdown"
                  role="radiogroup"
                  aria-label="Select shipping address"
                >
                  <div className="subnav-dropdown-search">
                    <Search size={13} aria-hidden="true" />
                    <input
                      type="search"
                      placeholder="Search address or postal code..."
                      value={subnavQuery}
                      onChange={(e) => setSubnavQuery(e.target.value)}
                      aria-label="Search shipping addresses"
                      autoFocus
                    />
                  </div>

                  <div className="subnav-dropdown-list">
                    {filteredSubnavAddresses.length ? (
                      filteredSubnavAddresses.map((addr) => {
                        const isSelected =
                          location?.mode === "saved" && location?.addressId === addr.id;
                        return (
                          <label
                            key={addr.id}
                            className={`subnav-dropdown-item ${isSelected ? "is-selected" : ""}`}
                          >
                            <input
                              type="radio"
                              name="subnav-shipping-location"
                              value={addr.id}
                              checked={isSelected}
                              onChange={() => {
                                onSelectLocation?.({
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
                                const wh = WAREHOUSES[addr.warehouseId];
                                onShowToast?.(
                                  `Shipping location updated to ${addr.city}, ${addr.state} ${addr.zip} (${
                                    wh?.shortName || "Regional"
                                  } Hub).`
                                );
                                setSubnavOpen(false);
                              }}
                            />
                            <span className="subnav-dropdown-item__text">
                              {addr.street}, {addr.city}, {addr.state}{" "}
                              <strong>{addr.zip}</strong>
                            </span>
                          </label>
                        );
                      })
                    ) : (
                      <div className="subnav-dropdown-empty">
                        No address matches &ldquo;{subnavQuery}&rdquo;
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Navigation Drawer */}
      <dialog ref={mobileNavRef} className="app-dialog mobile-nav-dialog" closedby="any" aria-label="Mobile navigation">
        <div className="dialog-body">
          <div className="dialog-header">
            <img src={SITE_CONFIG.logoLightBg} alt="Sonny's" style={{ blockSize: 34, inlineSize: "auto" }} />
            <button
              type="button"
              className="btn btn-outline"
              style={{ minBlockSize: 36, padding: "0.3rem 0.65rem" }}
              onClick={() => mobileNavRef.current?.close()}
            >
              <X size={18} />
            </button>
          </div>
          <nav className="mobile-nav-links">
            <a href="/" onClick={() => mobileNavRef.current?.close()}>Home (Landing Page)</a>
            <a
              href="/shop"
              className="btn btn-primary"
              style={{ justifyContent: "space-between" }}
              onClick={() => mobileNavRef.current?.close()}
            >
              <span>SHOP PARTS &amp; SUPPLIES</span>
              <span>→</span>
            </a>
            <a href="/track-order" onClick={() => mobileNavRef.current?.close()}>Track Order</a>
            <a href="/tech-support" onClick={() => mobileNavRef.current?.close()}>Technical Support</a>
            <a
              href="/cart"
              onClick={(e) => {
                mobileNavRef.current?.close();
                if (onOpenCartDrawer) {
                  e.preventDefault();
                  onOpenCartDrawer();
                }
              }}
            >
              Shopping Cart ({cartCount})
            </a>
            <a href="/#innovations" onClick={() => mobileNavRef.current?.close()}>New Car Wash Innovations</a>
            <a href="https://sonnysdirect.com/carwash_equipment" target="_blank" rel="noopener noreferrer">CarWash Equipment ↗</a>
            <a href="https://sonnysdirect.com/controls" target="_blank" rel="noopener noreferrer">CarWash Controls ↗</a>
            <a href="https://sonnysdirect.com/college" target="_blank" rel="noopener noreferrer">CarWash College ↗</a>
          </nav>
        </div>
      </dialog>
    </header>
  );
}
