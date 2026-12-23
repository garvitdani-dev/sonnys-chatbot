import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronUp, MapPin, Search, X } from "lucide-react";
import { SAVED_ADDRESSES, WAREHOUSES, formatHeaderLocationLabel } from "../data/locations";

export function FloatingLocationWidget({ location, onSelectLocation, onShowToast }) {
  const [isOpen, setIsOpen] = useState(false);
  const [addressQuery, setAddressQuery] = useState("");
  const containerRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;

    const onPointerDown = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen]);

  const filteredAddresses = useMemo(() => {
    const q = addressQuery.trim().toLowerCase();
    if (!q) return SAVED_ADDRESSES;
    return SAVED_ADDRESSES.filter((addr) =>
      [addr.label, addr.street, addr.city, addr.state, addr.zip]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [addressQuery]);

  const handleSelectSaved = (addr) => {
    onSelectLocation({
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
      `Shipping location updated to ${addr.city}, ${addr.state} ${addr.zip} (${wh?.shortName || "Regional"} Hub).`
    );
  };

  return (
    <div className="floating-location-root" ref={containerRef}>
      {isOpen && (
        <section
          className="floating-location-window"
          aria-label="Select shipping address"
        >
          <div className="floating-location-window__head">
            <span>Shipping Location</span>
            <button
              type="button"
              className="floating-location-window__close"
              aria-label="Close shipping location"
              onClick={() => setIsOpen(false)}
            >
              <X size={15} />
            </button>
          </div>

          <div className="floating-location-window__search">
            <Search size={13} aria-hidden="true" />
            <input
              type="search"
              placeholder="Search address or postal code..."
              value={addressQuery}
              onChange={(e) => setAddressQuery(e.target.value)}
              aria-label="Search saved addresses"
            />
          </div>

          <div className="floating-location-window__list" role="radiogroup" aria-label="Saved addresses">
            {filteredAddresses.length ? (
              filteredAddresses.map((addr) => {
                const isSelected = location?.mode === "saved" && location?.addressId === addr.id;
                return (
                  <label
                    key={addr.id}
                    className={`floating-location-row ${isSelected ? "is-selected" : ""}`}
                  >
                    <input
                      type="radio"
                      name="floating-shipping-location"
                      value={addr.id}
                      checked={isSelected}
                      onChange={() => handleSelectSaved(addr)}
                    />
                    <span className="floating-location-row__text">
                      <span className="floating-location-row__main">
                        {addr.street}, {addr.city}, {addr.state} <strong>{addr.zip}</strong>
                      </span>
                      <span className="floating-location-row__sub">{addr.label}</span>
                    </span>
                  </label>
                );
              })
            ) : (
              <div className="floating-location-empty">
                No address matches &ldquo;{addressQuery}&rdquo;
              </div>
            )}
          </div>
        </section>
      )}

      <button
        type="button"
        className="floating-location-pill"
        aria-expanded={isOpen}
        title={formatHeaderLocationLabel(location)}
        aria-label={`Change shipping address. Currently ${formatHeaderLocationLabel(location)}`}
        onClick={() => {
          setIsOpen((prev) => {
            const next = !prev;
            if (next) setAddressQuery("");
            return next;
          });
        }}
      >
        <MapPin size={15} className="floating-location-pill__pin" aria-hidden="true" />
        <span className="floating-location-pill__text">
          {formatHeaderLocationLabel(location)}
        </span>
        <ChevronUp
          size={14}
          className={`floating-location-pill__chev ${isOpen ? "is-open" : ""}`}
          aria-hidden="true"
        />
      </button>
    </div>
  );
}
