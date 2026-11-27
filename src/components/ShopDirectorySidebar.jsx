import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { PRODUCTS, SIDEBAR_CATEGORIES } from "../data/catalog";

export function ShopDirectorySidebar({
  activeCategory = null,
  onSelectCategory,
  onShopAllParts,
  onShopClearance,
  onSearchJump,
}) {
  const [quickQuery, setQuickQuery] = useState("");
  const [showAllCats, setShowAllCats] = useState(false);

  const categoryCounts = useMemo(() => {
    const map = {};
    PRODUCTS.forEach((p) => {
      map[p.category] = (map[p.category] || 0) + 1;
    });
    return map;
  }, []);

  const visibleCats = showAllCats ? SIDEBAR_CATEGORIES : SIDEBAR_CATEGORIES.slice(0, 8);

  return (
    <div className="directory-sidebar">
      <div className="sidebar-cta-stack">
        <button
          type="button"
          className="btn-pill-yellow"
          style={{ border: 0, cursor: "pointer", width: "100%" }}
          onClick={onShopAllParts}
        >
          SHOP ALL PARTS ({PRODUCTS.length})
        </button>
        <button
          type="button"
          className="btn-pill-burgundy"
          style={{ border: 0, cursor: "pointer", width: "100%" }}
          onClick={onShopClearance}
        >
          SHOP CLEARANCE
        </button>
      </div>

      <div className="filter-group">
        <h3 className="sidebar-heading-underline">QUICK PART FINDER</h3>
        <form
          className="sidebar-search-wrap"
          onSubmit={(e) => {
            e.preventDefault();
            onSearchJump(quickQuery.trim());
          }}
        >
          <Search size={14} color="#004c97" />
          <input
            type="search"
            placeholder="SKU or part keyword..."
            value={quickQuery}
            onChange={(e) => setQuickQuery(e.target.value)}
            aria-label="Quick search parts"
          />
        </form>
      </div>

      <div className="filter-group">
        <h3 className="sidebar-heading-underline">DEPARTMENTS</h3>
        <ul className="sidebar-cat-list">
          {visibleCats.map((cat) => {
            const isActive = activeCategory === cat;
            const count = categoryCounts[cat];
            return (
              <li key={cat}>
                <button
                  type="button"
                  className={`sidebar-cat-btn ${isActive ? "is-active" : ""}`}
                  onClick={() => onSelectCategory(cat)}
                >
                  <span>{cat}</span>
                  {count ? <span className="sidebar-cat-count">{count}</span> : null}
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
          {showAllCats ? "Show fewer departments" : `Show all ${SIDEBAR_CATEGORIES.length} departments`}
        </button>
      </div>
    </div>
  );
}
