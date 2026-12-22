import { useRef, useState } from "react";
import { ChevronRight, SlidersHorizontal } from "lucide-react";
import { BRANDS, HERO_BANNERS, POPULAR_CATEGORIES, PRODUCTS } from "../data/catalog";
import { Carousel } from "../components/Carousel";
import { ProductCard } from "../components/ProductCard";
import { ShopDirectorySidebar } from "../components/ShopDirectorySidebar";

export function ShopHome({
  sidebarProps,
  location,
  onSelectCategory,
  onSelectBrand,
  onShopAllParts,
  onAddToCart,
}) {
  const [showAllPopCats, setShowAllPopCats] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const mobileDialogRef = useRef(null);

  const visiblePopCats = showAllPopCats ? POPULAR_CATEGORIES : POPULAR_CATEGORIES.slice(0, 6);
  const featuredProducts = PRODUCTS.slice(0, 4);

  return (
    <div style={{ paddingBlock: "0.5rem 2.5rem" }}>
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <a href="/">HOME</a> <span>&gt;</span> <span>SHOP</span>
      </nav>

      <div className="catalog-layout">
        <aside className="filter-panel filter-panel--directory filter-panel--exact" aria-label="Department directory">
          <ShopDirectorySidebar {...sidebarProps} onSelectBrand={onSelectBrand} />
        </aside>

        <div style={{ minInlineSize: 0 }}>
          {/* Mobile Department Directory Trigger */}
          <div style={{ marginBlockEnd: "0.75rem" }} className="mobile-filter-trigger">
            <button
              type="button"
              className="btn btn-outline"
              style={{ minBlockSize: 38 }}
              onClick={() => {
                setMobileOpen(true);
                mobileDialogRef.current?.showModal();
              }}
            >
              <SlidersHorizontal size={16} />
              Browse Categories
            </button>
          </div>

          {/* Shop Hero Banner Carousel (Indianapolis Distribution Center first, matching Image 1) */}
          <Carousel
            ariaLabel="Shop Featured Banners"
            className="banner-image-carousel"
            overlayControls
            showMarkers
            autoScroll
            autoScrollIntervalMs={4800}
            slideCount={HERO_BANNERS.length}
          >
            {HERO_BANNERS.map((banner, idx) => (
              <a
                key={banner.id}
                href={banner.ctaHref}
                className="banner-image-slide"
                role="group"
                aria-roledescription="slide"
                aria-label={`${idx + 1} of ${HERO_BANNERS.length}: ${banner.alt}`}
              >
                <img src={banner.imageUrl} alt={banner.alt} />
              </a>
            ))}
          </Carousel>

          {/* Most Popular Categories (Exact compact white tiles matching Image 1) */}
          <section style={{ marginBlockEnd: "2.25rem" }} aria-label="Most Popular Categories">
            <div className="shop-section-rule-header">
              <h1 style={{ margin: 0, fontSize: "clamp(1.15rem, 1.8vw, 1.38rem)", fontWeight: 700, color: "#3b434b" }}>
                Most Popular Categories
              </h1>
              <button
                type="button"
                className="view-all-link"
                onClick={() => setShowAllPopCats((s) => !s)}
              >
                {showAllPopCats ? "SHOW LESS" : "VIEW ALL"} <ChevronRight size={15} />
              </button>
              <div className="rule-accent" aria-hidden="true">
                <span />
              </div>
            </div>

            <div className="exact-popular-grid">
              {visiblePopCats.map((cat) => (
                <button
                  key={cat.name}
                  type="button"
                  className="exact-popular-tile"
                  onClick={() => onSelectCategory(cat.category)}
                >
                  <span className="exact-popular-tile__media">
                    <img src={cat.imageUrl} alt="" loading="lazy" />
                  </span>
                  <span className="exact-popular-tile__title">{cat.name.toUpperCase()}</span>
                </button>
              ))}
            </div>
          </section>

          {/* Most Frequently Purchased (First products directly accessible for PDP testing) */}
          <section style={{ marginBlockEnd: "2.25rem" }} aria-label="Most Frequently Purchased">
            <div className="shop-section-rule-header">
              <h2 style={{ fontSize: "clamp(1.15rem, 1.8vw, 1.38rem)", fontWeight: 700, color: "#3b434b" }}>
                Most Frequently Purchased
              </h2>
              <button type="button" className="view-all-link" onClick={onShopAllParts}>
                SHOP ALL <ChevronRight size={15} />
              </button>
              <div className="rule-accent" aria-hidden="true">
                <span />
              </div>
            </div>

            <div className="product-grid-exact">
              {featuredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  location={location}
                  onAddToCart={onAddToCart}
                />
              ))}
            </div>
          </section>

          {/* Industry-Leading Brands */}
          <section aria-label="Industry-Leading Brands">
            <div className="shop-section-rule-header">
              <h2 style={{ fontSize: "clamp(1.15rem, 1.8vw, 1.38rem)", fontWeight: 700, color: "#3b434b" }}>
                Industry-Leading Brands
              </h2>
              <button type="button" className="view-all-link" onClick={onShopAllParts}>
                VIEW ALL <ChevronRight size={15} />
              </button>
              <div className="rule-accent" aria-hidden="true">
                <span />
              </div>
            </div>
            <div className="brands-strip">
              {BRANDS.map((b) => (
                <button
                  key={b.name}
                  type="button"
                  className="brand-card"
                  title={`Shop ${b.name} parts`}
                  onClick={() => onSelectBrand(b.name)}
                >
                  <img src={b.imageUrl} alt={b.name} loading="lazy" />
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>

      <dialog
        ref={mobileDialogRef}
        className="app-dialog"
        closedby="any"
        aria-labelledby="shop-mobile-dir-title"
        onClose={() => setMobileOpen(false)}
      >
        <div className="dialog-body">
          <div className="dialog-header">
            <h2 id="shop-mobile-dir-title" style={{ margin: 0, fontSize: "1.15rem" }}>
              Shop Categories
            </h2>
            <button
              type="button"
              className="btn btn-outline"
              style={{ minBlockSize: 36 }}
              onClick={() => mobileDialogRef.current?.close()}
            >
              Done
            </button>
          </div>
          {mobileOpen && (
            <ShopDirectorySidebar
              {...sidebarProps}
              onSelectCategory={(cat) => {
                mobileDialogRef.current?.close();
                sidebarProps.onSelectCategory(cat);
              }}
              onSelectBrand={(brand) => {
                mobileDialogRef.current?.close();
                onSelectBrand(brand);
              }}
              onShopAllParts={() => {
                mobileDialogRef.current?.close();
                sidebarProps.onShopAllParts();
              }}
              onShopClearance={() => {
                mobileDialogRef.current?.close();
                sidebarProps.onShopClearance();
              }}
            />
          )}
        </div>
      </dialog>
    </div>
  );
}
