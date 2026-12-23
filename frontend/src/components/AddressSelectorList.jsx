import { useMemo } from "react";
import { Search } from "lucide-react";
import { SAVED_ADDRESSES } from "../data/locations";

export function AddressSelectorList({
  location,
  addressQuery,
  onQueryChange,
  onSelectAddress,
  radioGroupName = "customer-shipping-location",
  searchInputId = "location-address-search",
  singleColumn = false,
}) {
  const filteredAddresses = useMemo(() => {
    const q = addressQuery.trim().toLowerCase();
    if (!q) return SAVED_ADDRESSES;
    return SAVED_ADDRESSES.filter((addr) =>
      [addr.name, addr.label, addr.street, addr.city, addr.state, addr.zip]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [addressQuery]);

  return (
    <>
      <div className="location-search-bar">
        <div className="location-header-search">
          <Search size={15} className="location-header-search__icon" aria-hidden="true" />
          <label htmlFor={searchInputId} className="visually-hidden">
            Search saved addresses by city, street, or ZIP code
          </label>
          <input
            id={searchInputId}
            type="search"
            placeholder="Search saved address, city, or ZIP..."
            value={addressQuery}
            onChange={(e) => onQueryChange(e.target.value)}
          />
        </div>
      </div>

      <div className="location-dialog__body">
        <fieldset className="location-radio-fieldset">
          <legend className="location-section-label">
            Select a Saved Shipping Address <span className="required-star">*</span>
          </legend>

          {filteredAddresses.length ? (
            <div className="location-address-scroll">
              <div
                className={`location-address-grid ${
                  singleColumn ? "location-address-grid--single" : ""
                }`}
              >
                {filteredAddresses.map((addr, idx) => {
                  const isSelected = location?.mode === "saved" && location?.addressId === addr.id;

                  return (
                    <label
                      key={addr.id}
                      className={`location-address-card ${isSelected ? "is-selected" : ""}`}
                    >
                      <input
                        type="radio"
                        name={radioGroupName}
                        value={addr.id}
                        checked={isSelected}
                        autofocus={isSelected || (idx === 0 && location?.mode !== "saved")}
                        onChange={() => onSelectAddress(addr)}
                      />
                      <span className="location-address-card__content">
                        <span className="location-address-card__top">
                          <span className="location-address-card__identity">
                            <strong>{addr.name}</strong>
                            <span className="location-address-card__sep" aria-hidden="true">·</span>
                            <span className="location-address-card__label">{addr.label}</span>
                          </span>
                          {addr.isDefault && <span className="location-default-tag">Default</span>}
                        </span>
                        <span className="location-address-card__address-line">
                          {addr.street}, {addr.city}, {addr.state} <strong>{addr.zip}</strong>
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="location-empty-search">
              <span>No saved addresses match &ldquo;{addressQuery}&rdquo;.</span>
              <button
                type="button"
                className="location-detect-btn"
                onClick={() => onQueryChange("")}
              >
                Clear search
              </button>
            </div>
          )}
        </fieldset>
      </div>
    </>
  );
}
