// Warehouse distribution centers, saved customer addresses, and ZIP-to-warehouse resolution

export const WAREHOUSES = {
  tamarac: {
    id: "tamarac",
    name: "Tamarac, FL Distribution Center",
    shortName: "Tamarac, FL",
    code: "FL-DC",
    state: "FL",
    transitEstimate: "1–2 business days",
    shippingNote: "Ships today from Tamarac, FL Hub",
    priceFactor: 1.0,
  },
  indianapolis: {
    id: "indianapolis",
    name: "Indianapolis, IN Distribution Center",
    shortName: "Indianapolis, IN",
    code: "IN-DC",
    state: "IN",
    transitEstimate: "1–2 business days",
    shippingNote: "90% of orders arrive in 2 days or less",
    priceFactor: 1.02,
  },
  dallas: {
    id: "dallas",
    name: "Dallas, TX Distribution Center",
    shortName: "Dallas, TX",
    code: "TX-DC",
    state: "TX",
    transitEstimate: "2–3 business days",
    shippingNote: "Ships from Dallas, TX Regional Hub",
    priceFactor: 1.04,
  },
  phoenix: {
    id: "phoenix",
    name: "Phoenix, AZ Distribution Center",
    shortName: "Phoenix, AZ",
    code: "AZ-DC",
    state: "AZ",
    transitEstimate: "2–4 business days",
    shippingNote: "Ships from Phoenix, AZ West Hub",
    priceFactor: 1.05,
  },
};

export const SAVED_ADDRESSES = [
  {
    id: "addr-championsgate-33896",
    name: "Jane Doe",
    label: "ChampionsGate Wash #1",
    street: "123 Mystery Lane",
    city: "ChampionsGate",
    state: "FL",
    zip: "33896",
    warehouseId: "tamarac",
    isDefault: true,
  },
  {
    id: "addr-tamarac-33321",
    name: "Jane Doe",
    label: "Tamarac HQ Facility",
    street: "5870 Hiatus Road",
    city: "Tamarac",
    state: "FL",
    zip: "33321",
    warehouseId: "tamarac",
    isDefault: false,
  },
  {
    id: "addr-indianapolis-46241",
    name: "Jane Doe",
    label: "Midwest Express Wash",
    street: "4820 W Bradbury Ave",
    city: "Indianapolis",
    state: "IN",
    zip: "46241",
    warehouseId: "indianapolis",
    isDefault: false,
  },
  {
    id: "addr-dallas-75234",
    name: "Jane Doe",
    label: "Lone Star Tunnel",
    street: "2410 Valley View Ln",
    city: "Dallas",
    state: "TX",
    zip: "75234",
    warehouseId: "dallas",
    isDefault: false,
  },
  {
    id: "addr-phoenix-85043",
    name: "Jane Doe",
    label: "Desert Shine Wash",
    street: "6105 W Buckeye Rd",
    city: "Phoenix",
    state: "AZ",
    zip: "85043",
    warehouseId: "phoenix",
    isDefault: false,
  },
];

export const DEFAULT_LOCATION = {
  mode: "saved",
  addressId: SAVED_ADDRESSES[0].id,
  name: SAVED_ADDRESSES[0].name,
  city: SAVED_ADDRESSES[0].city,
  state: SAVED_ADDRESSES[0].state,
  zip: SAVED_ADDRESSES[0].zip,
  street: SAVED_ADDRESSES[0].street,
  warehouseId: SAVED_ADDRESSES[0].warehouseId,
  isServiceable: true,
  isFallbackLargestWarehouse: false,
};

const ZIP_CITY_HINTS = {
  "33896": { city: "ChampionsGate", state: "FL" },
  "33321": { city: "Tamarac", state: "FL" },
  "32801": { city: "Orlando", state: "FL" },
  "33101": { city: "Miami", state: "FL" },
  "30301": { city: "Atlanta", state: "GA" },
  "46241": { city: "Indianapolis", state: "IN" },
  "46204": { city: "Indianapolis", state: "IN" },
  "60601": { city: "Chicago", state: "IL" },
  "10001": { city: "New York", state: "NY" },
  "75234": { city: "Dallas", state: "TX" },
  "77001": { city: "Houston", state: "TX" },
  "85043": { city: "Phoenix", state: "AZ" },
  "90001": { city: "Los Angeles", state: "CA" },
  "98101": { city: "Seattle", state: "WA" },
};

/**
 * Validate postal code input for the PDP location check field.
 * Accepts 5 or 6 numeric digits (empty resets to header location).
 */
