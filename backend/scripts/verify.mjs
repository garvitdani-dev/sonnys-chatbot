import assert from "node:assert/strict";
import { createServer } from "node:http";
import fs from "node:fs";

process.env.VERCEL = "1";
process.env.OPENAI_API_KEY = "test-key-never-sent";
process.env.BIGCOMMERCE_STORE_HASH = "";
process.env.BIGCOMMERCE_AUTH_TOKEN = "";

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
    const body = JSON.parse(init.body);
    assert.equal(body.model, "gpt-6-luna");
    assert.equal(body.reasoning_effort, "none");
    assert.equal(body.response_format?.type, "json_object");
    assert.equal("temperature" in body, false);
    const productQuery = /10006171|line strainer/i.test(body.messages.at(-1)?.content || "");
    const roleReversal = /grill brush assembly/i.test(body.messages.at(-1)?.content || "");
    return new Response(JSON.stringify({
      usage: { prompt_tokens: 320, completion_tokens: 42, total_tokens: 362 },
      choices: [{ message: { content: JSON.stringify({
        reply: roleReversal ? "Yes, I'm looking for the complete grill brush assembly." : productQuery ? "Here is the matching line strainer." : "For warranty help, call Sonny's Support at 1-800-327-8723.",
        productIds: productQuery ? ["10851"] : [],
        suggestedFollowUps: roleReversal ? ["Are you looking for the complete grill brush assembly?", "Show me grill brush assemblies"] : ["How do I request an RMA?"],
      }) } }],
    }), { headers: { "Content-Type": "application/json" } });
  }
  return realFetch(input, init);
};

const { default: app } = await import("../api/chat.js");
const server = createServer(app);
await new Promise((resolve, reject) => {
  server.once("error", reject);
  server.listen(0, "127.0.0.1", resolve);
});
const base = `http://127.0.0.1:${server.address().port}`;

