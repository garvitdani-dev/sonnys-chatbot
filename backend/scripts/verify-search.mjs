import assert from "node:assert/strict";
import fs from "node:fs";
import { CatalogSearch, priceDisplay } from "../catalogSearch.js";
import { buildSearchIndex } from "../catalog.js";

const snapshot = JSON.parse(fs.readFileSync(new URL("../knowledge/data/catalog_search_index.json", import.meta.url)));
const search = new CatalogSearch(snapshot);
const results = (query) => search.search(query).map(({ product }) => product);
const matchedVariant = (query) => search.search(query)[0]?.matchedVariant;
assert.equal(snapshot.find((product) => product.sku === "SSC_HP_MEG_Nozzle")?.priceDisplay, "$0.00 - $4.89");

assert.equal(results("Find SKU 10006171")[0].sku, "10006171");
assert.equal(results("Provide me Rotary Disk Valve")[0].sku, "10007658");
assert.equal(results("Recommend a 3/8in port rotary disk valve")[0].sku, "10007658");
assert.equal(results("Find PL37")[0].sku, "10007658");
assert.equal(results("SSC High Pressure MEG Nozzle")[0].priceDisplay, "$0.00 - $4.89");
assert.equal(results("What is the price of SSC High Pressure MEG Nozzle?")[0].sku, "SSC_HP_MEG_Nozzle");
assert.equal(results("Find Cyclonic Central Vacuum System, 3.5HP")[0].name, "Cyclonic Central Vacuum System, 3.5HP");
assert.equal(results("Y-Type Line Strainer 3/4in")[0].sku, "10006171");
assert.equal(results("Find me a motor with 75 RPM, a 1-inch shaft, and a 4-bolt mount")[0].sku, "10007991");
assert.ok(results("Show me hydraulic motors with a 1/2-inch port").every((product) =>
  /hydraulic motor/i.test(product.name) && /^1\/2in/i.test(product.specs["Port Size"])));
assert.equal(results("Find products with a displacement of 17.9")[0].sku, "10007991");
assert.equal(results("Find motors that run at 75 RPM").length, 2);
assert.equal(results("I need brushes for my car wash").length, 10);
assert.ok(results("I need brushes for my car wash").every((p) => /brush/i.test(p.name)));
assert.equal(results("vaccum").length, 10);
assert.ok(results("gril brsh").some((p) => /grill brush/i.test(p.name)));
assert.equal(results("Show me vacuum parts between 1 and 2 inches").length, 10);
assert.equal(results("unknown extraterrestrial widget").length, 0);
assert.equal(results("vacuum cups").length, 0);
assert.equal(priceDisplay("$0.00"), "Price unavailable");
assert.equal(matchedVariant("Find TP0004EG")?.sku, "10003364");
assert.equal(matchedVariant("Find a nozzle with 0.75 GPM at 1000 PSI")?.sku, "10003363");
assert.equal(matchedVariant("Show me a 0-degree nozzle with a flow rate of 4 GPM")?.sku, "10003366");
assert.ok(results("Show me wash jet nozzels").some((product) => product.sku === "Wash_Jet_Nozzles"));
assert.ok(results("I need a presure washing nozle").some((product) => /nozzle/i.test(product.name)));
assert.ok(results("Find a nozzel with 2 GPM").every((product) => /nozzle/i.test(product.name)));
assert.ok(results("Find a nozzle with 2 gallons/minute flow").length > 0);
assert.equal(results("Find me a 2000 mL/min nozzle").length, 0);
assert.equal(results("Show me a plastic wash jet nozzle").length, 0);
assert.equal(results("I need a nozzle with 20 GPM").length, 0);
assert.equal(matchedVariant("I need a 15 GPM nozzle")?.specs["GPM@1000PSI"], "15");
assert.equal(matchedVariant("Find me a 7 GPM nozzle at 1000 PSI")?.specs["GPM@1000PSI"], "7");
assert.equal(results("motor 75 RPM at 6 GPM")[0].sku, "10007991");
assert.equal(results("motor 75 RPM at 3 GPM").length, 0);
assert.ok(search.search("Which nozzle gives me the strongest concentrated spray?")
  .every((match) => !/\b80°/.test(match.matchedVariant?.name || "")));
assert.equal(results("give me Slide Pads")[0].sku, "20001756");
assert.equal(results("i want 2in lenght and width with 1/8in thickness")[0].sku, "20001756");
assert.equal(results("Find CONVSLDPAD")[0].sku, "20001756");
assert.ok(results("do you have wire brushes of brass").some((p) => p.sku === "40001097"));
assert.equal(results("show me foam filling pads").length, 0);
assert.ok(search.searchRelaxed("show me foam filling pads").some((match) => /foam pad/i.test(match.product.name)));
assert.equal(search.searchRelaxed("unknown extraterrestrial widget").length, 0);
assert.equal(search.searchRelaxed("vacuum cups").length, 0);

