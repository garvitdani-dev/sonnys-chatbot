import assert from "node:assert/strict";
import { createServer } from "node:http";
import fs from "node:fs";

process.env.VERCEL = "1";
process.env.OPENAI_API_KEY = "test-key-never-sent";

const realFetch = globalThis.fetch;
let embeddingCalls = 0;
let completionCalls = 0;

globalThis.fetch = async (input, init) => {
  const url = String(input?.url || input);
  if (url.startsWith("https://api.openai.com/v1/embeddings")) {
    embeddingCalls += 1;
    const body = JSON.parse(init.body);
    const inputs = Array.isArray(body.input) ? body.input : [body.input];
    return new Response(JSON.stringify({
      data: inputs.map((_, index) => ({ index, embedding: [1, 0, 0] })),
      usage: { total_tokens: 7 },
    }), { headers: { "Content-Type": "application/json" } });
  }
  if (url.startsWith("https://api.openai.com/v1/chat/completions")) {
    completionCalls += 1;
    return new Response(JSON.stringify({
      usage: { prompt_tokens: 320, completion_tokens: 42, total_tokens: 362 },
      choices: [{ message: { content: JSON.stringify({
        reply: "For warranty help, call Sonny's Support at 1-800-327-8723.",
        productIds: [],
        suggestedFollowUps: ["How do I request an RMA?"],
      }) } }],
    }), { headers: { "Content-Type": "application/json" } });
  }
  return realFetch(input, init);
};

const { default: app } = await import("../api/chat.js");
const server = createServer(app);
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${server.address().port}`;

try {
  const script = await fetch(`${base}/sonnys-chat.js`);
  assert.equal(script.status, 200);
  assert.match(script.headers.get("content-type"), /javascript/);
  assert.ok((await script.text()).length > 100_000);

  const health = await (await fetch(`${base}/api/health`)).json();
  assert.equal(health.ready, true);
  assert.equal(health.configured, true);
  assert.ok(health.skillsLoaded > 0);
  assert.ok(health.productsIndexed > 8000);
  assert.ok(health.embeddingsCached > 0);

  const preflight = await fetch(`${base}/api/chat`, {
    method: "OPTIONS",
    headers: {
      Origin: "https://another-website.example",
      "Access-Control-Request-Method": "POST",
      "Access-Control-Request-Headers": "content-type",
    },
  });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get("access-control-allow-origin"), "*");

  const response = await fetch(`${base}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://another-website.example" },
    body: JSON.stringify({ message: "Tell me about warranty", history: [] }),
  });
  assert.equal(response.status, 200);
  const chat = await response.json();
  assert.match(chat.reply, /warranty help/i);
  assert.equal(chat.usage.inputTokens, 320);
  assert.equal(chat.usage.outputTokens, 42);
  assert.equal(completionCalls, 1);
  assert.ok(embeddingCalls >= 1);
  const catalogResponse = await fetch(`${base}/api/chat`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: "Find Cyclonic Central Vacuum System, 3.5HP", history: [] }),
  });
  const catalog = await catalogResponse.json();
  assert.equal(catalogResponse.status, 200);
  assert.equal(catalog.products[0].name, "Cyclonic Central Vacuum System, 3.5HP");
  assert.ok(catalog.products[0].route.startsWith("https://sandboxshop.sonnysdirect.com/parts/"));
  assert.notEqual(catalog.products[0].priceDisplay, "$0.00");
  assert.ok(Number.isFinite(catalog.products[0].productId));
  const cartAddRes = await fetch(`${base}/api/cart/add`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-SF-CSRF-Token": "vercel-guest-csrf", "X-Xsrf-Token": "vercel-guest-xsrf" },
    body: JSON.stringify({ productId: catalog.products[0].productId, variantId: catalog.products[0].variantId, sku: catalog.products[0].sku, quantity: 2 }),
  });
  assert.equal(cartAddRes.status, 200);
  const cartAdd = await cartAddRes.json();
  assert.equal(cartAdd.totalQuantity, 2);
  const cartGetRes = await fetch(`${base}/api/cart`, { headers: { "X-SF-CSRF-Token": "vercel-guest-csrf" } });
  assert.equal(cartGetRes.status, 200);
  assert.equal((await cartGetRes.json()).totalQuantity, 2);
  assert.equal((await fetch(`${base}/embed-demo.html`)).status, 200);
  assert.equal((await fetch(`${base}/api/missing`)).status, 404);
  assert.ok(fs.existsSync(new URL("../backend/knowledge/data/embeddings_cache.json", import.meta.url)));
  console.log("Vercel-style API, packaged cache, chatbot reply, CORS, and embed asset: PASS");
} finally {
  server.close();
  globalThis.fetch = realFetch;
}
