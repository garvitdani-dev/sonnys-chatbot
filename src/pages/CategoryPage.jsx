import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ChevronRight, SlidersHorizontal } from "lucide-react";
import { SUBCATEGORIES_BY_CATEGORY } from "../data/catalog";
import { ShopDirectorySidebar } from "../components/ShopDirectorySidebar";

export function CategoryPage({
  categoryName,
  sidebarProps,
  onBackToShop,
  onShopAllCategory,
  onSelectEquipment,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const mobileDialogRef = useRef(null);
  const equipmentChoices = SUBCATEGORIES_BY_CATEGORY[categoryName] || [];

  return (
    <div style={{ paddingBlock: "0.5rem 2.5rem" }}>
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <a href="/">Home</a> <span>›</span>
        <a href="/shop">Shop</a> <span>›</span>
        <span>{categoryName}</span>
      </nav>

      <div className="catalog-layout">
        <aside className="filter-panel filter-panel--directory" aria-label="Department directory">
          <ShopDirectorySidebar activeCategory={categoryName} {...sidebarProps} />
        </aside>

        <div style={{ minInlineSize: 0 }}>
          <div className="catalog-toolbar" style={{ marginBlockEnd: "1rem" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
              <button
                type="button"
                className="btn btn-outline mobile-filter-trigger"
                style={{ minBlockSize: 38 }}
                onClick={() => {
                  setMobileOpen(true);
                  mobileDialogRef.current?.showModal();
                }}
              >
                <SlidersHorizontal size={16} />
                Departments
              </button>
              <button
                type="button"
                className="btn btn-outline"
                style={{ minBlockSize: 36, padding: "0.25rem 0.75rem", fontSize: "0.84rem" }}
                onClick={onBackToShop}
              >
                <ArrowLeft size={15} /> All Categories
              </button>
              <h1 style={{ margin: 0, fontSize: "clamp(1.25rem, 2.3vw, 1.65rem)", color: "var(--navy-900)" }}>
                {categoryName}
              </h1>
            </div>

            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onShopAllCategory(categoryName)}
            >
              SHOP ALL {categoryName.toUpperCase()} <ChevronRight size={16} />
            </button>
          </div>

          <p style={{ margin: "0 0 1.25rem", color: "var(--text-secondary)", fontSize: "0.95rem" }}>
            Choose a specific equipment group below to view matching OEM and replacement parts:
          </p>

          <div className="clean-feature-grid">
            {equipmentChoices.map((eq) => (
              <article
                key={eq.name}
                className="clean-feature-card"
                onClick={() => onSelectEquipment(categoryName, eq)}
              >
                <div className="clean-feature-card__media">
                  <img src={eq.imageUrl} alt={eq.name} loading="lazy" />
                </div>
                <div className="clean-feature-card__body">
                  <div className="clean-feature-card__top">
                    <h2>{eq.name}</h2>
                  </div>
                  <p>{eq.desc || `Browse genuine ${eq.name.toLowerCase()} components and assemblies.`}</p>
                  <button
                    type="button"
                    className="btn-pill-outline"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectEquipment(categoryName, eq);
                    }}
                  >
                    Select parts <ArrowRight size={14} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>

      <dialog
        ref={mobileDialogRef}
        className="app-dialog"
        closedby="any"
        aria-labelledby="cat-mobile-dir-title"
        onClose={() => setMobileOpen(false)}
      >
        <div className="dialog-body">
          <div className="dialog-header">
            <h2 id="cat-mobile-dir-title" style={{ margin: 0, fontSize: "1.15rem" }}>
              Departments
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
              activeCategory={categoryName}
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
