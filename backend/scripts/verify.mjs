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
    const body = JSON.parse(init.body);
    assert.equal(body.model, "gpt-6-luna");
    assert.equal(body.reasoning_effort, "none");
    assert.equal(body.response_format?.type, "json_object");
    assert.equal("temperature" in body, false);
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
  assert.ok(health.productsIndexed > 0);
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
  assert.deepEqual(chat.usage, {
    inputTokens: 320,
    outputTokens: 42,
    totalTokens: 362,
    embeddingTokens: 7,
  });
  assert.equal(completionCalls, 1);
  assert.ok(embeddingCalls >= 1);
  assert.equal((await fetch(`${base}/api/skills`)).status, 200);
  assert.equal((await fetch(`${base}/api/missing`)).status, 404);
  assert.ok(fs.existsSync(new URL("../knowledge/data/embeddings_cache.json", import.meta.url)));
  console.log("Standalone backend: script, health, skills, chat, cached knowledge, and CORS PASS");
} finally {
  server.close();
  globalThis.fetch = realFetch;
}