export function validatePostalCode(rawInput) {
  const trimmed = String(rawInput || "").trim();
  if (!trimmed) {
    return { valid: true, isEmpty: true, error: "" };
  }
  if (/[^0-9]/.test(trimmed)) {
    return {
      valid: false,
      isEmpty: false,
      error: "Only numbers are allowed in the postal code.",
    };
  }
  if (trimmed.length < 5 || trimmed.length > 6) {
    return {
      valid: false,
      isEmpty: false,
      error: "Postal code must be 5 or 6 digits. Please enter appropriately.",
    };
  }
  return { valid: true, isEmpty: false, error: "" };
}

/**
 * Resolve any user-entered ZIP code into a location object.
 * Invalid or unserviceable ZIPs trigger the largest-inventory warehouse fallback
 * per Jira AC: "If the zip entered is invalid or not serviceable, then the system
 * should display warehouse with the largest amount of inventory."
 */
export function resolveZipLocation(rawInput) {
  const cleaned = String(rawInput || "").trim();
  const fiveDigitMatch = cleaned.match(/^(\d{5})(?:-\d{4})?$/);

  if (!fiveDigitMatch) {
    return {
      mode: "zip",
      addressId: null,
      name: "Customer",
      city: "Unrecognized ZIP",
      state: "",
      zip: cleaned || "Invalid",
      street: "",
      warehouseId: null,
      isServiceable: false,
      isFallbackLargestWarehouse: true,
    };
  }

  const zip5 = fiveDigitMatch[1];
  const prefix3 = Number(zip5.slice(0, 3));
  const num = Number(zip5);

  // Explicit unserviceable test/non-continental ranges
  const isUnserviceable =
    zip5 === "00000" ||
    zip5 === "99999" ||
    num < 1000 ||
    (prefix3 >= 6 && prefix3 <= 9) || // PR / VI
    (prefix3 >= 967 && prefix3 <= 969) || // HI / GU
    (prefix3 >= 995 && prefix3 <= 999); // AK

  if (isUnserviceable) {
    return {
      mode: "zip",
      addressId: null,
      name: "Customer",
      city: "Outside Service Zone",
      state: "",
      zip: zip5,
      street: "",
      warehouseId: null,
      isServiceable: false,
      isFallbackLargestWarehouse: true,
    };
  }

  // Check if it matches a saved address
  const savedMatch = SAVED_ADDRESSES.find((a) => a.zip === zip5);
  if (savedMatch) {
    return {
      mode: "saved",
      addressId: savedMatch.id,
      name: savedMatch.name,
      city: savedMatch.city,
      state: savedMatch.state,
      zip: savedMatch.zip,
      street: savedMatch.street,
      warehouseId: savedMatch.warehouseId,
      isServiceable: true,
      isFallbackLargestWarehouse: false,
    };
  }

  // Map continental US 5-digit ZIP prefix to Sonny's nearest distribution center
  let warehouseId = "indianapolis";
  let fallbackRegionCity = "Midwest Service Area";
  let fallbackRegionState = "IN";

  if (prefix3 >= 290 && prefix3 <= 399) {
    warehouseId = "tamarac";
    fallbackRegionCity = prefix3 >= 320 && prefix3 <= 349 ? "Florida Service Area" : "Southeast Area";
    fallbackRegionState = prefix3 >= 320 && prefix3 <= 349 ? "FL" : "GA";
  } else if (prefix3 >= 700 && prefix3 <= 799) {
    warehouseId = "dallas";
    fallbackRegionCity = "South Central Area";
    fallbackRegionState = "TX";
  } else if (prefix3 >= 800 && prefix3 <= 994) {
    warehouseId = "phoenix";
    fallbackRegionCity = "Western Service Area";
    fallbackRegionState = "AZ";
  } else {
    warehouseId = "indianapolis";
    fallbackRegionCity = prefix3 < 290 ? "Northeast Area" : "Midwest Area";
    fallbackRegionState = prefix3 < 290 ? "NY" : "IN";
  }

  const hint = ZIP_CITY_HINTS[zip5];

  return {
    mode: "zip",
    addressId: null,
    name: "Customer",
    city: hint?.city || fallbackRegionCity,
    state: hint?.state || fallbackRegionState,
    zip: zip5,
    street: "",
    warehouseId,
    isServiceable: true,
    isFallbackLargestWarehouse: false,
  };
}

function hashSku(str) {
  let h = 0;
  for (let i = 0; i < str.length; i += 1) {
    h = (h * 31 + str.charCodeAt(i)) >>> 0;
  }
  return h;
}

/**
 * Compute realistic, deterministic per-warehouse stock, regional price, and
 * delivery estimate for any product and selected customer location.
 */
