import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { get, put } from "@vercel/blob";

const localDir = process.env.CATALOG_DATA_DIR || fileURLToPath(new URL("./catalog-data/", import.meta.url));
const prefix = "sonnys-catalog";
export const CATALOG_REFRESH_MS = 48 * 60 * 60 * 1000;
const files = {
  products: "products.json",
  metafields: "metafields.json",
  combined: "combined.json",
  categories: "categories.json",
  index: "search-index.json",
  manifest: "manifest.json",
};
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const storeHash = () => process.env.BIGCOMMERCE_STORE_HASH;
const token = () => process.env.BIGCOMMERCE_AUTH_TOKEN;
const isVercel = () => Boolean(process.env.VERCEL);

export function catalogConfigured() {
  return Boolean(storeHash() && token() && (!isVercel() || (process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID)));
}

export function catalogRefreshDue(manifest, now = Date.now()) {
  const updatedAt = Date.parse(manifest?.updatedAt || "");
  return !Number.isFinite(updatedAt) || now - updatedAt >= CATALOG_REFRESH_MS;
}

async function fetchPage(kind, query) {
  const endpoint = kind === "products" ? "products" : kind === "metafields" ? "products/metafields"
    : kind === "categories" ? "categories" : `products/${encodeURIComponent(kind.split("/")[1])}/variants`;
  const url = new URL(`https://api.bigcommerce.com/stores/${encodeURIComponent(storeHash())}/v3/catalog/${endpoint}`);
  const params = new URLSearchParams(query.replace(/^\?/, ""));
  params.set("limit", "250");
  if (kind === "products") params.set("include", "images");
  url.search = params.toString();
  for (let attempt = 0; attempt < 5; attempt++) {
    const response = await fetch(url, {
      headers: { "X-Auth-Token": token(), Accept: "application/json" },
      signal: AbortSignal.timeout(20000),
    });
    if (response.ok) {
      const page = await response.json();
      if (!Array.isArray(page.data)) throw new Error(`BigCommerce ${kind} response has no data array`);
      return page;
    }
    if ((response.status === 429 || response.status >= 500) && attempt < 4) {
      const reset = Number(response.headers.get("x-rate-limit-time-reset-ms"));
      await wait(Number.isFinite(reset) && reset > 0 ? Math.min(reset, 30000) : 500 * 2 ** attempt);
      continue;
    }
    throw new Error(`BigCommerce ${kind} request failed (${response.status})`);
  }
}

async function parallelPages(kind, first, concurrency = 10) {
  const totalPages = Number(first.meta?.pagination?.total_pages || 1);
  if (!Number.isSafeInteger(totalPages) || totalPages < 1 || totalPages > 10000) {
    throw new Error(`Invalid ${kind} page count`);
  }
  const pages = Array(totalPages);
  pages[0] = first.data;
  let nextPage = 2;
  await Promise.all(Array.from({ length: Math.min(concurrency, totalPages - 1) }, async () => {
    while (nextPage <= totalPages) {
      const pageNumber = nextPage++;
      const result = await fetchPage(kind, `page=${pageNumber}`);
      if (result.meta?.pagination?.current_page !== pageNumber) {
        throw new Error(`Unexpected ${kind} page ${pageNumber}`);
      }
      pages[pageNumber - 1] = result.data;
    }
  }));
  if (pages.some((page) => !Array.isArray(page))) throw new Error(`Missing ${kind} page`);
  const data = pages.flat();
  const unique = [...new Map(data.map((item) => [item.id, item])).values()];
  const expected = Number(first.meta?.pagination?.total);
  if (Number.isFinite(expected) && unique.length < expected) {
    throw new Error(`${kind} pagination incomplete: expected at least ${expected} unique records, received ${unique.length}. Retry next run.`);
  }
  return unique;
}

async function cursorPages(kind, first) {
  const data = [...first.data];
  let next = first.meta?.cursor_pagination?.links?.next || first.meta?.pagination?.links?.next;
  const seen = new Set();
  while (next) {
    if (seen.has(next)) throw new Error(`Repeated ${kind} pagination cursor`);
    seen.add(next);
    const page = await fetchPage(kind, next);
    data.push(...page.data);
    next = page.meta?.cursor_pagination?.links?.next || page.meta?.pagination?.links?.next;
  }
  return data;
}

export async function fetchAll(kind, options = {}) {
  if (!storeHash() || !token()) throw new Error("Set BIGCOMMERCE_STORE_HASH and BIGCOMMERCE_AUTH_TOKEN");
  const first = await fetchPage(kind, "page=1");
  // Page pagination is available in both supplied responses and permits a complete sync
  // within Vercel's function limit. Cursor links remain supported if page counts are absent.
  if (first.meta?.pagination?.total_pages) {
    return parallelPages(kind, first, options.concurrency || 10);
  }
  return cursorPages(kind, first);
}

