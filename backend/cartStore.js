import crypto from "node:crypto";

const MAX_CARTS = 5000;

function parseUnitPrice(priceDisplay) {
  const match = String(priceDisplay || "").match(/\$([\d,]+(?:\.\d+)?)/);
  if (!match) return 0;
  const parsed = Number(match[1].replace(/,/g, ""));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export function extractGuestToken(req) {
  const headers = req?.headers || {};
  const candidates = [
    headers["x-sf-csrf-token"],
    headers["x-xsrf-token"],
    headers["x-guest-token"],
    req?.body?.sfCsrfToken,
    req?.body?.xsrfToken,
    req?.body?.guestToken,
    req?.query?.guestToken,
  ];
  for (const raw of candidates) {
    const cleaned = String(raw || "").trim();
    if (cleaned && cleaned !== "undefined" && cleaned !== "null") {
      return cleaned.slice(0, 256);
    }
  }
  return "";
}

export class GuestCartStore {
  constructor() {
    this.carts = new Map();
  }

  getCart(guestToken) {
    const existing = this.carts.get(guestToken);
    if (!existing) {
      return { cartId: null, guestToken, items: [], totalQuantity: 0, subtotal: 0, updatedAt: null };
    }
    // Refresh recency order cleanly for bounded LRU eviction.
    this.carts.delete(guestToken);
    this.carts.set(guestToken, existing);
    return existing;
  }

  addItem(guestToken, { product, quantity = 1, variantId = null, externalCartId = "" }) {
    const qty = Math.min(999, Math.max(1, Math.floor(Number(quantity) || 1)));
    const normalizedVariantId = variantId != null && variantId !== "" ? Number(variantId) : null;
    const matchedVariant = normalizedVariantId
      ? (product.variantOptions || []).find((v) => Number(v.variantId) === normalizedVariantId)
      : null;

    const current = this.carts.get(guestToken);
    const items = current ? current.items.map((item) => ({ ...item })) : [];
    const itemKey = `${product.id}:${normalizedVariantId ?? "base"}`;
    const unitPrice = parseUnitPrice(product.priceDisplay);
    const sku = matchedVariant?.sku || product.sku;
    const name = matchedVariant?.name ? `${product.name} (${matchedVariant.name})` : product.name;

    let addedItem;
    const existingIdx = items.findIndex((item) => item.key === itemKey);
    if (existingIdx >= 0) {
      items[existingIdx].quantity += qty;
      addedItem = items[existingIdx];
    } else {
      addedItem = {
        key: itemKey,
        productId: Number(product.id) || product.id,
        variantId: normalizedVariantId,
        sku,
        name,
        unitPrice,
        priceDisplay: product.priceDisplay || "Price unavailable",
        imageUrl: product.imageUrl || "",
        route: product.route || "",
        quantity: qty,
      };
      items.push(addedItem);
    }

    const totalQuantity = items.reduce((sum, item) => sum + item.quantity, 0);
    const subtotal = Number(items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0).toFixed(2));
    const cart = {
      cartId: String(externalCartId || current?.cartId || `guest-${crypto.randomUUID()}`),
      guestToken,
      items,
      totalQuantity,
      subtotal,
      updatedAt: new Date().toISOString(),
    };

    if (!current && this.carts.size >= MAX_CARTS) {
      const oldestKey = this.carts.keys().next().value;
      if (oldestKey) this.carts.delete(oldestKey);
    } else if (current) {
      this.carts.delete(guestToken);
    }
    this.carts.set(guestToken, cart);
    return { ok: true, cart, item: addedItem, totalQuantity, subtotal, cartId: cart.cartId };
  }
}

/**
 * Registers token-isolated guest cart endpoints shared by both root and standalone servers.
 */
export function registerCartRoutes(app, { findProduct, initPromise }) {
  const store = new GuestCartStore();

  app.get("/api/cart", async (req, res) => {
    const guestToken = extractGuestToken(req);
    if (!guestToken) {
      return res.status(400).json({ error: "Missing guest session or CSRF token." });
    }
    return res.json(store.getCart(guestToken));
  });

  app.post("/api/cart/add", async (req, res) => {
    try {
      await initPromise;
      const guestToken = extractGuestToken(req);
      if (!guestToken) {
        return res.status(400).json({ error: "Missing guest session or CSRF token." });
      }

      const rawProductId = req.body?.productId ?? req.body?.id ?? "";
      const rawSku = req.body?.sku ?? "";
      const product = findProduct(rawProductId, rawSku);
      if (!product) {
        return res.status(404).json({ error: "Product not found in catalog." });
      }

      const quantity = Number(req.body?.quantity ?? 1);
      if (!Number.isFinite(quantity) || quantity < 1 || quantity > 999) {
        return res.status(400).json({ error: "Quantity must be between 1 and 999." });
      }

      const variantId = req.body?.variantId ?? null;
      const externalCartId = typeof req.body?.cartId === "string" ? req.body.cartId.trim() : "";
      const result = store.addItem(guestToken, { product, quantity, variantId, externalCartId });
      return res.json(result);
    } catch (error) {
      console.error("[API /api/cart/add] Error:", error);
      return res.status(500).json({ error: "Could not add item to cart." });
    }
  });
}
