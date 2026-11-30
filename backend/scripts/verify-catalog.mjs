import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const directory = await fs.mkdtemp(path.join(os.tmpdir(), "sonnys-catalog-test-"));
process.env.CATALOG_DATA_DIR = directory;
process.env.CATALOG_SNAPSHOT_PATH = path.join(directory, "search-index.json");
process.env.CATALOG_SNAPSHOT_MANIFEST_PATH = path.join(directory, "manifest.json");
process.env.BIGCOMMERCE_STORE_HASH = "test-store";
process.env.BIGCOMMERCE_AUTH_TOKEN = "test-token";
process.env.SHOP_URL = "https://sandboxshop.sonnysdirect.com/";
delete process.env.VERCEL;

const originalFetch = globalThis.fetch;
const requests = [];
const products = [
  { id: 10851, sku: "10006171", name: "Y-Type Line Strainer, 3/4in", price: 64.14, categories: [7], is_visible: true, inventory_level: 6, availability: "available", custom_url: { url: "/parts/10006171-y-type-line-strainer" },
    images: [
      { id: 1, is_thumbnail: false, sort_order: 0, url_standard: "https://cdn11.bigcommerce.com/s-test/secondary.jpg", url_thumbnail: "https://cdn11.bigcommerce.com/s-test/secondary-thumb.jpg" },
      { id: 2, is_thumbnail: true, sort_order: 1, url_standard: "https://cdn11.bigcommerce.com/s-test/primary-standard.jpg", url_thumbnail: "https://cdn11.bigcommerce.com/s-test/primary-thumb.jpg" },
    ] },
  { id: 10852, sku: "10002519", name: "90° Street Elbow", price: 0, calculated_price: 0, is_visible: true, inventory_level: 47, availability: "available", custom_url: { url: "/parts/10002519-90-street-elbow" } },
];
const metafields = [
  { id: 56200, resource_type: "product", resource_id: 10851, namespace: "product_data", key: "product_attributes", value: JSON.stringify({ spec_block: [{ key: "Material", value: "Brass" }, { key: "Port Size", value: "3/4in" }], used_on: [{ used_on_name: "Sonny's Conveyor" }] }) },
  { id: 56201, resource_type: "product", resource_id: 10851, namespace: "rpm_0", key: "attribute_key:rpm", value: "75" },
  { id: 56202, resource_type: "product", resource_id: 10852, namespace: "product_data", key: "product_attributes", value: "{}" },
];
const categories = [{ id: 7, name: "Strainers" }];

globalThis.fetch = async (input, init) => {
  const url = new URL(input);
  assert.equal(init.headers["X-Auth-Token"], "test-token");
  requests.push(url.pathname + url.search);
  if (url.pathname.endsWith("/10852/variants")) {
    return new Response(JSON.stringify({ data: [{ id: 1, sku: "A", price: 11.37 }, { id: 2, sku: "B", price: 12.10 }],
      meta: { pagination: { total: 2, total_pages: 1, current_page: 1 } } }), { status: 200 });
  }
  const isMeta = url.pathname.endsWith("/metafields");
  const isCategories = url.pathname.endsWith("/categories");
  if (!isMeta && !isCategories) assert.equal(url.searchParams.get("include"), "images");
  const page = Number(url.searchParams.get("page") || 1);
  const all = isMeta ? metafields : isCategories ? categories : products;
  const data = page === 1 ? all.slice(0, 1) : all.slice(1);
  return new Response(JSON.stringify({ data, meta: { pagination: { total: all.length, total_pages: isCategories ? 1 : 2, current_page: page }, cursor_pagination: { links: { next: "?after=example" } } } }), { status: 200 });
};

try {
  const { CATALOG_REFRESH_MS, catalogRefreshDue, syncCatalog, readJson, joinCatalog, buildSearchIndex } = await import("../catalog.js");
  const manifest = await syncCatalog();
  assert.equal(manifest.products, 2);
  assert.equal(manifest.metafields, 3);
  assert.equal(manifest.categories, 1);
  assert.equal(manifest.indexed, 2);
  const lastSync = Date.parse(manifest.updatedAt);
  assert.equal(catalogRefreshDue(manifest, lastSync + CATALOG_REFRESH_MS - 1), false);
  assert.equal(catalogRefreshDue(manifest, lastSync + CATALOG_REFRESH_MS), true);
  assert.equal(catalogRefreshDue(null), true);
  assert.equal((await readJson("products")).length, 2);
  assert.equal((await readJson("metafields")).length, 3);
  const combined = await readJson("combined");
  assert.equal(combined[0].metafields.length, 2);
  assert.equal(combined[1].metafields.length, 1);
  assert.equal(combined[0].metafields[0].resource_id, combined[0].id);
  const index = await readJson("index");
  assert.equal(index[0].route, "https://sandboxshop.sonnysdirect.com/parts/10006171-y-type-line-strainer");
  assert.match(index[0].documentText, /Brass/);
  assert.match(index[0].documentText, /Sonny's Conveyor/);
  assert.equal(index[0].category, "Strainers");
  assert.equal(index[0].specs.rpm, "75");
  assert.equal(index[0].imageUrl, "https://cdn11.bigcommerce.com/s-test/primary-standard.jpg");
  assert.equal(index[1].imageUrl, "");
  assert.equal(index[1].priceDisplay, "$11.37 - $12.10");
  assert.equal(requests.length, 6);
  assert.ok(requests.every((request) => request.includes("limit=250")));
  assert.deepEqual(joinCatalog([], metafields), []);
  assert.deepEqual(buildSearchIndex([{ id: 1, name: "Missing URL" }]), []);
  const { SonnysSkillRagEngine } = await import("../ragEngine.js");
  const rag = new SonnysSkillRagEngine();
  await rag.init();
  assert.equal(rag.products.length, 2);
  const answer = await rag.chat("Find SKU 10006171");
  assert.equal(answer.products[0].route, index[0].route);
  assert.equal(answer.products[0].imageUrl, "https://cdn11.bigcommerce.com/s-test/primary-standard.jpg");
  console.log("Catalog pagination, metafield join, JSON persistence, and exact product URLs PASS");
} finally {
  globalThis.fetch = originalFetch;
  await fs.rm(directory, { recursive: true, force: true });
}
