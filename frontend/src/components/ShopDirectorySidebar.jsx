import { useState } from "react";
import { BRANDS, SIDEBAR_CATEGORIES } from "../data/catalog";

export function ShopDirectorySidebar({
  activeCategory = null,
  onSelectCategory,
  onSelectBrand,
  onShopAllParts,
  onShopClearance,
}) {
  const [showAllCats, setShowAllCats] = useState(false);
  const [showAllBrands, setShowAllBrands] = useState(false);

  const visibleCats = showAllCats ? SIDEBAR_CATEGORIES : SIDEBAR_CATEGORIES.slice(0, 10);
  const visibleBrands = showAllBrands ? BRANDS : BRANDS.slice(0, 6);

  return (
    <div className="directory-sidebar directory-sidebar--exact">
      <div className="sidebar-cta-stack">
        <button
          type="button"
          className="btn-pill-yellow"
          style={{ border: 0, cursor: "pointer", width: "100%" }}
          onClick={onShopAllParts}
        >
          SHOP ALL PARTS
        </button>
        <button
          type="button"
          className="btn-pill-yellow"
          style={{ border: 0, cursor: "pointer", width: "100%" }}
          onClick={onShopClearance}
        >
          SHOP CLEARANCE
        </button>
      </div>

      <div className="filter-group">
        <h3 className="sidebar-heading-underline">SHOP BY CATEGORY</h3>
        <ul className="sidebar-cat-list sidebar-cat-list--exact">
          {visibleCats.map((cat) => {
            const isActive = activeCategory === cat;
            return (
              <li key={cat}>
                <button
                  type="button"
                  className={`sidebar-cat-btn sidebar-cat-btn--exact ${isActive ? "is-active" : ""}`}
                  onClick={() => onSelectCategory(cat)}
                >
                  <span>{cat.toUpperCase()}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <button
          type="button"
          className="sidebar-view-all"
          onClick={() => setShowAllCats((s) => !s)}
        >
          {showAllCats ? "SHOW LESS" : "VIEW ALL"}
        </button>
      </div>

      <div className="filter-group">
        <h3 className="sidebar-heading-underline">SHOP BY BRAND</h3>
        <ul className="sidebar-cat-list sidebar-cat-list--exact">
          {visibleBrands.map((b) => (
            <li key={b.name}>
              <button
                type="button"
                className="sidebar-cat-btn sidebar-cat-btn--exact"
                onClick={() => onSelectBrand?.(b.name)}
              >
                <span>{b.name.toUpperCase()}</span>
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          className="sidebar-view-all"
          onClick={() => setShowAllBrands((s) => !s)}
        >
          {showAllBrands ? "SHOW LESS" : "VIEW ALL"}
        </button>
      </div>
    </div>
  );
}