try {
  const script = await fetch(`${base}/sonnys-chat.js`);
  assert.equal(script.status, 200);
  assert.match(script.headers.get("content-type"), /javascript/);
  assert.ok((await script.text()).length > 100_000);

  const healthResponse = await fetch(`${base}/api/health`);
  assert.equal(healthResponse.status, 200);
  const health = await healthResponse.json();
  assert.equal(health.ready, true);
  assert.ok(health.skillsLoaded > 0);
  assert.ok(health.productsIndexed > 8000);
  assert.equal(health.catalogSource, "bundled");
  assert.ok(health.embeddingsCached > 0);
  assert.equal(health.catalogConfigured, false);

  const forbiddenSync = await fetch(`${base}/api/sync`);
  assert.equal(forbiddenSync.status, 401);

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
  assert.deepEqual(chat.usage, {
    inputTokens: 320,
    outputTokens: 42,
    totalTokens: 362,
    embeddingTokens: 7,
  });
  assert.equal(completionCalls, 1);
  assert.ok(embeddingCalls >= 1);

  for (const message of ["Find SKU 10006171", "Y-Type Line Strainer 3/4in"]) {
    const productResponse = await fetch(`${base}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, history: [] }),
    });
    assert.equal(productResponse.status, 200);
    const productChat = await productResponse.json();
    assert.equal(productChat.products[0].sku, "10006171");
    assert.equal(productChat.products[0].route, "https://sandboxshop.sonnysdirect.com/parts/10006171-y-type-line-strainer-34in-fpt-inletoutlet-strainer-screen-40-mesh-dema-56b40");
  }
  const broadResponse = await fetch(`${base}/api/chat`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: "3/4in line strainer part", history: [] }),
  });
  const broadChat = await broadResponse.json();
  assert.equal(broadResponse.status, 200);
  assert.ok(broadChat.products.length >= 5 && broadChat.products.length <= 10);
  assert.ok(broadChat.products.every((product) => /strainer/i.test(product.name) && product.route.startsWith("https://sandboxshop.sonnysdirect.com/parts/")));
  const reversalResponse = await fetch(`${base}/api/chat`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: "Are you looking for the complete grill brush assembly?", history: [] }),
  });
  const reversal = await reversalResponse.json();
  assert.equal(reversalResponse.status, 200);
  assert.doesNotMatch(reversal.reply, /^yes, i'm looking/i);
  assert.deepEqual(reversal.suggestedFollowUps, []);
  const followUpResponse = await fetch(`${base}/api/chat`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: "grill brush assembly", history: [] }),
  });
  const followUp = await followUpResponse.json();
  assert.equal(followUpResponse.status, 200);
  assert.doesNotMatch(followUp.reply, /^yes, i'm looking/i);
  assert.deepEqual(followUp.suggestedFollowUps, ["Show me grill brush assemblies"]);
  const carryoverResponse = await fetch(`${base}/api/chat`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: "Yes, that's the one", history: [
      { role: "assistant", content: "Are you looking for the Cyclonic Central Vacuum System, 3.5HP?" },
    ] }),
  });
  const carryover = await carryoverResponse.json();
  assert.equal(carryoverResponse.status, 200);
  assert.equal(carryover.products[0].name, "Cyclonic Central Vacuum System, 3.5HP");
  assert.equal((await fetch(`${base}/api/skills`)).status, 200);
  assert.equal((await fetch(`${base}/api/missing`)).status, 404);

  // Cart CORS preflight, validation, and 10-guest session isolation test
  const cartPreflight = await fetch(`${base}/api/cart/add`, {
    method: "OPTIONS",
    headers: {
      Origin: "https://sandboxshop.sonnysdirect.com",
      "Access-Control-Request-Method": "POST",
      "Access-Control-Request-Headers": "content-type, x-sf-csrf-token, x-xsrf-token, x-guest-token",
    },
  });
  assert.equal(cartPreflight.status, 204);
  assert.equal((await fetch(`${base}/api/cart/add`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ productId: 10583, quantity: 1 }),
  })).status, 400);
  assert.equal((await fetch(`${base}/api/cart/add`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-SF-CSRF-Token": "tok-invalid-prod" },
    body: JSON.stringify({ productId: 999999999, quantity: 1 }),
  })).status, 404);

  const guestPairs = [
    { token: "sf-csrf-guest-1", sku: "10006949", qty: 1 },
    { token: "sf-csrf-guest-2", sku: "20001756", qty: 2 },
    { token: "sf-csrf-guest-3", sku: "10007658", qty: 3 },
    { token: "sf-csrf-guest-4", sku: "40001455", qty: 4 },
    { token: "sf-csrf-guest-5", sku: "40001097", qty: 5 },
    { token: "sf-csrf-guest-6", sku: "10006171", qty: 6 },
    { token: "sf-csrf-guest-7", sku: "20003200", qty: 7 },
    { token: "sf-csrf-guest-8", sku: "40001242", qty: 8 },
    { token: "sf-csrf-guest-9", sku: "10007930", qty: 9 },
    { token: "sf-csrf-guest-10", sku: "10003363", variantId: 19386, qty: 2 },
  ];
  const addedResponses = await Promise.all(guestPairs.map(async (g) => {
    const r = await fetch(`${base}/api/cart/add`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-SF-CSRF-Token": g.token },
      body: JSON.stringify({ sku: g.sku, variantId: g.variantId ?? null, quantity: g.qty }),
    });
    assert.equal(r.status, 200);
    return r.json();
  }));
  assert.equal(new Set(addedResponses.map((r) => r.cartId)).size, 10);
  await Promise.all(guestPairs.map(async (g, i) => {
    assert.equal(addedResponses[i].totalQuantity, g.qty);
    assert.equal(addedResponses[i].cart.items.length, 1);
    assert.equal(addedResponses[i].cart.items[0].sku, g.sku);
    const getRes = await fetch(`${base}/api/cart`, { headers: { "X-SF-CSRF-Token": g.token } });
    assert.equal(getRes.status, 200);
    const cartState = await getRes.json();
    assert.equal(cartState.totalQuantity, g.qty);
    assert.equal(cartState.items[0].sku, g.sku);
  }));

  assert.ok(fs.existsSync(new URL("../knowledge/data/embeddings_cache.json", import.meta.url)));
  console.log("Standalone backend: script, health, skills, chat, 10-guest isolated cart, cached knowledge, and CORS PASS");
} finally {
  server.close();
  globalThis.fetch = realFetch;
}