export function getProductWarehouseInfo(product, location) {
  if (!product) {
    return null;
  }

  const baseLocal = product.inventory?.local ?? 0;
  const baseNetwork = product.inventory?.network ?? 0;

  // Allow explicit per-warehouse overrides on a product, otherwise distribute deterministically
  let stocksByWarehouse;
  if (product.warehouseInventory) {
    stocksByWarehouse = { ...product.warehouseInventory };
  } else if (baseNetwork === 0) {
    stocksByWarehouse = { tamarac: 0, indianapolis: 0, dallas: 0, phoenix: 0 };
  } else {
    const seed = hashSku(product.sku || product.id || "0");
    const tamaracQty = baseLocal;
    const remaining = Math.max(0, baseNetwork - tamaracQty);
    const indyShare = remaining > 0 ? Math.max(1, Math.round(remaining * (0.42 + (seed % 15) / 100))) : 0;
    const dallasShare = remaining > indyShare ? Math.max(0, Math.round((remaining - indyShare) * 0.6)) : 0;
    const phoenixShare = Math.max(0, remaining - indyShare - dallasShare);

    stocksByWarehouse = {
      tamarac: tamaracQty,
      indianapolis: indyShare,
      dallas: dallasShare,
      phoenix: phoenixShare,
    };
  }

  const totalNetwork = Object.values(stocksByWarehouse).reduce((sum, n) => sum + n, 0);

  // Find warehouse with largest inventory
  const warehouseOrder = ["tamarac", "indianapolis", "dallas", "phoenix"];
  let largestWarehouseId = warehouseOrder[0];
  let largestQty = -1;
  for (const wId of warehouseOrder) {
    const qty = stocksByWarehouse[wId] ?? 0;
    if (qty > largestQty) {
      largestQty = qty;
      largestWarehouseId = wId;
    }
  }

  const isFallback = Boolean(location?.isFallbackLargestWarehouse || !location?.warehouseId);
  const activeWarehouseId = isFallback ? largestWarehouseId : location.warehouseId;
  const activeWarehouse = WAREHOUSES[activeWarehouseId] || WAREHOUSES[largestWarehouseId];
  const localQty = stocksByWarehouse[activeWarehouse.id] ?? 0;

  // Compute regional price for standard/configurable priced items
  const basePrice = Number(product.price) || 0;
  const regionalPrice =
    basePrice > 0
      ? Number((basePrice * (isFallback ? 1.0 : activeWarehouse.priceFactor)).toFixed(2))
      : 0;

  let stockStatusLabel = product.stockBadge;
  let stockTone = product.stockTone || "success";
  let deliveryEstimate = product.deliveryEstimate;

  if (product.type === "quote") {
    stockStatusLabel = "Equipment Quote";
    stockTone = "info";
    deliveryEstimate = `Regional Specialist (${activeWarehouse.shortName})`;
  } else if (totalNetwork === 0) {
    stockStatusLabel = "Back Ordered";
    stockTone = "warning";
    deliveryEstimate = "Back Ordered • Est. 7–10 business days";
  } else if (localQty === 0) {
    const altWarehouse = WAREHOUSES[largestWarehouseId];
    stockStatusLabel = `Ships from ${altWarehouse.shortName}`;
    stockTone = "info";
    deliveryEstimate = `Transfer from ${altWarehouse.shortName} • Est. 3–5 business days`;
  } else if (localQty <= 8) {
    stockStatusLabel = `Low Stock (${localQty} at ${activeWarehouse.shortName})`;
    stockTone = "warning";
    deliveryEstimate = `${activeWarehouse.shippingNote} • Est. ${activeWarehouse.transitEstimate}`;
  } else {
    stockStatusLabel = `In Stock (${localQty} local)`;
    stockTone = "success";
    deliveryEstimate = `${activeWarehouse.shippingNote} • Est. ${activeWarehouse.transitEstimate}`;
  }

  return {
    activeWarehouse,
    largestWarehouse: WAREHOUSES[largestWarehouseId],
    isFallbackLargestWarehouse: isFallback,
    localQty,
    totalNetwork,
    stocksByWarehouse,
    regionalPrice,
    regionalPriceDisplay: basePrice > 0 ? `$${regionalPrice.toFixed(2)}` : product.priceDisplay,
    stockStatusLabel,
    stockTone,
    deliveryEstimate,
  };
}

export function formatHeaderLocationLabel(location) {
  if (!location) return "Choose your location";
  if (location.isFallbackLargestWarehouse) {
    return `ZIP ${location.zip} (Largest Stock Warehouse)`;
  }
  if (location.street && location.city && location.state) {
    return `${location.street}, ${location.city}, ${location.state} ${location.zip}`;
  }
  if (location.city && location.state) {
    return `${location.city}, ${location.state} ${location.zip}`;
  }
  return `ZIP ${location.zip}`;
}
