import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { SAVED_ADDRESSES } from "../data/locations";

/**
 * Reusable searchable radio-button address dropdown shared across header,
 * sub-navbar, and PDP location selectors.
 */
export function AddressRadioDropdown({
  selectedLocation,
  name = "shipping-location",
  align = "start",
  onSelectAddress,
}) {
  const [query, setQuery] = useState("");

  const filteredAddresses = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return SAVED_ADDRESSES;
    return SAVED_ADDRESSES.filter((addr) =>
      [addr.name, addr.label, addr.street, addr.city, addr.state, addr.zip]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [query]);

  return (
    <div
      className={`subnav-location-dropdown ${
        align === "end" ? "subnav-location-dropdown--end" : ""
      }`}
      role="radiogroup"
      aria-label="Select shipping address"
    >
      <div className="subnav-dropdown-search">
        <Search size={13} aria-hidden="true" />
        <input
          type="search"
          placeholder="Search address or postal code..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search shipping addresses"
          autoFocus
        />
      </div>

      <div className="subnav-dropdown-list">
        {filteredAddresses.length ? (
          filteredAddresses.map((addr) => {
            const isSelected =
              selectedLocation?.mode === "saved" &&
              selectedLocation?.addressId === addr.id;
            return (
              <label
                key={addr.id}
                className={`subnav-dropdown-item ${isSelected ? "is-selected" : ""}`}
              >
                <input
                  type="radio"
                  name={name}
                  value={addr.id}
                  checked={isSelected}
                  onChange={() => onSelectAddress?.(addr)}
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
            No address matches &ldquo;{query}&rdquo;
          </div>
        )}
      </div>
    </div>
  );
}
