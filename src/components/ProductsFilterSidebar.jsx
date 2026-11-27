import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { PRODUCTS, SIDEBAR_CATEGORIES } from "../data/catalog";

export function ProductsFilterSidebar({
  searchQuery,
  selectedCategories,
  selectedBrands,
  selectedSpecs,
  selectedAvailability,
  minPrice,
  maxPrice,
  clearanceOnly,
  hasActiveFilters,
  onSearchChange,
  onToggleCategory,
  onToggleBrand,
  onToggleSpec,
  onToggleAvailability,
  onMinPriceChange,
  onMaxPriceChange,
  onToggleClearance,
  onClearAll,
}) {
  const [facetFilter, setFacetFilter] = useState("");
  const [showAllBrands, setShowAllBrands] = useState(false);

  const allBrands = useMemo(() => [...new Set(PRODUCTS.map((p) => p.brand))].sort(), []);
  const allSpecs = useMemo(
    () => [...new Set(PRODUCTS.map((p) => p.specTag).filter(Boolean))].sort(),
    []
  );
  const availabilities = ["In Stock", "Back Ordered", "Supplier Direct", "Configurable"];

  const fq = facetFilter.trim().toLowerCase();
  const filteredBrands = allBrands.filter((b) => !fq || b.toLowerCase().includes(fq));
  const visibleBrands = showAllBrands || fq ? filteredBrands : filteredBrands.slice(0, 6);

  return (
    <div className="products-facet-sidebar">
      <div className="facet-header-bar">
        <strong>REFINE RESULTS</strong>
        {hasActiveFilters && (
          <button type="button" className="facet-reset-link" onClick={onClearAll}>
            Reset all
          </button>
        )}
      </div>

      {/* Search within catalog & facets (UX-17) */}
      <div className="filter-group">
        <label htmlFor="facet-search-input" className="visually-hidden">
          Filter products or brands
        </label>
        <div className="sidebar-search-wrap">
          <Search size={14} color="#004c97" />
          <input
            id="facet-search-input"
            type="search"
            placeholder="Keyword, SKU, or brand..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>
      </div>

      {/* Dynamic Adjustable Price Range (Min + Max) */}
      <details className="facet-accordion" open>
        <summary>Price Range</summary>
        <div className="facet-accordion__body">
          <div className="price-inputs-row">
            <label>
              <span>Min ($)</span>
              <input
                type="number"
                min="0"
                max={maxPrice}
                value={minPrice}
                onChange={(e) => onMinPriceChange(Math.max(0, Math.min(maxPrice, Number(e.target.value) || 0)))}
              />
            </label>
            <label>
              <span>Max ($)</span>
              <input
                type="number"
                min={minPrice}
                max="3500"
                value={maxPrice}
                onChange={(e) => onMaxPriceChange(Math.max(minPrice, Math.min(3500, Number(e.target.value) || 3500)))}
              />
            </label>
          </div>
          <input
            type="range"
            min="0"
            max="3500"
            step="25"
            value={maxPrice}
            onChange={(e) => onMaxPriceChange(Number(e.target.value))}
            aria-label="Maximum price slider"
            style={{ inlineSize: "100%", accentColor: "#7D192B", cursor: "pointer", marginBlock: "0.45rem 0.25rem" }}
          />
          <div className="price-quick-pills">
            {[50, 250, 1000, 3500].map((cap) => (
              <button
                key={cap}
                type="button"
                className={`price-quick-btn ${maxPrice === cap && minPrice === 0 ? "is-active" : ""}`}
                onClick={() => {
                  onMinPriceChange(0);
                  onMaxPriceChange(cap);
                }}
              >
                {cap === 3500 ? "All" : `≤ $${cap}`}
              </button>
            ))}
          </div>
        </div>
      </details>

      {/* Availability & Special Deals */}
      <details className="facet-accordion" open>
        <summary>Availability</summary>
        <div className="facet-accordion__body">
          <label className="filter-option">
            <input
              type="checkbox"
              checked={clearanceOnly}
              onChange={(e) => onToggleClearance(e.target.checked)}
            />
            <span style={{ color: "#7D192B", fontWeight: 700 }}>Clearance &amp; Value Deals</span>
          </label>
          {availabilities.map((status) => (
            <label key={status} className="filter-option">
              <input
                type="checkbox"
                checked={selectedAvailability.includes(status)}
                onChange={() => onToggleAvailability(status)}
              />
              <span>{status}</span>
            </label>
          ))}
        </div>
      </details>

      {/* Department / Category */}
      <details className="facet-accordion" open>
        <summary>Department</summary>
        <div className="facet-accordion__body">
          {SIDEBAR_CATEGORIES.map((cat) => (
            <label key={cat} className="filter-option">
              <input
                type="checkbox"
                checked={selectedCategories.includes(cat)}
                onChange={() => onToggleCategory(cat)}
              />
              <span>{cat}</span>
            </label>
          ))}
        </div>
      </details>

      {/* Manufacturer / Brand with internal search (UX-06, UX-17) */}
      <details className="facet-accordion" open>
        <summary>Manufacturer / Brand</summary>
        <div className="facet-accordion__body">
          <input
            type="search"
            className="filter-search-input"
            placeholder="Find brand..."
            value={facetFilter}
            onChange={(e) => setFacetFilter(e.target.value)}
            aria-label="Filter manufacturer list"
          />
          {visibleBrands.map((brand) => (
            <label key={brand} className="filter-option">
              <input
                type="checkbox"
                checked={selectedBrands.includes(brand)}
                onChange={() => onToggleBrand(brand)}
              />
              <span>{brand}</span>
            </label>
          ))}
          {filteredBrands.length > 6 && !fq && (
            <button
              type="button"
              className="sidebar-view-all"
              onClick={() => setShowAllBrands((s) => !s)}
            >
              {showAllBrands ? "Show fewer brands" : `Show all ${filteredBrands.length} brands`}
            </button>
          )}
        </div>
      </details>

      {/* Technical Spec / Voltage */}
      <details className="facet-accordion">
        <summary>Specification / Type</summary>
        <div className="facet-accordion__body">
          {allSpecs.map((spec) => (
            <label key={spec} className="filter-option">
              <input
                type="checkbox"
                checked={selectedSpecs.includes(spec)}
                onChange={() => onToggleSpec(spec)}
              />
              <span>{spec}</span>
            </label>
          ))}
        </div>
      </details>
    </div>
  );
}
