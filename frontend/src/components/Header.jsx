import { useEffect, useRef, useState } from "react";
import {
  Camera,
  ChevronDown,
  ChevronRight,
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
import { WAREHOUSES, formatHeaderLocationLabel } from "../data/locations";
import { AddressRadioDropdown } from "./AddressRadioDropdown";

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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileSubmenuOpen, setMobileSubmenuOpen] = useState(null);
  const [subnavOpen, setSubnavOpen] = useState(false);
  const [headerLocDropdown, setHeaderLocDropdown] = useState(null); // "desktop" | "mobile" | null
  const [inputVal, setInputVal] = useState(searchQuery || "");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const navRef = useRef(null);
  const searchRef = useRef(null);
  const subnavRef = useRef(null);
  const desktopLocRef = useRef(null);
  const mobileLocRef = useRef(null);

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
      if (
        (!desktopLocRef.current || !desktopLocRef.current.contains(e.target)) &&
        (!mobileLocRef.current || !mobileLocRef.current.contains(e.target))
      ) {
        setHeaderLocDropdown(null);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setSubnavOpen(false);
        setHeaderLocDropdown(null);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener("pointerdown", onDocClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onDocClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) {
      setMobileSubmenuOpen(null);
      return undefined;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    setMobileMenuOpen(false);
    setHeaderLocDropdown(null);
    setSubnavOpen(false);
  }, [currentRoute, variant]);

  const handleSelectSavedAddress = (addr) => {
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
    setHeaderLocDropdown(null);
    setSubnavOpen(false);
  };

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
          <a href="/" className="utility-bar__mobile-logo" aria-label="Sonny's Home">
            <img
              src="/sonnys_logo_white.svg"
              alt="Sonny's The CarWash Factory"
              width="99"
              height="24"
            />
          </a>
          <a
            className="utility-bar__promo"
            href="https://sonnysdirect.com/lrn_car_wash_index"
            target="_blank"
            rel="noopener noreferrer"
          >
            <span className="hide-mobile">ARE YOU A NEW INVESTOR? WE ARE HERE TO HELP! </span>
            <span className="show-mobile-inline">NEW INVESTOR? </span>
            <span className="hide-mobile" style={{ color: "#ffe047", textDecoration: "underline" }}>
              NEW INVESTOR GUIDE
            </span>
            <span className="show-mobile-inline" style={{ color: "#ffe047" }}>
              LEARN MORE
            </span>
          </a>
          <div className="utility-bar__links hide-mobile">
            <a
              href="https://sonnysdirect.com/login.php?action=create_account&show_tpa"
              target="_blank"
              rel="noopener noreferrer"
            >
              CREATE ACCOUNT
            </a>
            <a href="/tech-support">
              CONTACT US: <strong>{SITE_CONFIG.supportPhone}</strong>
            </a>
            <span aria-hidden="true" style={{ opacity: 0.5 }}>
              |
            </span>
            <a
              href="https://sonnysdirect.com/abt_car_wash_index"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "#ffe047", fontWeight: 700 }}
            >
              ABOUT US
            </a>
            {(variant === "prototype-1" || variant === "slash") && (
              <>
                <span aria-hidden="true" style={{ opacity: 0.45 }}>
                  |
                </span>
                <div className="header-location-anchor" ref={desktopLocRef}>
                  <button
                    type="button"
                    className="utility-location-btn"
                    aria-expanded={
                      variant === "slash" ? headerLocDropdown === "desktop" : undefined
                    }
                    onClick={() => {
                      if (variant === "slash") {
                        setHeaderLocDropdown((prev) => (prev === "desktop" ? null : "desktop"));
                      } else {
                        onOpenLocationModal?.();
                      }
                    }}
                    title={formatHeaderLocationLabel(location)}
                    aria-label={`Change shipping address. Currently ${formatHeaderLocationLabel(location)}`}
                  >
                    <MapPin size={13} className="utility-location-btn__pin" aria-hidden="true" />
                    <span>{formatHeaderLocationLabel(location)}</span>
                    <ChevronDown size={13} aria-hidden="true" />
                  </button>

                  {variant === "slash" && headerLocDropdown === "desktop" && (
                    <AddressRadioDropdown
                      selectedLocation={location}
                      name="slash-header-location-desktop"
                      align="end"
                      onSelectAddress={handleSelectSavedAddress}
                    />
                  )}
                </div>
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
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((o) => !o)}
            >
              {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
            <a className="brand-logo hide-mobile" href="/" aria-label="Sonny's The CarWash Factory Home">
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
                className="header-tile-btn"
                onClick={onOpenLocationModal}
                title="Manage account & delivery locations"
                aria-label="Account and delivery locations"
              >
                <User size={19} />
                <span className="hide-mobile">{location?.name || "Jane Doe"}</span>
              </button>
            ) : (
              <button
                type="button"
                className="header-tile-btn"
                onClick={() => onNavigate?.("/track-order")}
                title={location?.name || "Jane Doe"}
                aria-label="Account"
              >
                <User size={19} />
                <span className="hide-mobile">{location?.name || "Jane Doe"}</span>
              </button>
            )}
            <a
              href="/cart"
              className="header-tile-btn"
              aria-label={`Open Shopping Cart (${cartCount} items)`}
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
              <span className="hide-mobile">Cart</span>
            </a>
          </div>
        </div>
      </div>

      {/* Prototype 1 & Slash Mobile: Slim Single-Line Header Address Strip */}
      {(variant === "prototype-1" || variant === "slash") && (
        <div className="mobile-location-strip" ref={mobileLocRef}>
          <div className="header-shell">
            <div className="header-location-anchor header-location-anchor--full">
              <button
                type="button"
                className="mobile-location-strip__btn"
                aria-expanded={
                  variant === "slash" ? headerLocDropdown === "mobile" : undefined
                }
                onClick={() => {
                  if (variant === "slash") {
                    setHeaderLocDropdown((prev) => (prev === "mobile" ? null : "mobile"));
                  } else {
                    onOpenLocationModal?.();
                  }
                }}
                aria-label={`Change shipping address. Currently ${formatHeaderLocationLabel(location)}`}
              >
                <MapPin size={15} className="mobile-location-strip__pin" aria-hidden="true" />
                <span className="mobile-location-strip__text">{formatHeaderLocationLabel(location)}</span>
                <ChevronDown size={15} aria-hidden="true" />
              </button>

              {variant === "slash" && headerLocDropdown === "mobile" && (
                <AddressRadioDropdown
                  selectedLocation={location}
                  name="slash-header-location-mobile"
                  align="start"
                  onSelectAddress={handleSelectSavedAddress}
                />
              )}
            </div>
          </div>
        </div>
      )}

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
                onClick={() => setSubnavOpen((prev) => !prev)}
              >
                <MapPin size={14} className="subnav-location-trigger__pin" aria-hidden="true" />
                <span className="subnav-location-trigger__addr">
                  {formatHeaderLocationLabel(location)}
                </span>
                <ChevronDown size={14} className="subnav-location-trigger__chev" aria-hidden="true" />
              </button>

              {subnavOpen && (
                <AddressRadioDropdown
                  selectedLocation={location}
                  name="subnav-shipping-location"
                  align="start"
                  onSelectAddress={handleSelectSavedAddress}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Classic Full-Width Sonny's Mobile Navigation Panel (matching live mobile drawer) */}
      {mobileMenuOpen && (
        <nav className="mobile-nav-panel" aria-label="Mobile Navigation">
          <a
            href="/shop"
            className="mobile-nav-panel__shop"
            onClick={() => setMobileMenuOpen(false)}
          >
            SHOP
          </a>

          <ul className="mobile-nav-panel__list">
            <li>
              <button
                type="button"
                className="mobile-nav-panel__item"
                aria-expanded={mobileSubmenuOpen === "solutions"}
                onClick={() =>
                  setMobileSubmenuOpen((prev) => (prev === "solutions" ? null : "solutions"))
                }
              >
                <span>OUR SOLUTIONS</span>
                <ChevronRight
                  size={18}
                  className={mobileSubmenuOpen === "solutions" ? "is-rotated" : ""}
                />
              </button>
              {mobileSubmenuOpen === "solutions" && (
                <div className="mobile-nav-panel__sub">
                  {SITE_CONFIG.ourSolutionsDropdown.map((item) => (
                    <a
                      key={item.text}
                      href={item.href}
                      target={item.external ? "_blank" : undefined}
                      rel={item.external ? "noopener noreferrer" : undefined}
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      {item.text}
                    </a>
                  ))}
                </div>
              )}
            </li>
            <li>
              <a
                href="https://sonnysdirect.com/lrn_car_wash_index"
                target="_blank"
                rel="noopener noreferrer"
                className="mobile-nav-panel__item"
                onClick={() => setMobileMenuOpen(false)}
              >
                <span>LEARNING CENTER</span>
                <ChevronRight size={18} />
              </a>
            </li>
            <li>
              <a
                href="/tech-support"
                className="mobile-nav-panel__item"
                onClick={() => setMobileMenuOpen(false)}
              >
                <span>SUPPORT</span>
                <ChevronRight size={18} />
              </a>
            </li>
            <li>
              <a
                href="/#innovations"
                className="mobile-nav-panel__item"
                onClick={() => setMobileMenuOpen(false)}
              >
                <span>NEW INNOVATIONS</span>
              </a>
            </li>
            <li>
              <a
                href="https://sonnysdirect.com/jobs_intro"
                target="_blank"
                rel="noopener noreferrer"
                className="mobile-nav-panel__item"
                onClick={() => setMobileMenuOpen(false)}
              >
                <span>CAREERS</span>
              </a>
            </li>
            <li>
              <a
                href="/track-order"
                className="mobile-nav-panel__item mobile-nav-panel__item--icon"
                onClick={() => setMobileMenuOpen(false)}
              >
                <Truck size={18} />
                <span>TRACK ORDER</span>
              </a>
            </li>
            <li>
              <a
                href="/products"
                className="mobile-nav-panel__item mobile-nav-panel__item--icon"
                onClick={() => setMobileMenuOpen(false)}
              >
                <Clock size={18} />
                <span>QUICK ORDER</span>
              </a>
            </li>
            <li>
              <a
                href="https://sonnysdirect.com/wishlist.php"
                target="_blank"
                rel="noopener noreferrer"
                className="mobile-nav-panel__item mobile-nav-panel__item--icon"
                onClick={() => setMobileMenuOpen(false)}
              >
                <Bookmark size={18} />
                <span>LISTS</span>
              </a>
            </li>
          </ul>

          <div className="mobile-nav-panel__info">
            <div className="mobile-nav-panel__phone">
              CONTACT US: <a href={`tel:${SITE_CONFIG.supportPhone}`}>{SITE_CONFIG.supportPhone}</a>
            </div>
            <a
              href="https://sonnysdirect.com/abt_car_wash_index"
              target="_blank"
              rel="noopener noreferrer"
              className="mobile-nav-panel__about-btn"
              onClick={() => setMobileMenuOpen(false)}
            >
              ABOUT US
            </a>
          </div>
        </nav>
      )}
    </header>
  );
}
