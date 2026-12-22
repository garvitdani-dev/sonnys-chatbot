import { useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Globe, MapPin, Warehouse, X } from "lucide-react";
import {
  SAVED_ADDRESSES,
  WAREHOUSES,
  resolveZipLocation,
} from "../data/locations";

export function LocationModal({
  isOpen,
  location,
  productContextName = "",
  onSelectLocation,
  onClose,
  onShowToast,
}) {
  const dialogRef = useRef(null);
  const initialLocationRef = useRef(location);
  const [zipInput, setZipInput] = useState("");
  const [zipError, setZipError] = useState("");
  const [detecting, setDetecting] = useState(false);

  // Sync native <dialog> open/close state
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      initialLocationRef.current = location;
      setZipError("");
      setZipInput(location?.mode === "zip" ? location.zip : "");
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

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
    setZipError("");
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
  };

  const handleZipSubmit = (e) => {
    e.preventDefault();
    const trimmed = zipInput.trim();
    if (!trimmed) {
      setZipError("Please enter a ZIP code.");
      return;
    }

    setZipError("");
    const resolved = resolveZipLocation(trimmed);
    onSelectLocation(resolved);

    if (resolved.isFallbackLargestWarehouse) {
      onShowToast?.(
        `ZIP "${resolved.zip}" is invalid or unserviceable — displaying warehouse with largest inventory.`
      );
    } else {
      const wh = WAREHOUSES[resolved.warehouseId];
      onShowToast?.(
        `Shipping ZIP updated to ${resolved.zip} (${wh?.name || "Regional Warehouse"}).`
      );
    }
    dialogRef.current?.close();
  };

  const handleUseCurrentLocation = () => {
    setZipError("");
    setDetecting(true);

    const applyDetectedZip = (zip, label) => {
      const resolved = resolveZipLocation(zip);
      onSelectLocation(resolved);
      setDetecting(false);
      onShowToast?.(`Detected location: ${label} (${resolved.zip})`);
      dialogRef.current?.close();
    };

    if (!("geolocation" in navigator)) {
      applyDetectedZip("46241", "Indianapolis, IN");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        // Rough continental US bounding check to map detected coordinates to nearest Sonny's hub
        if (latitude > 24 && latitude < 31 && longitude > -88 && longitude < -79) {
          applyDetectedZip("33896", "ChampionsGate, FL");
        } else if (longitude <= -105) {
          applyDetectedZip("85043", "Phoenix, AZ");
        } else if (longitude > -105 && longitude <= -92 && latitude < 37) {
          applyDetectedZip("75234", "Dallas, TX");
        } else {
          applyDetectedZip("46241", "Indianapolis, IN");
        }
      },
      () => {
        // Prototype fallback if permission is denied or unavailable
        applyDetectedZip("46241", "Indianapolis, IN");
      },
      { timeout: 2000 }
    );
  };

  const handleSaveAndClose = () => {
    const wh = location?.warehouseId ? WAREHOUSES[location.warehouseId] : null;
    if (location?.isFallbackLargestWarehouse) {
      onShowToast?.("Using warehouse with largest available inventory.");
    } else if (location?.zip) {
      onShowToast?.(
        `Delivery location set to ${location.city ? `${location.city}, ` : ""}${location.zip}${
          wh ? ` (${wh.shortName} Hub)` : ""
        }.`
      );
    }
    dialogRef.current?.close();
  };

  const handleCancel = () => {
    onSelectLocation(initialLocationRef.current);
    dialogRef.current?.close();
  };

  const activeWarehouse = location?.warehouseId ? WAREHOUSES[location.warehouseId] : null;

  return (
    <dialog
      ref={dialogRef}
      className="app-dialog location-dialog"
      closedby="any"
      aria-labelledby="location-dialog-title"
      onClose={handleDialogClose}
    >
      {/* Navy Theme Modal Header matching Image 5 */}
      <div className="location-dialog__header">
        <h1 id="location-dialog-title" className="location-dialog__title">
          Choose your location
        </h1>
        <button
          type="button"
          className="location-dialog__close"
          aria-label="Close choose your location dialog"
          onClick={handleCancel}
        >
          <X size={20} />
        </button>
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

        {location?.isFallbackLargestWarehouse && (
          <div className="location-dialog__fallback-alert" role="status">
            <AlertTriangle size={16} />
            <div>
              <strong>ZIP &ldquo;{location.zip}&rdquo; is invalid or outside standard service zones.</strong>{" "}
              Showing availability from the Sonny&apos;s warehouse with the largest available inventory.
            </div>
          </div>
        )}

        {/* Saved Addresses with Radio Button Selection (one at a time) */}
        <fieldset className="location-radio-fieldset">
          <legend className="location-section-label">
            Select a Saved Shipping Address <span className="required-star">*</span>
          </legend>

          <div className="location-address-scroll">
            <div className="location-address-grid">
              {SAVED_ADDRESSES.map((addr, idx) => {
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
        </fieldset>

        {/* Enter a ZIP Code Form */}
        <form className="location-zip-form" onSubmit={handleZipSubmit} noValidate>
          <label htmlFor="location-zip-input" className="location-section-label">
            <MapPin size={14} /> Or enter a US ZIP code
          </label>
          <div className="location-zip-row">
            <input
              id="location-zip-input"
              type="text"
              inputMode="numeric"
              maxLength={10}
              placeholder="e.g. 33896, 46241, 75234..."
              value={zipInput}
              onChange={(e) => {
                setZipInput(e.target.value);
                if (zipError) setZipError("");
              }}
              aria-describedby={zipError ? "location-zip-error" : "location-zip-help"}
            />
            <button type="submit" className="btn-navy-solid">
              APPLY ZIP
            </button>
          </div>
          {zipError ? (
            <div id="location-zip-error" className="location-zip-error" role="alert">
              {zipError}
            </div>
          ) : (
            <div id="location-zip-help" className="location-zip-help">
              Enter any 5-digit US ZIP code (invalid/unserviceable ZIPs automatically display the warehouse with the largest stock).
            </div>
          )}
        </form>

        {/* Current Location Trigger */}
        <div className="location-utility-row">
          <button
            type="button"
            className="location-detect-btn"
            onClick={handleUseCurrentLocation}
            disabled={detecting}
          >
            <Globe size={15} />
            <span>{detecting ? "Detecting current location..." : "Use my current location"}</span>
          </button>

          {activeWarehouse && !location?.isFallbackLargestWarehouse && (
            <span className="location-active-wh-pill">
              <CheckCircle2 size={14} />
              Active Hub: {activeWarehouse.shortName}
            </span>
          )}
        </div>
      </div>

      {/* Fixed Footer Buttons matching Image 5 (SAVE CHANGES navy + CANCEL light gray) */}
      <div className="location-dialog__footer">
        <button type="button" className="btn-navy-solid" onClick={handleSaveAndClose}>
          SAVE CHANGES
        </button>
        <button type="button" className="btn-gray-cancel" onClick={handleCancel}>
          CANCEL
        </button>
      </div>
    </dialog>
  );
}
