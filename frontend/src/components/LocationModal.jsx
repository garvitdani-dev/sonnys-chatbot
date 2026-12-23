import { useEffect, useRef, useState } from "react";
import { MapPin, X } from "lucide-react";
import { WAREHOUSES } from "../data/locations";
import { AddressSelectorList } from "./AddressSelectorList";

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
    <dialog
      ref={dialogRef}
      className="app-dialog location-dialog"
      closedby="any"
      aria-labelledby="location-dialog-title"
      onClose={handleDialogClose}
    >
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

      {productContextName && (
        <div className="location-dialog__context" style={{ margin: "0.75rem 1.25rem 0" }}>
          <MapPin size={15} />
          <span>
            Updating inventory &amp; pricing for <strong>{productContextName}</strong>
          </span>
        </div>
      )}

      <AddressSelectorList
        location={location}
        addressQuery={addressQuery}
        onQueryChange={setAddressQuery}
        onSelectAddress={handleSelectSaved}
        radioGroupName="modal-shipping-location"
        searchInputId="modal-address-search"
      />
    </dialog>
  );
}
