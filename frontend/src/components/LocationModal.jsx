import { useEffect, useMemo, useRef, useState } from "react";
import { MapPin, Search, Warehouse, X } from "lucide-react";
import { SAVED_ADDRESSES, WAREHOUSES } from "../data/locations";

export function LocationModal({
  isOpen,
  location,
  productContextName = "",
  onSelectLocation,
  onClose,
  onShowToast,
}) {
  const dialogRef = useRef(null);
  const [addressQuery, setAddressQuery] = useState("");

  // Sync native <dialog> open/close state
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      setAddressQuery("");
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  // Light-dismiss fallback for browsers lacking <dialog closedby="any"> (e.g. Safari)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || "closedBy" in HTMLDialogElement.prototype) return undefined;

    let pressedOutside = false;
    const isOutside = (e) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };

    const onDown = (e) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
    };

    dialog.addEventListener("pointerdown", onDown);
    dialog.addEventListener("pointerup", onUp);
    return () => {
      dialog.removeEventListener("pointerdown", onDown);
      dialog.removeEventListener("pointerup", onUp);
    };
  }, []);

  const handleDialogClose = () => {
    const dialog = dialogRef.current;
    if (dialog) dialog.returnValue = "";
    onClose();
  };

  const handleSelectSaved = (addr) => {
    const nextLoc = {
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
    };
    onSelectLocation(nextLoc);
    const wh = WAREHOUSES[addr.warehouseId];
    onShowToast?.(
      `Shipping location updated to ${addr.city}, ${addr.state} ${addr.zip} (${wh?.shortName || "Regional"} Hub).`
    );
  };

  const filteredAddresses = useMemo(() => {
    const q = addressQuery.trim().toLowerCase();
    if (!q) return SAVED_ADDRESSES;
    return SAVED_ADDRESSES.filter((addr) => {
      const whName = WAREHOUSES[addr.warehouseId]?.shortName || "";
      return [addr.name, addr.label, addr.street, addr.city, addr.state, addr.zip, whName]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [addressQuery]);

  return (
    <dialog
      ref={dialogRef}
      className="app-dialog location-dialog"
      closedby="any"
      aria-labelledby="location-dialog-title"
      onClose={handleDialogClose}
    >
      {/* Navy Theme Modal Header */}
      <div className="location-dialog__header">
        <h1 id="location-dialog-title" className="location-dialog__title">
          Choose your location
        </h1>

        <button
          type="button"
          className="location-dialog__close"
          aria-label="Close choose your location dialog"
          onClick={() => dialogRef.current?.close()}
        >
          <X size={20} />
        </button>
      </div>

      {/* Slim Address Search Bar below header */}
      <div className="location-search-bar">
        <div className="location-header-search">
          <Search size={15} className="location-header-search__icon" aria-hidden="true" />
          <label htmlFor="location-address-search" className="visually-hidden">
            Search saved addresses by city, street, or ZIP code
          </label>
          <input
            id="location-address-search"
            type="search"
            placeholder="Search saved address, city, or ZIP..."
            value={addressQuery}
            onChange={(e) => setAddressQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="location-dialog__body">
        <p className="location-dialog__subtitle">
          Delivery options, local warehouse inventory, and delivery speeds may vary for different locations.
        </p>

        {productContextName && (
          <div className="location-dialog__context">
            <MapPin size={15} />
            <span>
              Updating inventory &amp; pricing for <strong>{productContextName}</strong>
            </span>
          </div>
        )}

        {/* Saved Addresses with Radio Button Selection (one at a time) */}
        <fieldset className="location-radio-fieldset">
          <legend className="location-section-label">
            Select a Saved Shipping Address <span className="required-star">*</span>
          </legend>

          {filteredAddresses.length ? (
            <div className="location-address-scroll">
              <div className="location-address-grid">
                {filteredAddresses.map((addr, idx) => {
                  const isSelected = location?.mode === "saved" && location?.addressId === addr.id;
                  const wh = WAREHOUSES[addr.warehouseId];

                  return (
                    <label
                      key={addr.id}
                      className={`location-address-card ${isSelected ? "is-selected" : ""}`}
                    >
                      <input
                        type="radio"
                        name="customer-shipping-location"
                        value={addr.id}
                        checked={isSelected}
                        autofocus={isSelected || (idx === 0 && location?.mode !== "saved")}
                        onChange={() => handleSelectSaved(addr)}
                      />
                      <span className="location-address-card__content">
                        <span className="location-address-card__top">
                          <strong>{addr.name}</strong>
                          {addr.isDefault && <span className="location-default-tag">Default</span>}
                        </span>
                        <span className="location-address-card__line">{addr.label}</span>
                        <span className="location-address-card__line">{addr.street}</span>
                        <span className="location-address-card__zip">
                          {addr.city}, {addr.state} <strong>{addr.zip}</strong>
                        </span>
                        <span className="location-address-card__wh">
                          <Warehouse size={12} /> {wh.shortName} Hub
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
                onClick={() => setAddressQuery("")}
              >
                Clear search
              </button>
            </div>
          )}
        </fieldset>
      </div>
    </dialog>
  );
}