const makeProduct = (id, extra) => ({ id, sku: `SKU${id}`, name: `Catalog Product ${id}`, is_visible: true,
  custom_url: { url: `/parts/${id}` }, ...extra });
const indexed = buildSearchIndex([
  makeProduct(1, { calculated_price: 0, price: 49.95 }),
  makeProduct(2, { calculated_price: 0, price: 0, variants: [
    { sku: "A", price: 12 }, { sku: "B", price: 15 },
  ] }),
  makeProduct(3, { calculated_price: 0, price: 0 }),
  makeProduct(4, { calculated_price: 99, price: 99, is_price_hidden: true }),
  makeProduct(5, { calculated_price: 0, price: 0, variants: [
    { sku: "FREE", calculated_price: 0, price: 0 }, { sku: "PAID", calculated_price: 4.89, price: 4.89 },
  ] }),
  makeProduct(6, { calculated_price: 0, price: 0, variants: [
    { sku: "UNPRICED", calculated_price: 0, price: 0 },
  ] }),
], "https://sandboxshop.sonnysdirect.com/");
assert.deepEqual(indexed.map((p) => p.priceDisplay), ["$49.95", "$12.00 - $15.00", "Price unavailable", "Price unavailable", "$0.00 - $4.89", "Price unavailable"]);
assert.ok(indexed.every((p) => p.route.startsWith("https://sandboxshop.sonnysdirect.com/parts/")));

process.env.BIGCOMMERCE_STORE_HASH = "";
process.env.BIGCOMMERCE_AUTH_TOKEN = "";
const { SonnysSkillRagEngine } = await import("../ragEngine.js");
const rag = new SonnysSkillRagEngine();
await rag.init();
const history = [
  { role: "user", content: "I need wash jet nozzles." },
  { role: "assistant", content: "Wash Jet Nozzles are available in several flow ratings." },
];
const followed = await rag.chat("Show me the available flow-rate options", history);
assert.equal(followed.products[0]?.sku, "Wash_Jet_Nozzles");
assert.match(followed.reply, /matching products/i);
assert.doesNotMatch(followed.products[0]?.matchNote || "", /\bFALSE\b/i);
const contextual = await rag.chat("Help me choose a nozzle flow rate", [
  history[0], { ...history[1], productIds: [snapshot.find((product) => product.sku === "Wash_Jet_Nozzles").id] },
]);
assert.deepEqual(contextual.products.map((product) => product.sku), ["Wash_Jet_Nozzles"]);
const brushTurn1 = await rag.chat("show me brushes for my car wash");
const refinedBrushTurn2 = await rag.chat("what about 20 inch?", [
  { role: "user", content: "show me brushes for my car wash" },
  { role: "assistant", content: brushTurn1.reply, productIds: brushTurn1.products.map((p) => p.id) },
]);
assert.ok(refinedBrushTurn2.products.length >= 3
  && refinedBrushTurn2.products.slice(0, 4).every((p) => /brush/i.test(p.name) && /20in/i.test(p.name)),
  "expected sequential refinement to stay scoped to 20in brushes");
rag.embeddings = {};
const multiPadBrush = await rag.chat("give me fiber wash pads and brass wire brush");
assert.ok(multiPadBrush.products.some((p) => p.sku === "40001455"), "expected fiber wash pad in multi-product results");
assert.ok(multiPadBrush.products.some((p) => p.sku === "40001097"), "expected brass wire brush in multi-product results");
const multiFoamBrush = await rag.chat("show me foam pads and brushes for my car wash");
assert.ok(multiFoamBrush.products.some((p) => /foam pad/i.test(p.name)), "expected foam pad in multi-product results");
assert.ok(multiFoamBrush.products.some((p) => /brush/i.test(p.name)), "expected brush in multi-product results");
const multiVacPad = await rag.chat("give me central vacuum hose and fiber wash pad");
assert.ok(multiVacPad.products.some((p) => /hose.*central vacuum/i.test(p.name)), "expected central vacuum hose in multi-product results");
assert.ok(multiVacPad.products.some((p) => p.sku === "40001455"), "expected fiber wash pad in multi-product results");
const chatDims = await rag.chat("i want 2in lenght and width with 1/8in thickness");
assert.equal(chatDims.products[0]?.sku, "20001756", "expected exact Slide Pads on dimension typo query via rag.chat");
const relaxedFoam = await rag.chat("show me foam filling pads");
assert.ok(relaxedFoam.products.some((p) => /foam pad/i.test(p.name)), "expected closest foam pads for partial phrase");
const naturalWhitewall = await rag.chat("I am looking for something to clean whitewall tires with brass bristles");
assert.ok(naturalWhitewall.products.some((p) => p.sku === "40001097"), "expected brass wire whitewall brush for natural sentence");

