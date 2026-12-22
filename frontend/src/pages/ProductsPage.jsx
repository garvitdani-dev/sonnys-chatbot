import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, LayoutGrid, List, SlidersHorizontal, X } from "lucide-react";
import { PRODUCTS, SUBCATEGORIES_BY_CATEGORY } from "../data/catalog";
import { ProductCard } from "../components/ProductCard";
import { ProductsFilterSidebar } from "../components/ProductsFilterSidebar";

function matchesAvailability(product, selected) {
  if (!selected.length) return true;
  return selected.some((status) => {
    if (status === "In Stock") {
      return product.stockBadge.startsWith("In Stock") || product.stockBadge.startsWith("Low Stock");
    }
    if (status === "Back Ordered") {
      return product.stockBadge.startsWith("Back Ordered");
    }
    if (status === "Supplier Direct") {
      return product.stockBadge.startsWith("Supplier Direct");
    }
    if (status === "Configurable") {
      return product.type === "configurable" || product.stockBadge.startsWith("Configurable");
    }
    return false;
  });
}

export function ProductsPage({
  location,
  searchQuery,
  selectedCategories,
  selectedSubcategory,
  selectedBrands,
  selectedSpecs,
  selectedAvailability,
  clearanceOnly,
  minPrice,
  maxPrice,
  sort,
  sidebarProps,
  onToggleCategory,
  onClearSubcategory,
  onToggleBrand,
  onToggleSpec,
  onToggleAvailability,
  onToggleClearance,
  onMinPriceChange,
  onMaxPriceChange,
  onSortChange,
  onClearSearch,
  onClearAll,
  onAddToCart,
}) {
  const [viewMode, setViewMode] = useState("grid");
  const [pageSize, setPageSize] = useState(9);
  const [currentPage, setCurrentPage] = useState(1);
  const [mobileOpen, setMobileOpen] = useState(false);
  const mobileDialogRef = useRef(null);

  const filtered = useMemo(() => {
    const q = (searchQuery || "").trim().toLowerCase();
    let list = PRODUCTS.filter((p) => {
      if (
        q &&
        !(
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.subcategory.toLowerCase().includes(q) ||
          (p.specTag && p.specTag.toLowerCase().includes(q))
        )
      ) {
        return false;
      }

      if (selectedCategories.length) {
        const matchesCat = selectedCategories.some((cat) => {
          if (cat === "Sonny's Equipment Replacement Parts") {
            return p.category === cat || p.brand === "Sonny's";
          }
          return p.category === cat;
        });
        if (!matchesCat) return false;
      }

      if (selectedSubcategory) {
        const matchTokens = (selectedSubcategory.matchSub || selectedSubcategory.name)
          .toLowerCase()
          .split("|")
          .map((t) => t.trim())
          .filter(Boolean);
        const matchesSub = matchTokens.some(
          (tok) =>
            p.subcategory.toLowerCase() === tok ||
            p.subcategory.toLowerCase().includes(tok) ||
            p.name.toLowerCase().includes(tok)
        );
        if (!matchesSub) {
          return false;
        }
      }

      if (selectedBrands.length && !selectedBrands.includes(p.brand)) {
        return false;
      }
      if (selectedSpecs.length && !selectedSpecs.includes(p.specTag)) {
        return false;
      }
      if (!matchesAvailability(p, selectedAvailability)) {
        return false;
      }
      if (clearanceOnly && !p.clearance) {
        return false;
      }
      if (p.price < minPrice || p.price > maxPrice) {
        return false;
      }
      return true;
    });

    if (sort === "price-asc") list = [...list].sort((a, b) => a.price - b.price);
    else if (sort === "price-desc") list = [...list].sort((a, b) => b.price - a.price);
    else if (sort === "name-asc") list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    return list;
  }, [
    searchQuery,
    selectedCategories,
    selectedSubcategory,
    selectedBrands,
    selectedSpecs,
    selectedAvailability,
    clearanceOnly,
    minPrice,
    maxPrice,
    sort,
  ]);

  useEffect(() => {
    setCurrentPage(1);
  }, [
    searchQuery,
    selectedCategories,
    selectedSubcategory,
    selectedBrands,
    selectedSpecs,
    selectedAvailability,
    clearanceOnly,
    minPrice,
    maxPrice,
    sort,
    pageSize,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const paginatedItems = filtered.slice(startIdx, startIdx + pageSize);

  const goToPage = (pageNum) => {
    setCurrentPage(pageNum);
    window.scrollTo({ top: 140, behavior: "smooth" });
  };

  const activeSingleCategory = selectedCategories.length === 1 ? selectedCategories[0] : null;
  const hasEquipmentSubpage = activeSingleCategory && SUBCATEGORIES_BY_CATEGORY[activeSingleCategory];

  const chipCount =
    (searchQuery ? 1 : 0) +
    selectedCategories.length +
    (selectedSubcategory ? 1 : 0) +
    selectedBrands.length +
    selectedSpecs.length +
    selectedAvailability.length +
    (clearanceOnly ? 1 : 0) +
    (minPrice > 0 || maxPrice < 3500 ? 1 : 0);

  return (
    <div style={{ paddingBlock: "0.5rem 2.5rem" }}>
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <a href="/">Home</a> <span>›</span>
        <a href="/shop">Shop</a> <span>›</span>
        {activeSingleCategory ? (
          <>
            {hasEquipmentSubpage ? (
              <a href={`/category/${encodeURIComponent(activeSingleCategory)}`}>
                {activeSingleCategory}
              </a>
            ) : (
              <span>{activeSingleCategory}</span>
            )}
            {selectedSubcategory && (
              <>
                {" "}
                <span>›</span> <span>{selectedSubcategory.name}</span>
              </>
            )}
          </>
        ) : (
          <span>All Products</span>
        )}
      </nav>

      <div className="catalog-layout">
        <aside className="filter-panel filter-panel--facets" aria-label="Dynamic product filters">
          <ProductsFilterSidebar {...sidebarProps} />
        </aside>

        <div style={{ minInlineSize: 0 }}>
          <div className="catalog-toolbar">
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
                Filter ({chipCount})
              </button>
              <h1 style={{ margin: 0, fontSize: "clamp(1.15rem, 2vw, 1.45rem)", color: "var(--navy-900)" }}>
                {selectedSubcategory
                  ? `${selectedSubcategory.name} (${filtered.length})`
                  : activeSingleCategory
                  ? `${activeSingleCategory} (${filtered.length})`
                  : clearanceOnly
                  ? `Clearance Parts (${filtered.length})`
                  : `Car Wash Parts Catalog (${filtered.length})`}
              </h1>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "0.65rem", flexWrap: "wrap" }}>
              <div className="view-toggle" role="group" aria-label="Product layout view">
                <button
                  type="button"
                  className={`view-toggle__btn ${viewMode === "grid" ? "is-active" : ""}`}
                  onClick={() => setViewMode("grid")}
                  aria-label="Grid view"
                  aria-pressed={viewMode === "grid"}
                >
                  <LayoutGrid size={16} />
                </button>
                <button
                  type="button"
                  className={`view-toggle__btn ${viewMode === "compact" ? "is-active" : ""}`}
                  onClick={() => setViewMode("compact")}
                  aria-label="Compact list view"
                  aria-pressed={viewMode === "compact"}
                >
                  <List size={16} />
                </button>
              </div>

              <label htmlFor="products-sort" className="visually-hidden">
                Sort products
              </label>
              <select
                id="products-sort"
                value={sort}
                onChange={(e) => onSortChange(e.target.value)}
                className="toolbar-select"
              >
                <option value="featured">Sort: Featured</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="name-asc">Name: A to Z</option>
              </select>
            </div>
          </div>

          {chipCount > 0 && (
            <div className="active-chips" aria-label="Active filters">
              {searchQuery && (
                <button type="button" className="filter-chip" onClick={onClearSearch}>
                  Search: &ldquo;{searchQuery}&rdquo; <X size={13} />
                </button>
              )}
              {clearanceOnly && (
                <button type="button" className="filter-chip" onClick={() => onToggleClearance(false)}>
                  Clearance <X size={13} />
                </button>
              )}
              {(minPrice > 0 || maxPrice < 3500) && (
                <button
                  type="button"
                  className="filter-chip"
                  onClick={() => {
                    onMinPriceChange(0);
                    onMaxPriceChange(3500);
                  }}
                >
                  ${minPrice} – ${maxPrice.toLocaleString()} <X size={13} />
                </button>
              )}
              {selectedCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className="filter-chip"
                  onClick={() => onToggleCategory(cat)}
                >
                  {cat} <X size={13} />
                </button>
              ))}
              {selectedSubcategory && (
                <button type="button" className="filter-chip" onClick={onClearSubcategory}>
                  Equipment: {selectedSubcategory.name} <X size={13} />
                </button>
              )}
              {selectedBrands.map((brand) => (
                <button
                  key={brand}
                  type="button"
                  className="filter-chip"
                  onClick={() => onToggleBrand(brand)}
                >
                  {brand} <X size={13} />
                </button>
              ))}
              {selectedSpecs.map((spec) => (
                <button
                  key={spec}
                  type="button"
                  className="filter-chip"
                  onClick={() => onToggleSpec(spec)}
                >
                  {spec} <X size={13} />
                </button>
              ))}
              {selectedAvailability.map((status) => (
                <button
                  key={status}
                  type="button"
                  className="filter-chip"
                  onClick={() => onToggleAvailability(status)}
                >
                  {status} <X size={13} />
                </button>
              ))}
            </div>
          )}

          {paginatedItems.length ? (
            <>
              <div className={viewMode === "compact" ? "product-list-compact" : "product-grid-exact"}>
                {paginatedItems.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    location={location}
                    onAddToCart={onAddToCart}
                    compact={viewMode === "compact"}
                  />
                ))}
              </div>

              {/* Pagination Controls (UX-09) */}
              <nav className="pagination-bar" aria-label="Catalog pagination">
                <div className="pagination-summary">
                  Showing <strong>{startIdx + 1}</strong>–
                  <strong>{Math.min(startIdx + paginatedItems.length, filtered.length)}</strong> of{" "}
                  <strong>{filtered.length}</strong> parts
                </div>

                <div className="pagination-controls">
                  <button
                    type="button"
                    className="page-btn"
                    disabled={safePage <= 1}
                    onClick={() => goToPage(safePage - 1)}
                    aria-label="Previous page"
                  >
                    <ChevronLeft size={15} /> Prev
                  </button>

                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                    <button
                      key={pageNum}
                      type="button"
                      className={`page-btn ${safePage === pageNum ? "is-active" : ""}`}
                      aria-current={safePage === pageNum ? "page" : undefined}
                      onClick={() => goToPage(pageNum)}
                    >
                      {pageNum}
                    </button>
                  ))}

                  <button
                    type="button"
                    className="page-btn"
                    disabled={safePage >= totalPages}
                    onClick={() => goToPage(safePage + 1)}
                    aria-label="Next page"
                  >
                    Next <ChevronRight size={15} />
                  </button>
                </div>

                <div className="pagination-size">
                  <label htmlFor="per-page-select">Per page:</label>
                  <select
                    id="per-page-select"
                    value={pageSize}
                    onChange={(e) => setPageSize(Number(e.target.value))}
                    className="toolbar-select"
                  >
                    <option value={9}>9</option>
                    <option value={12}>12</option>
                    <option value={18}>18</option>
                  </select>
                </div>
              </nav>
            </>
          ) : (
            <div className="empty-state-card">
              <h2 style={{ marginTop: 0 }}>
                {selectedSubcategory
                  ? `No sample SKUs loaded for ${selectedSubcategory.name}`
                  : "No matching parts found"}
              </h2>
              <p style={{ color: "var(--text-secondary)" }}>
                {selectedSubcategory
                  ? `View all ${activeSingleCategory} parts or choose another equipment group.`
                  : "Try widening your min/max price slider, clearing filters, or searching by SKU."}
              </p>
              <div style={{ display: "flex", gap: "0.75rem", justifyContent: "center", flexWrap: "wrap" }}>
                {selectedSubcategory && (
                  <button type="button" className="btn btn-primary" onClick={onClearSubcategory}>
                    Show All {activeSingleCategory}
                  </button>
                )}
                <button type="button" className="btn btn-outline" onClick={onClearAll}>
                  Reset All Filters
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <dialog
        ref={mobileDialogRef}
        className="app-dialog"
        closedby="any"
        aria-labelledby="prod-mobile-filter-title"
        onClose={() => setMobileOpen(false)}
      >
        <div className="dialog-body">
          <div className="dialog-header">
            <h2 id="prod-mobile-filter-title" style={{ margin: 0, fontSize: "1.15rem" }}>
              Refine Catalog Filters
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
          {mobileOpen && <ProductsFilterSidebar {...sidebarProps} />}
        </div>
      </dialog>
    </div>
  );
}