export function joinCatalog(products, metafields) {
  const byProduct = new Map();
  for (const field of metafields) {
    const key = Number(field.resource_id);
    if (field.resource_type !== "product" || !Number.isSafeInteger(key)) continue;
    if (!byProduct.has(key)) byProduct.set(key, []);
    byProduct.get(key).push(field);
  }
  return products.map((product) => ({ ...product, metafields: byProduct.get(Number(product.id)) || [] }));
}

function plainText(html) {
  return String(html || "")
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function productAttributes(product) {
  const field = (product.metafields || []).find((item) => item.namespace === "product_data" && item.key === "product_attributes");
  if (!field) return {};
  try { return JSON.parse(field.value); } catch { return {}; }
}

function primaryImageUrl(product) {
  const images = Array.isArray(product?.images) ? product.images : [];
  if (!images.length) return "";
  const sorted = [...images].sort((a, b) =>
    Number(Boolean(b?.is_thumbnail)) - Number(Boolean(a?.is_thumbnail))
    || Number(a?.sort_order ?? 0) - Number(b?.sort_order ?? 0)
  );
  const pick = sorted.find((img) => img?.url_standard || img?.url_thumbnail || img?.url_tiny);
  const candidate = pick?.url_standard || pick?.url_thumbnail || pick?.url_tiny || "";
  return /^https?:\/\//i.test(String(candidate)) ? String(candidate) : "";
}

export function buildSearchIndex(combined, shopUrl = process.env.SHOP_URL, categories = []) {
  if (!shopUrl) throw new Error("Set SHOP_URL to the storefront domain for exact product links");
  const origin = new URL(shopUrl);
  const categoryNames = new Map(categories.map((category) => [Number(category.id), String(category.name || "")]));
  return combined.filter((p) => p.is_visible !== false).map((p) => {
    const attrs = productAttributes(p);
    const variants = Array.isArray(attrs.variants) ? attrs.variants : [];
    const variantIdBySku = new Map(
      (Array.isArray(p.variants) ? p.variants : [])
        .filter((v) => v?.sku && v?.id != null)
        .map((v) => [String(v.sku), Number(v.id)])
    );
    const variantOptions = variants.filter((variant) => variant?.sku).map((variant) => ({
      sku: String(variant.sku),
      variantId: variantIdBySku.get(String(variant.sku)) ?? null,
      name: String(variant.product_title || ""),
      specs: Object.fromEntries((variant.spec_block || []).filter((entry) => entry?.key && entry.value).map((entry) => [entry.key, String(entry.value)])),
    }));
    const specs = Object.fromEntries([
      ...(p.metafields || []).filter((field) => field.key?.startsWith("attribute_key:") && field.value)
        .map((field) => [field.key.slice("attribute_key:".length).replace(/_+/g, " "), String(field.value)]),
      ...(p.custom_fields || []).filter((field) => field.name && field.value)
        .map((field) => [String(field.name), String(field.value)]),
      ...(attrs.spec_block || []).filter((entry) => entry?.key && entry.value)
        .map((entry) => [entry.key, String(entry.value)]),
    ]);
    const name = String(p.name || attrs.product_title || "");
    const sku = String(p.sku || attrs.sku || "");
    const description = plainText(attrs.description || p.description).slice(0, 1200);
    const sizes = [...new Set([
      ...Object.entries(specs).filter(([key, value]) =>
        !/brand|manufacturer|part\s*#|^is\s|used\s*on/i.test(key)
        && !/^(?:true|false)$/i.test(String(value))).map(([, value]) => value),
      ...variantOptions.flatMap((variant) => Object.entries(variant.specs).filter(([key]) => /length|width|size|diameter|horsepower|power|voltage|port/i.test(key)).map(([, value]) => value)),
    ])].slice(0, 20);
    const colorText = `${name} ${description} ${Object.values(specs).join(" ")} ${variantOptions.map((variant) => `${variant.name} ${Object.values(variant.specs).join(" ")}`).join(" ")}`;
    const colors = ["blue", "black", "red", "green", "yellow", "white", "gray", "orange", "brass", "stainless"].filter((color) => new RegExp(`\\b${color}\\b`, "i").test(colorText));
    const rawPath = p.custom_url?.url;
    if (typeof rawPath !== "string" || !rawPath.startsWith("/") || rawPath.startsWith("//")) return null;
    const route = new URL(rawPath, origin).href;
    const brand = specs.Brand || variantOptions.find((variant) => variant.specs.Brand)?.specs.Brand || "";
    const productCategories = (p.categories || []).map((id) => categoryNames.get(Number(id))).filter(Boolean);
    // BigCommerce may return calculated_price=0 for a parent product even when
    // its catalog/listing price is populated. Never treat that sentinel as a sale price.
    const basePrice = [p.calculated_price, p.price, p.sale_price]
      .map(Number).find((value) => Number.isFinite(value) && value > 0);
    const variantPrices = (p.variants || []).map((variant) => {
      const prices = [variant.calculated_price, variant.price, variant.sale_price]
        .filter((value) => value !== null && value !== undefined && value !== "")
        .map(Number).filter((value) => Number.isFinite(value) && value >= 0);
      // A zero calculated price can be a placeholder when the variant's
      // catalog price is populated, but an explicit zero-priced variant is
      // part of the storefront range when other variants have a price.
      return prices.find((value) => value > 0) ?? prices[0];
    }).filter((value) => value != null);
    const minVariantPrice = variantPrices.length ? Math.min(...variantPrices) : null;
    const maxVariantPrice = variantPrices.length ? Math.max(...variantPrices) : null;
    const priceDisplay = p.is_price_hidden || (basePrice == null && !(maxVariantPrice > 0))
      ? "Price unavailable"
      : basePrice != null ? `$${basePrice.toFixed(2)}`
        : minVariantPrice < maxVariantPrice
          ? `$${minVariantPrice.toFixed(2)} - $${maxVariantPrice.toFixed(2)}`
          : `$${maxVariantPrice.toFixed(2)}`;
    const usedOn = Array.isArray(attrs.used_on) ? attrs.used_on.map((x) => x.used_on_name).filter(Boolean).join(", ") : "";
    const documentText = [name, sku, p.search_keywords, productCategories.join(", "), brand, description, Object.entries(specs).map(([k, v]) => `${k}: ${v}`).join(", "), usedOn, variantOptions.map((variant) => `${variant.sku} ${variant.name} ${Object.entries(variant.specs).map(([k, v]) => `${k}: ${v}`).join(", ")}`).join(" | ")].filter(Boolean).join(" | ").slice(0, 4000);
    return {
      id: String(p.id), sku,
      baseVariantId: p.base_variant_id ? Number(p.base_variant_id) : null,
      hasOptions: Boolean(p.option_set_id),
      variantSkus: [sku, ...variantOptions.map((variant) => variant.sku)], variantOptions, name, brand,
      category: productCategories.join(", "), subcategory: productCategories.at(-1) || "", sizes, colors, specs,
      priceDisplay, stockBadge: Number(p.inventory_level) > 0 ? "In Stock" : p.availability === "available" ? "Available" : "Check availability",
      deliveryEstimate: "", imageUrl: primaryImageUrl(p), route,
      shortDescription: description.slice(0, 300), documentText,
    };
  }).filter(Boolean);
}

async function writeJson(name, data) {
  const content = JSON.stringify(data);
  if (isVercel()) {
    await put(`${prefix}/${files[name]}`, content, {
      access: "private", allowOverwrite: true, contentType: "application/json",
      token: process.env.BLOB_READ_WRITE_TOKEN || undefined,
    });
  } else {
    await fs.mkdir(localDir, { recursive: true });
    const target = path.join(localDir, files[name]);
    await fs.writeFile(`${target}.tmp`, content);
    await fs.rename(`${target}.tmp`, target);
  }
}

export async function readJson(name) {
  if (isVercel()) {
    const result = await get(`${prefix}/${files[name]}`, {
      access: "private", token: process.env.BLOB_READ_WRITE_TOKEN || undefined,
    });
    if (!result || result.statusCode !== 200) return null;
    return JSON.parse(await new Response(result.stream).text());
  }
  try { return JSON.parse(await fs.readFile(path.join(localDir, files[name]), "utf8")); }
  catch (error) { if (error.code === "ENOENT") return null; throw error; }
}

export async function syncCatalog(options = {}) {
  if (!catalogConfigured()) throw new Error("Catalog credentials or persistent storage are not configured");
  const [products, metafields, categories] = await Promise.all([
    fetchAll("products", options), fetchAll("metafields", options), fetchAll("categories", options),
  ]);
  // Parent products with options often have a zero base price while their
  // sellable variants carry the listing price. Fetch only those variants.
  const needsVariantPrice = products.filter((product) => product.is_visible !== false &&
    ![product.calculated_price, product.price, product.sale_price].some((value) => Number(value) > 0));
  let cursor = 0;
  await Promise.all(Array.from({ length: Math.min(8, needsVariantPrice.length) }, async () => {
    while (cursor < needsVariantPrice.length) {
      const product = needsVariantPrice[cursor++];
      try { product.variants = await fetchAll(`variants/${product.id}`, options); }
      catch (error) { console.warn(`[Catalog] Variant pricing unavailable for product ${product.id}: ${error.message}`); }
    }
  }));
  const combined = joinCatalog(products, metafields);
  const index = buildSearchIndex(combined, process.env.SHOP_URL, categories);
  // Publish the manifest last so readers only see a complete sync.
  await writeJson("products", products);
  await writeJson("metafields", metafields);
  await writeJson("combined", combined);
  await writeJson("categories", categories);
  await writeJson("index", index);
  const manifest = {
    updatedAt: new Date().toISOString(), products: products.length,
    metafields: metafields.length, categories: categories.length, indexed: index.length,
  };
  await writeJson("manifest", manifest);
  return manifest;
}