// Verify AI intent extraction + final answer with mocked GPT-6-Luna client
let mockCalls = 0;
rag.client = {
  chat: {
    completions: {
      create: async (payload) => {
        mockCalls += 1;
        assert.equal(payload.model, "gpt-6-luna");
        assert.equal(payload.reasoning_effort, "none");
        assert.equal(payload.response_format?.type, "json_object");
        const isIntentCall = /before catalog search/i.test(payload.messages[0]?.content || "");
        if (isIntentCall) {
          return {
            usage: { prompt_tokens: 150, completion_tokens: 45, total_tokens: 195 },
            choices: [{ message: { content: JSON.stringify({
              isProductQuery: true,
              isNonProductQuery: false,
              correctedMessage: "give me fiber wash pads and brass wire brush",
              intents: [
                { query: "fiber wash pads", fallbackQueries: ["wash pads"] },
                { query: "brass wire brush", fallbackQueries: ["wire brush"] },
              ],
            }) } }],
          };
        }
        const allText = payload.messages.map((m) => m.content || "").join("\n");
        assert.doesNotMatch(allText, /Route:\s*https?:\/\//i, "Do not expose product URLs in LLM prompt context");
        return {
          usage: {
            prompt_tokens: 300,
            completion_tokens: 60,
            total_tokens: 360,
            prompt_tokens_details: { cached_tokens: 128 },
          },
          choices: [{ message: { content: JSON.stringify({
            reply: "Here's a match: **Lorene Synthetic Fibers Wash Mitt or Pad**, $4.20 and brass wire brushes. [View product](https://sandboxshop.sonnysdirect.com/parts/40001455-lorene)",
            suggestedFollowUps: ["Would you like help finding a fiber wash pad by size?", "Show me brass wire brushes"],
          }) } }],
        };
      },
    },
  },
};
const aiMulti = await rag.chat("give me fiber wash pads and brass wire brush");
assert.equal(mockCalls, 2);
assert.ok(aiMulti.products.some((p) => p.sku === "40001455"));
assert.ok(aiMulti.products.some((p) => p.sku === "40001097"));
assert.doesNotMatch(aiMulti.reply, /\*/);
assert.doesNotMatch(aiMulti.reply, /https?:\/\//i);
assert.doesNotMatch(aiMulti.reply, /\[View product\]/i);
assert.match(aiMulti.reply, /Lorene Synthetic Fibers Wash Mitt or Pad/);
assert.deepEqual(aiMulti.suggestedFollowUps, ["Show me brass wire brushes"]);
assert.equal(aiMulti.usage.inputTokens, 450);
assert.equal(aiMulti.usage.cacheTokens, 128);

// Verify sequential turn passes history + [Products shown: ...] before dynamic context
let followUpMessages = null;
const origCreate = rag.client.chat.completions.create;
rag.client.chat.completions.create = async (payload) => {
  if (!/before catalog search/i.test(payload.messages[0]?.content || "")) {
    followUpMessages = payload.messages;
    return {
      usage: { prompt_tokens: 500, completion_tokens: 30, total_tokens: 530, prompt_tokens_details: { cached_tokens: 256 } },
      choices: [{ message: { content: JSON.stringify({ reply: "Those brushes range from $15 to $1,578.99.", suggestedFollowUps: [] }) } }],
    };
  }
  return {
    usage: { prompt_tokens: 200, completion_tokens: 25, total_tokens: 225, prompt_tokens_details: { cached_tokens: 100 } },
    choices: [{ message: { content: JSON.stringify({ isProductQuery: true, isNonProductQuery: false, keepPriorProducts: false, correctedMessage: "20 inch brush", intents: [{ query: "20 inch brush", fallbackQueries: [] }] }) } }],
  };
};
const seqTurn = await rag.chat("which one is cheaper?", [
  { role: "user", content: "give me fiber wash pads and brass wire brush" },
  { role: "assistant", content: aiMulti.reply, productIds: aiMulti.products.map((p) => p.id) },
]);
assert.equal(followUpMessages[1].role, "user");
assert.equal(followUpMessages[2].role, "assistant");
assert.match(followUpMessages[2].content, /\[Products shown:.*40001455/);
assert.equal(seqTurn.usage.cacheTokens, 256);

const refinedSeqTurn = await rag.chat("what about 20 inch?", [
  { role: "user", content: "show me brushes for my car wash" },
  { role: "assistant", content: "Here are some car wash brushes.", productIds: brushTurn1.products.map((p) => p.id) },
]);
assert.equal(refinedSeqTurn.usage.inputTokens, 700);
assert.equal(refinedSeqTurn.usage.cacheTokens, 356);
rag.client.chat.completions.create = origCreate;

rag.client = { chat: { completions: { create: async () => { throw new Error("simulated outage"); } } } };
const unavailable = await rag.chat("unknown extraterrestrial widget");
assert.ok(typeof unavailable.reply === "string" && unavailable.reply.length > 0);
assert.deepEqual(unavailable.products, []);
console.log("Catalog search, typo tolerance, multi-product intent extraction, relaxed fallback, and safe pricing PASS");
