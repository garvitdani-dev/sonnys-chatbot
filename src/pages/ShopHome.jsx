import { useRef, useState } from "react";
import { ArrowRight, ChevronRight, SlidersHorizontal } from "lucide-react";
import { BRANDS, HERO_BANNERS, POPULAR_CATEGORIES } from "../data/catalog";
import { Carousel } from "../components/Carousel";
import { ShopDirectorySidebar } from "../components/ShopDirectorySidebar";

export function ShopHome({
  sidebarProps,
  onSelectCategory,
  onSelectBrand,
  onShopAllParts,
}) {
  const [showAllPopCats, setShowAllPopCats] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const mobileDialogRef = useRef(null);

  const visiblePopCats = showAllPopCats ? POPULAR_CATEGORIES : POPULAR_CATEGORIES.slice(0, 6);

  return (
    <div style={{ paddingBlock: "0.5rem 2.5rem" }}>
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <a href="/">Home</a> <span>›</span> <span>Shop Car Wash Parts &amp; Supplies</span>
      </nav>

      <div className="catalog-layout">
        <aside className="filter-panel filter-panel--directory" aria-label="Department directory">
          <ShopDirectorySidebar {...sidebarProps} />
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
              Browse Departments
            </button>
          </div>

          {/* Shop Hero Banner Carousel (gentle auto-scroll, pauses on hover/focus) */}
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

          {/* Most Popular Categories (Clean rounded horizontal feature cards) */}
          <section style={{ marginBlockEnd: "2.25rem" }} aria-label="Most Popular Categories">
            <div className="shop-section-rule-header">
              <h1 style={{ margin: 0, fontSize: "clamp(1.2rem, 2vw, 1.45rem)", fontWeight: 800, color: "var(--navy-900)" }}>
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

            <div className="clean-feature-grid">
              {visiblePopCats.map((cat) => (
                <article
                  key={cat.name}
                  className="clean-feature-card"
                  onClick={() => onSelectCategory(cat.category)}
                >
                  <div className="clean-feature-card__media">
                    <img src={cat.imageUrl} alt={cat.name} loading="lazy" />
                  </div>
                  <div className="clean-feature-card__body">
                    <h2>{cat.name}</h2>
                    <p>{cat.description}</p>
                    <button
                      type="button"
                      className="btn-pill-outline"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectCategory(cat.category);
                      }}
                    >
                      Explore parts <ArrowRight size={14} />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* Industry-Leading Brands */}
          <section aria-label="Industry-Leading Brands">
            <div className="shop-section-rule-header">
              <h2>Industry-Leading Brands</h2>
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
              Shop Departments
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
              onShopAllParts={() => {
                mobileDialogRef.current?.close();
                sidebarProps.onShopAllParts();
              }}
              onShopClearance={() => {
                mobileDialogRef.current?.close();
                sidebarProps.onShopClearance();
              }}
              onSearchJump={(q) => {
                mobileDialogRef.current?.close();
                sidebarProps.onSearchJump(q);
              }}
            />
          )}
        </div>
      </dialog>
    </div>
  );
}
