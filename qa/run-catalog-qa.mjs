import fs from "node:fs";
import { CatalogSearch } from "../backend/catalogSearch.js";

const root = new URL("../", import.meta.url);
const read = (name) => fs.readFileSync(new URL(name, root), "utf8");
const products = JSON.parse(read("backend/knowledge/data/catalog_search_index.json"));
const sourceProducts = JSON.parse(read("backend/catalog-data/products.json"));
const search = new CatalogSearch(products);
const sourceById = new Map(sourceProducts.map((product) => [String(product.id), product]));
const rows = read("qa/nozzle-queries.txt").split(/\r?\n/)
  .filter((line) => /^\d+\t/.test(line))
  .map((line) => {
    const [number, question, userExpectation] = line.split("\t");
    const matches = search.search(question);
    return {
      number: Number(number), question, userExpectation,
      count: matches.length,
      top: matches.slice(0, 3).map(({ product }) => product.sku),
      washJetRank: matches.findIndex(({ product }) => product.sku === "Wash_Jet_Nozzles") + 1,
    };
  });

const extra = [
  ["Find me a motor with 75 RPM, a 1-inch shaft, and a 4-bolt mount", "10007991"],
  ["Find SKU 10006171", "10006171"],
  ["Y-Type Line Strainer 3/4in", "10006171"],
  ["SSC High Pressure MEG Nozzle", "SSC_HP_MEG_Nozzle"],
  ["What is the price of SSC High Pressure MEG Nozzle?", "SSC_HP_MEG_Nozzle"],
  ["Dual Vacuum Tool Bracket", "20026933"],
  ["I need brushes for my car wash", null],
  ["vaccum", null],
  ["I need parts for my central vacuum system", null],
  ["unknown extraterrestrial widget", null],
].map(([question, expectedSku]) => {
  const matches = search.search(question);
  const expected = expectedSku ? products.find((product) => product.sku === expectedSku) : null;
  return { question, expectedSku, expectedAnswer: expected
    ? `${expected.name}; price ${expected.priceDisplay}; ${expected.route}`
    : question.includes("unknown") ? "No catalog match; ask for clarification"
      : "Relevant category matches from the catalog",
    count: matches.length, top: matches.slice(0, 3).map(({ product }) => product.sku) };
});

const urlMismatches = products.filter((product) => {
  const source = sourceById.get(product.id);
  return !source || product.route !== new URL(source.custom_url.url, "https://sandboxshop.sonnysdirect.com/").href;
});
const price = {
  exact: products.filter((product) => /^\$\d+(?:\.\d\d)?$/.test(product.priceDisplay)).length,
  ranges: products.filter((product) => /^\$\d+\.\d\d - \$\d+\.\d\d$/.test(product.priceDisplay)).length,
  unavailable: products.filter((product) => product.priceDisplay === "Price unavailable").length,
  zeroOnly: products.filter((product) => product.priceDisplay === "$0.00").length,
  zeroBasedRanges: products.filter((product) => product.priceDisplay.startsWith("$0.00 - ")).length,
};

const escape = (value) => String(value ?? "").replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
const lines = [
  "# Chatbot catalog QA evidence",
  "",
  "Generated from the bundled BigCommerce snapshot and the supplied 50 nozzle questions. These rows test catalog retrieval, before response generation. A match on another product can be valid for a broad question; `Wash Jet rank` checks the supplied example product specifically.",
  "",
  `- Indexed products: ${products.length}`,
  `- Sample questions: ${rows.length}`,
  `- Questions returning no products: ${rows.filter((row) => row.count === 0).length}`,
  `- Questions containing Wash Jet Nozzles in the top 10: ${rows.filter((row) => row.washJetRank).length}`,
  `- Price formats: ${price.exact} exact, ${price.ranges} ranges (${price.zeroBasedRanges} starting at $0), ${price.unavailable} unavailable, ${price.zeroOnly} misleading standalone $0` ,
  `- Indexed product URL mismatches against the synced BigCommerce source: ${urlMismatches.length}`,
  "",
  "## Dataset answer key",
  "",
  "The Wash Jet Nozzles parent has a $11.99 - $13.24 variant price range and a real BigCommerce URL: https://sandboxshop.sonnysdirect.com/parts/washjetnozzles-wash-jet-nozzles. The following variant facts are in its metadata; variant-specific prices are not present in the search index.",
  "",
  "| Variant SKU | Nozzle tip | GPM at 1000 PSI | Spray angle | Manufacturer part |",
  "| --- | --- | ---: | --- | --- |",
  ...products.find((product) => product.sku === "Wash_Jet_Nozzles").variantOptions.map((variant) =>
    `| ${escape(variant.sku)} | ${escape(variant.specs["Nozzle Tip"])} | ${escape(variant.specs["GPM@1000PSI"])} | ${escape(variant.specs["Spray Angle"])} | ${escape(variant.specs["Manufacturer Part #"])} |`),
  "",
  "## Supplied question results",
  "",
  "| # | User question | Supplied expectation | Retrieved products | First three SKUs | Wash Jet rank |",
  "| ---: | --- | --- | ---: | --- | ---: |",
  ...rows.map((row) => `| ${row.number} | ${escape(row.question)} | ${escape(row.userExpectation)} | ${row.count} | ${row.top.join(", ") || "—"} | ${row.washJetRank || "—"} |`),
  "",
  "## Additional catalog-derived question and answer checks",
  "",
  "| Question | Expected answer from the catalog | Retrieved | First three SKUs |",
  "| --- | --- | ---: | --- |",
  ...extra.map((row) => `| ${escape(row.question)} | ${escape(row.expectedAnswer)} | ${row.count} | ${row.top.join(", ") || "—"} |`),
  "",
];
fs.writeFileSync(new URL("qa/catalog-results.md", root), lines.join("\n"));
console.log(JSON.stringify({sampleQuestions: rows.length, noResults: rows.filter((row) => row.count === 0).length,
  washJetInTop10: rows.filter((row) => row.washJetRank).length, price, urlMismatches: urlMismatches.length}, null, 2));
