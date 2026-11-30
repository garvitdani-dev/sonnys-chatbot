import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import OpenAI from "openai";
import { catalogConfigured, readJson } from "./catalog.js";
import { CatalogSearch, priceDisplay } from "./catalogSearch.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, "./knowledge/data");
const SKILLS_DIR = path.resolve(__dirname, "./knowledge/skills");
const CATALOG_SNAPSHOT_PATH = process.env.CATALOG_SNAPSHOT_PATH || path.join(DATA_DIR, "catalog_search_index.json");
const CATALOG_SNAPSHOT_MANIFEST_PATH = process.env.CATALOG_SNAPSHOT_MANIFEST_PATH || path.join(DATA_DIR, "catalog_snapshot_manifest.json");
const CACHE_PATH = path.join(DATA_DIR, "embeddings_cache.json");
const RUNTIME_CACHE_PATH = process.env.VERCEL
  ? path.join("/tmp", "sonnys-embeddings-cache.json")
  : CACHE_PATH;

function md5(str) {
  return crypto.createHash("md5").update(str).digest("hex");
}

function parseFrontmatterAndBody(raw) {
  const match = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) {
    return { meta: {}, body: raw.trim() };
  }
  const meta = {};
  for (const line of match[1].split("\n")) {
    const idx = line.indexOf(":");
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    let val = line.slice(idx + 1).trim();
    if (val === "true") val = true;
    else if (val === "false") val = false;
    meta[key] = val;
  }
  return { meta, body: match[2].trim() };
}

function chunkSkillMarkdown(skill, body) {
  const sections = body.split(/\n(?=##\s+)/);
  return sections
    .map((sec, idx) => {
      const cleaned = sec.trim();
      if (!cleaned) return null;
      const heading = cleaned.split("\n")[0].replace(/^#+\s*/, "").trim();
      return {
        id: `chunk:${skill.skillId}:${idx}`,
        skillId: skill.skillId,
        skillTitle: skill.title,
        sectionTitle: heading || skill.title,
        text: cleaned,
      };
    })
    .filter(Boolean);
}

function dot(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
}

function norm(a) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * a[i];
  return Math.sqrt(sum) || 1;
}

function cosineSimilarity(a, b) {
  if (!a || !b || a.length !== b.length) return 0;
  return dot(a, b) / (norm(a) * norm(b));
}

function parseQueryAttributes(query) {
  const q = query.toLowerCase();
  const numUnits = [
    ...q.matchAll(
      /\b(\d+(?:-\d+\/\d+|\/\d+|\.\d+)?)\s*(ft|feet|foot|in|inch|inches|hp|psi|rpm|v|vac|cfm)?\b/gi
    ),
  ].map((m) => ({
    num: m[1],
    unit: (m[2] || "")
      .replace(/^feet$|^foot$/i, "ft")
      .replace(/^inch(?:es)?$/i, "in")
      .toLowerCase(),
  }));

  const colorList = [
    "black",
    "blue",
    "red",
    "yellow",
    "orange",
    "green",
    "gray",
    "grey",
    "white",
    "stainless",
    "brass",
    "aluminum",
  ];
  const colors = colorList.filter((c) => new RegExp(`\\b${c}\\b`, "i").test(q));
  const stop = new Set([
    "the",
    "and",
    "for",
    "with",
    "want",
    "need",
    "find",
    "show",
    "about",
    "what",
    "does",
    "have",
    "any",
    "are",
    "you",
    "your",
    "from",
    "can",
    "please",
    "feet",
    "foot",
    "size",
    "color",
    "tell",
    "how",
  ]);
  const words = q
    .replace(/[^a-z0-9/-\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !stop.has(w));

  return { raw: q, numUnits, colors, words };
}

function scoreSkillTriggers(skill, attrs, historyText) {
  let score = 0;
  const qLower = attrs.raw;

  for (const trig of skill.triggers) {
    if (trig.length >= 2 && qLower.includes(trig)) {
      score += trig.includes(" ") ? 0.55 : 0.32;
    }
  }

  // Boost product-catalog if query has SKU, color, dimension+unit, or product intent
  if (skill.usesProductIndex && skill.skillId === "product-catalog") {
    if (attrs.colors.length > 0 || attrs.numUnits.some((u) => Boolean(u.unit))) {
      score += 0.65;
    }
  }

  // Subtle conversational carry-over for short follow-ups (e.g. "what about 50 ft?")
  if (attrs.words.length <= 4 && historyText) {
    const hLower = historyText.toLowerCase();
    for (const trig of skill.triggers) {
      if (trig.length >= 4 && hLower.includes(trig)) {
        score += 0.08;
      }
    }
  }

  return Math.min(score, 1.8);
}

function relevantVariantText(product, attrs, matchedVariant = null) {
  if (!product.variantOptions?.length) return "";
  const ranked = product.variantOptions.map((variant) => {
    const text = `${variant.sku} ${variant.name} ${Object.values(variant.specs).join(" ")}`.toLowerCase();
    let score = attrs.raw.includes(variant.sku.toLowerCase()) ? 10 : 0;
    for (const word of attrs.words) if (text.includes(word)) score += 1;
    for (const color of attrs.colors) if (text.includes(color)) score += 2;
    for (const size of attrs.numUnits) {
      if (size.unit && text.includes(`${size.num}${size.unit}`)) score += 3;
    }
    if (matchedVariant?.sku === variant.sku) score += 100;
    return { variant, score };
  }).sort((a, b) => b.score - a.score).slice(0, 12);
  return `Variant options: ${ranked.map(({ variant }) => `${variant.sku} ${variant.name} ${Object.entries(variant.specs)
    .filter(([key]) => /gpm|psi|rpm|spray|angle|tip|material|manufacturer|length|color|size|diameter|horsepower/i.test(key))
    .map(([key, value]) => `${key}: ${value}`).join(", ")}`).join("; ")}`;
}

const NON_PRODUCT_HINT = /\b(?:warranty|returns?|rma|refund|exchange|training|carwash\s+college|onewash|history|founded|headquarters|hours|location|careers?|jobs?|contact(?:\s+us)?|phone\s+number|email\s+address)\b/i;
const EXPLICIT_MEASUREMENT = /\b\d+(?:\.\d+|\/\d+)?\s*(?:ml\/min|gpm|psi|rpm|hp|cfm|in|inch|inches|ft|feet|foot|degree|°|bolt|vac|v|volt)\b/i;
const ASSISTANT_QUESTION_RE = /^(?:are you|would you like|would you prefer|do you need|do you want|did you want|can i help|could you|what (?:size|type|color|model|specification)|which (?:size|one|type)|let me know|share your)/i;

function cleanPlainTextReply(text) {
  return String(text || "")
    .replace(/\[\s*(?:view\s+(?:product|part|item|details?)|product\s*(?:page|link)|click\s+here|here|link)\s*\]\s*\(\s*https?:\/\/[^)\s]+\s*\)/gi, "")
    .replace(/\[([^\]]+)\]\(\s*https?:\/\/[^)\s]+\s*\)/gi, "$1")
    .replace(/(?:\s*(?:view|see|open|visit|link|url|at)\s*[:\-]?\s*)?https?:\/\/\S+/gi, "")
    .replace(/^\s*\*\s+/gm, "- ")
    .replace(/\*/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\s+([.,!?;:])/g, "$1")
    .replace(/\.\s*\./g, ".")
    .trim();
}

function splitCompoundProductQuery(message) {
  const trimmed = String(message || "").trim();
  if (!trimmed) return [];
  if (NON_PRODUCT_HINT.test(trimmed) && !/\b(?:and|plus)\s+(?:also\s+)?(?:show|give|find|do you)\b/i.test(trimmed)) return [];
  // Mask measurement ranges, paired dimension labels, and "for X or Y" attribute clauses.
  const masked = trimmed
    .replace(/\b(?:between|from)\s+\d+(?:[./-]\d+)?\s+(?:and|to)\s+\d+(?:[./-]\d+)?/gi, " ")
    .replace(/\d+(?:[./-]\d+)?\s*(?:in|inch|inches|ft|feet|gpm|psi|rpm|hp)?\s+or\s+\d+(?:[./-]\d+)?/gi, " ")
    .replace(/\b(?:length|lenght|width|widht|height|hieght|depth|thickness|thick|inlet|outlet|whitewall|sidewall)\s+(?:and|or|&)\s+(?:length|lenght|width|widht|height|hieght|depth|thickness|thick|inlet|outlet|whitewall|sidewall)\b/gi, " ")
    .replace(/\b(?:for|on|with)\s+[a-z]+\s+or\s+[a-z]+\b/gi, " ")
    .replace(/,\s*(?=\d)/g, " ");
  if (!/(?:\s+(?:and|or|plus|&|as\s+well\s+as|along\s+with)\s+|[,;+])/i.test(masked)) return [];
  const clean = masked
    .replace(/^(?:hi|hello|hey)[,!.\s]+/i, "")
    .replace(/^(?:please|can you|could you|would you|do you(?:\s+have|\s+carry|\s+sell)?|i(?:'d| would)? like(?:\s+to)?|i need|i want|show me|give me|provide me|find me|find|get me|tell me(?:\s+about)?)\s+/gi, "")
    .replace(/\b(?:for (?:my|our|a) car\s*wash|for car\s*wash|please|in stock|available)\b\s*$/gi, "")
    .trim();
  const parts = clean
    .split(/\s*(?:,|;|\+|&|\band\b|\bor\b|\bplus\b|\balso\b|\bas\s+well\s+as\b|\balong\s+with\b)\s*/i)
    .map((part) => part.replace(/^(?:also|some|any|a|an|the|find|show me|give me|provide me|get me)\s+/i, "").trim())
    .filter((part) => part.length >= 3 && /[a-z]{3}/i.test(part));
  if (parts.length < 2) return [];
  const specOnly = /^(?:(?:a\s+|an\s+|with\s+)?\d+(?:[./-]\d+)?\s*(?:in|inch|inches|ft|feet|rpm|gpm|psi|hp|cfm|bolt|volt|vac)?[\s-]*|(?:width|widht|length|lenght|height|hieght|thickness|thick|depth|diameter)\s+with\s+.*)?(?:shaft|mount|port|length|lenght|width|widht|thickness|thick|height|hieght|depth|diameter|flow|flowrate|spray|angle)?$/i;
  if (parts.some((part) => specOnly.test(part))) return [];
  return parts;
}

function mergeIntentSearchResults(groups, totalLimit = 10) {
  const merged = [];
  const seen = new Set();
  let index = 0;
  while (merged.length < totalLimit) {
    let added = false;
    for (const group of groups) {
      const hit = group.hits[index];
      if (!hit) continue;
      added = true;
      const id = String(hit.product.id);
      if (seen.has(id)) continue;
      seen.add(id);
      merged.push({
        ...hit,
        matchedIntent: group.intentQuery,
        isRelaxed: Boolean(group.isRelaxed),
        relaxedLabel: group.relaxedLabel || "",
      });
      if (merged.length >= totalLimit) break;
    }
    if (!added) break;
    index += 1;
  }
  return merged;
}

function fallbackDropUnitCheck(intentQuery, fallbackQuery) {
  const required = [...String(intentQuery || "").matchAll(EXPLICIT_MEASUREMENT)].map((m) => m[0].toLowerCase().replace(/\s+/g, ""));
  if (!required.length) return true;
  const normalizedFallback = String(fallbackQuery || "").toLowerCase().replace(/\s+/g, "");
  return required.every((unit) => normalizedFallback.includes(unit));
}

export class SonnysSkillRagEngine {
  constructor(apiKey) {
    this.client = apiKey ? new OpenAI({ apiKey }) : null;
    this.skills = [];
    this.skillChunks = [];
    this.products = [];
    this.productsById = new Map();
    this.productsBySku = new Map();
    this.catalogSearch = new CatalogSearch();
    this.embeddings = {};
    this.ready = false;
    this.catalogEnabled = catalogConfigured();
    this.catalogUpdatedAt = null;
    this.catalogCounts = null;
    this.catalogSource = "none";
    this.nextCatalogCheck = 0;
  }

  setCatalogProducts(products) {
    this.products = products;
    this.productsById = new Map(products.map((p) => [String(p.id), p]));
    this.productsBySku = new Map();
    for (const p of products) {
      if (p.sku) this.productsBySku.set(String(p.sku).toLowerCase(), p);
      for (const variantSku of p.variantSkus || []) {
        if (variantSku) this.productsBySku.set(String(variantSku).toLowerCase(), p);
      }
    }
    this.catalogSearch.setProducts(products);
  }

  findProduct(productId, sku = "") {
    if (productId != null && String(productId).trim()) {
      const byId = this.productsById.get(String(productId).trim());
      if (byId) return byId;
    }
    if (sku && String(sku).trim()) {
      return this.productsBySku.get(String(sku).trim().toLowerCase()) || null;
    }
    return null;
  }

  async init() {
    if (fs.existsSync(CATALOG_SNAPSHOT_PATH)) {
      this.setCatalogProducts(JSON.parse(fs.readFileSync(CATALOG_SNAPSHOT_PATH, "utf8")).filter(Boolean));
      if (fs.existsSync(CATALOG_SNAPSHOT_MANIFEST_PATH)) {
        this.catalogCounts = JSON.parse(fs.readFileSync(CATALOG_SNAPSHOT_MANIFEST_PATH, "utf8"));
        this.catalogUpdatedAt = this.catalogCounts.updatedAt;
      }
      this.catalogSource = "bundled";
    }
    // Sync runs locally only; Vercel deployments always read the bundled snapshot.
    if (!process.env.VERCEL && this.catalogEnabled) await this.refreshCatalog(true);

    this.skills = [];
    this.skillChunks = [];

    if (fs.existsSync(SKILLS_DIR)) {
      const files = fs.readdirSync(SKILLS_DIR).filter((f) => f.endsWith(".md")).sort();
      for (const filename of files) {
        const raw = fs.readFileSync(path.join(SKILLS_DIR, filename), "utf8");
        const { meta, body } = parseFrontmatterAndBody(raw);
        const skillId = meta.skill_id || filename.replace(/\.skill\.md$|\.md$/i, "");
        const triggers = String(meta.triggers || "")
          .split(",")
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean);

        const skillObj = {
          skillId,
          filename,
          title: meta.title || skillId,
          description: meta.description || "",
          triggers,
          usesProductIndex: Boolean(meta.uses_product_index),
          md5: md5(raw),
          routerText: `${meta.title || skillId}. ${meta.description || ""} Keywords: ${triggers.join(", ")}`,
        };

        this.skills.push(skillObj);
        this.skillChunks.push(...chunkSkillMarkdown(skillObj, body));
      }
    }

    // Incremental per-item MD5 cache for Skill descriptors and chunks.
    const allDocs = [
      ...this.skills.map((s) => ({
        id: `skill:${s.skillId}`,
        text: s.routerText,
        hash: md5(s.routerText),
      })),
      ...this.skillChunks.map((c) => ({
        id: c.id,
        text: c.text,
        hash: md5(c.text),
      })),
    ];

    let existingCache = { hashes: {}, vectors: {} };
    const readableCachePath = fs.existsSync(RUNTIME_CACHE_PATH) ? RUNTIME_CACHE_PATH : CACHE_PATH;
    if (fs.existsSync(readableCachePath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(readableCachePath, "utf8"));
        if (parsed && parsed.vectors && parsed.hashes) {
          existingCache = parsed;
        }
      } catch {
        existingCache = { hashes: {}, vectors: {} };
      }
    }

    const nextHashes = {};
    const nextVectors = {};
    const toEmbed = [];

    for (const doc of allDocs) {
      if (existingCache.hashes[doc.id] === doc.hash && existingCache.vectors[doc.id]) {
        nextHashes[doc.id] = doc.hash;
        nextVectors[doc.id] = existingCache.vectors[doc.id];
      } else {
        toEmbed.push(doc);
      }
    }

    if (toEmbed.length > 0 && this.client) {
      console.log(`[Skill-RAG] Embedding ${toEmbed.length} new/changed skill docs (${Object.keys(nextVectors).length} cached)...`);
      const BATCH = 70;
      for (let i = 0; i < toEmbed.length; i += BATCH) {
        const slice = toEmbed.slice(i, i + BATCH);
        const resp = await this.client.embeddings.create({
          model: "text-embedding-3-small",
          input: slice.map((s) => s.text.slice(0, 4000)),
        });
        resp.data.forEach((item, j) => {
          nextHashes[slice[j].id] = slice[j].hash;
          nextVectors[slice[j].id] = item.embedding;
        });
      }

      fs.writeFileSync(
        RUNTIME_CACHE_PATH,
        JSON.stringify({
          model: "text-embedding-3-small",
          updatedAt: new Date().toISOString(),
          hashes: nextHashes,
          vectors: nextVectors,
        }),
        "utf8"
      );
    } else {
      console.log(`[Skill-RAG] Loaded ${Object.keys(nextVectors).length} skill vectors cleanly via MD5 digest check.`);
    }

    this.embeddings = nextVectors;
    this.ready = true;
  }

  async refreshCatalog(force = false) {
    if (!this.catalogEnabled || (!force && Date.now() < this.nextCatalogCheck)) return;
    this.nextCatalogCheck = Date.now() + 60_000;
    try {
      const manifest = await readJson("manifest");
      if (!manifest || (this.catalogUpdatedAt && Date.parse(manifest.updatedAt) <= Date.parse(this.catalogUpdatedAt))) return;
      const products = await readJson("index");
      if (!Array.isArray(products)) throw new Error("Search index missing");
      this.setCatalogProducts(products);
      this.catalogUpdatedAt = manifest.updatedAt;
      this.catalogCounts = manifest;
      this.catalogSource = "live";
    } catch (error) {
      console.error("[Catalog] Could not load synced products:", error);
    }
  }

  /**
   * Stage 1: Identify which Skill(s) are needed for the user's question.
   */
  routeSkills(query, queryVec, history = []) {
    const attrs = parseQueryAttributes(query);
    const historyText = history
      .slice(-2)
      .map((m) => m.content || "")
      .join(" ");

    const rankedSkills = this.skills
      .map((skill) => {
        const vecScore = queryVec
          ? cosineSimilarity(queryVec, this.embeddings[`skill:${skill.skillId}`])
          : 0;
        const trigScore = scoreSkillTriggers(skill, attrs, historyText);
        // Check direct SKU match for product-catalog
        const skuHit =
          skill.skillId === "product-catalog" &&
          this.products.some((p) => p.variantSkus?.some((s) => attrs.raw.includes(s.toLowerCase())))
            ? 1.2
            : 0;

        const total = Number((vecScore * 0.95 + trigScore + skuHit).toFixed(4));
        return { skill, score: total, vecScore, trigScore };
      })
      .sort((a, b) => b.score - a.score);

    const top = rankedSkills[0];
    const selected = [];
    if (top) selected.push(top);

    // Include secondary skill only if it adds high complementary intent (within 0.28 of top & >= 0.42)
    for (const candidate of rankedSkills.slice(1, 3)) {
      if (candidate.score >= 0.42 && top.score - candidate.score <= 0.28) {
        selected.push(candidate);
      }
    }

    return { selected, attrs, allRanked: rankedSkills };
  }

  /**
   * Stage 2: Retrieve only chunks belonging to the active selected Skill(s).
   */
  retrieveForSkills(selectedSkills, queryVec, attrs) {
    const activeIds = new Set(selectedSkills.map((s) => s.skill.skillId));
    const useProducts = selectedSkills.some((s) => s.skill.usesProductIndex);

    // Scoped skill chunk retrieval (never scans unselected skill files)
    const scopedChunks = this.skillChunks
      .filter((c) => activeIds.has(c.skillId))
      .map((c) => {
        const vecScore = queryVec ? cosineSimilarity(queryVec, this.embeddings[c.id]) : 0;
        const lower = c.text.toLowerCase();
        let lex = 0;
        for (const w of attrs.words) {
          if (lower.includes(w)) lex += 0.14;
        }
        return { ...c, score: vecScore + Math.min(lex, 1.0) };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 6);

    return { scopedChunks, scopedProducts: [], useProducts };
  }

  /**
   * Pre-search AI query understanding: splits multi-product requests, fixes
   * conversational phrasing and spelling mistakes, and detects pure policy queries.
   */
  async extractSearchIntents(message, recentHistory = []) {
    if (!this.client) return null;
    const intentPrompt = `You analyze customer queries for SONNY'S The CarWash Factory (sonnysdirect.com) before catalog search.
Return STRICT valid JSON:
{
  "isProductQuery": true,
  "isNonProductQuery": false,
  "keepPriorProducts": false,
  "correctedMessage": "user message resolved clearly (including any prior topic if refining)",
  "intents": [
    {
      "query": "standalone catalog search phrase (preserve exact SKUs, numbers, units, materials, colors)",
      "fallbackQueries": ["1-2 broader phrases if exact phrase may miss catalog wording"]
    }
  ]
}
Rules:
1. Check recent conversation history! If the user refines a prior search (e.g., Turn 1 "brushes" -> Turn 2 "what about 20 inch?" or "any brass ones?"), merge the prior product topic into "intents[0].query" ("20 inch brush", "brass brush") so it stays scoped to the ongoing topic.
2. If the user asks a follow-up/comparison question specifically about the already-shown products (e.g., "which one is cheaper?", "is the first one in stock?", "does it come with hardware?", "tell me more about #2"), set "keepPriorProducts": true and "intents": [].
3. If the user asks for a brand-new product (e.g., "actually show me wash jet nozzles"), set "keepPriorProducts": false and search ONLY the new product(s).
4. If the user asks for 2 or more distinct products (e.g. "foam pads and brushes", "fiber wash pads and brass wire brush"), return one intent per product (max 4).
5. Fix spelling mistakes in "query" and "correctedMessage" (e.g. "vaccum" -> "vacuum", "nozzel" -> "nozzle", "lenght" -> "length", "foam filling pads" -> "foam finishing pads" with fallbackQueries: ["foam pads"]).
6. NEVER drop explicit numeric specifications or units (GPM, PSI, RPM, HP, CFM, inches, ft, volt, degrees, bolt count, mL/min) from "query" or "fallbackQueries".
7. Only set isNonProductQuery=true and intents=[] for pure company/policy/warranty/RMA/training/OneWash/support queries or greetings with NO product request.`;
    try {
      const completion = await this.client.chat.completions.create({
        model: "gpt-6-luna",
        reasoning_effort: "none",
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: intentPrompt },
          ...recentHistory.slice(-6),
          { role: "user", content: message.slice(0, 800) },
        ],
      });
      const parsed = JSON.parse(completion.choices[0]?.message?.content || "{}");
      if (!Array.isArray(parsed.intents)) return null;
      const intents = parsed.intents
        .map((item) => ({
          query: typeof item?.query === "string" ? item.query.trim() : "",
          fallbackQueries: Array.isArray(item?.fallbackQueries)
            ? item.fallbackQueries.filter((fb) => typeof fb === "string" && fb.trim()).map((fb) => fb.trim()).slice(0, 2)
            : [],
        }))
        .filter((item) => item.query.length >= 2)
        .slice(0, 4);
      const cachedTokens = completion.usage?.prompt_tokens_details?.cached_tokens ?? null;
      return {
        isProductQuery: Boolean(parsed.isProductQuery || parsed.keepPriorProducts || intents.length),
        isNonProductQuery: Boolean(parsed.isNonProductQuery && !parsed.keepPriorProducts && !intents.length),
        keepPriorProducts: Boolean(parsed.keepPriorProducts),
        correctedMessage: typeof parsed.correctedMessage === "string" && parsed.correctedMessage.trim()
          ? parsed.correctedMessage.trim()
          : message,
        intents,
        usage: {
          inputTokens: completion.usage?.prompt_tokens ?? 0,
          outputTokens: completion.usage?.completion_tokens ?? 0,
          totalTokens: completion.usage?.total_tokens ?? 0,
          cachedTokens,
        },
      };
    } catch (error) {
      console.warn("[Catalog] Intent extraction skipped:", error.message);
      return null;
    }
  }

  /**
   * Executes strict, fallback, and relaxed searches per extracted product intent,
   * then interleaves hits round-robin so every requested item is represented.
   */
  executeSearchPlan(intents, backupDirectMatches = [], totalLimit = 10, allowRelax = true) {
    const perLimit = intents.length > 1 ? Math.max(4, Math.ceil(totalLimit / intents.length) + 1) : totalLimit;
    const groups = [];
    const missingIntents = [];
    const relaxedIntents = [];

    for (const intent of intents) {
      let hits = this.catalogSearch.search(intent.query, perLimit);
      let isRelaxed = false;
      let relaxedLabel = "";

      if (allowRelax && !hits.length && intent.fallbackQueries?.length) {
        for (const fallbackQuery of intent.fallbackQueries) {
          if (!fallbackDropUnitCheck(intent.query, fallbackQuery)) continue;
          const fbHits = this.catalogSearch.search(fallbackQuery, perLimit);
          if (fbHits.length) {
            hits = fbHits;
            isRelaxed = true;
            relaxedLabel = `Closest match (${fallbackQuery})`;
            break;
          }
        }
      }

      if (allowRelax && !hits.length && !EXPLICIT_MEASUREMENT.test(intent.query)) {
        const relaxedHits = this.catalogSearch.searchRelaxed(intent.query, Math.min(perLimit, 6));
        if (relaxedHits.length) {
          hits = relaxedHits;
          isRelaxed = true;
          relaxedLabel = "Related catalog option";
        }
      }

      if (hits.length) {
        if (isRelaxed) relaxedIntents.push(intent.query);
        groups.push({ intentQuery: intent.query, hits, isRelaxed, relaxedLabel });
      } else {
        missingIntents.push(intent.query);
      }
    }

    let merged = mergeIntentSearchResults(groups, totalLimit);
    if (!merged.length && intents.length === 1 && backupDirectMatches.length) {
      merged = backupDirectMatches.map((hit) => ({
        ...hit,
        matchedIntent: intents[0].query,
        isRelaxed: false,
        relaxedLabel: "",
      }));
      missingIntents.length = 0;
    }
    return {
      matches: merged,
      matchedIntents: groups.map((group) => group.intentQuery),
      relaxedIntents,
      missingIntents,
    };
  }

  async chat(message, history = []) {
    if (!process.env.VERCEL) await this.refreshCatalog();
    const cleanHistory = (Array.isArray(history) ? history : [])
      .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string");
    const recentHistory = cleanHistory
      .slice(-8)
      .map((m) => {
        let content = m.content.slice(0, 1200);
        if (m.role === "assistant" && Array.isArray(m.productIds) && m.productIds.length) {
          const shown = m.productIds
            .slice(0, 6)
            .map((id) => this.productsById.get(String(id)))
            .filter(Boolean)
            .map((p) => `${p.sku} ${p.name} (${priceDisplay(p.priceDisplay)})`);
          if (shown.length) content += `\n[Products shown: ${shown.join("; ")}]`;
        }
        return { role: m.role, content };
      });
    const hasConversationHistory = cleanHistory.length > 0;

    const lastAssistantMessage = cleanHistory
      .filter((entry) => entry.role === "assistant" && entry.content.includes("?"))
      .at(-1)?.content;
    const lastAssistantQuestion = lastAssistantMessage?.slice(0, lastAssistantMessage.lastIndexOf("?"))
      .split(/[!?]/).at(-1)?.slice(-160).trim();
    const refersBack = /^(?:yes|yeah|yep|sure|correct|that one|i(?:'m| am) looking for that)\b/i.test(message)
      && /\b(?:that|it|one)\b/i.test(message);
    const searchMessage = refersBack && lastAssistantQuestion ? `${lastAssistantQuestion} ${message}` : message;

    const directMatches = this.catalogSearch.search(searchMessage, 10);
    const deterministicSplits = splitCompoundProductQuery(searchMessage);

    const previousUser = cleanHistory.filter((entry) => entry.role === "user").at(-1)?.content;
    const previousAssistant = cleanHistory.filter((entry) => entry.role === "assistant").at(-1);
    const priorCards = Array.isArray(previousAssistant?.productIds)
      ? previousAssistant.productIds.slice(0, 6).map((id) => this.productsById.get(String(id))).filter(Boolean)
        .map((product) => ({ product, score: 20, reasons: ["Conversation context"] })) : [];
    const priorMatches = priorCards.length ? priorCards
      : previousUser && previousUser !== message ? this.catalogSearch.search(previousUser, 5) : [];

    let usedCarryover = false;
    let carryoverMatches = [];
    if (priorMatches.length) {
      const followsTopic = /^(?:help me choose|show me (?:the|available|more)|compare (?:the|available|them|these|those)|what (?:are|about) (?:the|available)|which one|tell me more|details?\b|is (?:it|that|this) in stock|what(?:'s| is) the price)/i.test(message);
      const newSpecification = /\b\d+(?:\.\d+|\/\d+)?\s*(?:gpm|psi|rpm|in|inch|degree|°|hp)\b/i.test(message);
      if (!newSpecification && !deterministicSplits.length && (followsTopic || (!directMatches.length && message.split(/\s+/).length <= 6 && !/\b(?:do you|give me|show me|find|need|want|have)\b/i.test(message)))
        && (directMatches.length === 0 || followsTopic)) {
        usedCarryover = true;
        carryoverMatches = priorMatches;
      }
    }

    const isExactIdentifier = directMatches[0]?.reasons?.includes("Identifier match") && !deterministicSplits.length;
    const isLikelyPolicyOnly = NON_PRODUCT_HINT.test(searchMessage) && !deterministicSplits.length && !directMatches.length;
    const isRefinementTurn = hasConversationHistory && !usedCarryover && !refersBack
      && !(isLikelyPolicyOnly && !priorMatches.length);
    const shouldExtractIntents = Boolean(this.client) && !usedCarryover && !isExactIdentifier
      && (!isLikelyPolicyOnly || (hasConversationHistory && priorMatches.length > 0))
      && (deterministicSplits.length >= 2 || directMatches.length === 0 || isRefinementTurn);

    let intentAnalysis = null;
    if (shouldExtractIntents) {
      intentAnalysis = await this.extractSearchIntents(searchMessage, recentHistory);
    }

    let searchSummary = {
      matches: carryoverMatches,
      matchedIntents: [],
      relaxedIntents: [],
      missingIntents: [],
    };
    if (!usedCarryover) {
      if (intentAnalysis?.keepPriorProducts && priorMatches.length) {
        searchSummary = { matches: priorMatches, matchedIntents: [], relaxedIntents: [], missingIntents: [] };
      } else if (intentAnalysis?.isNonProductQuery && !directMatches.length) {
        searchSummary = { matches: [], matchedIntents: [], relaxedIntents: [], missingIntents: [] };
      } else if (intentAnalysis?.intents?.length) {
        searchSummary = this.executeSearchPlan(intentAnalysis.intents, directMatches, 10, !ASSISTANT_QUESTION_RE.test(searchMessage));
      } else if (deterministicSplits.length >= 2) {
        searchSummary = this.executeSearchPlan(
          deterministicSplits.map((split) => ({ query: split, fallbackQueries: [] })),
          directMatches, 10, !ASSISTANT_QUESTION_RE.test(searchMessage)
        );
      } else {
        // Offline/fallback sequential refinement: combine prior user topic when user refines with a modifier/spec (e.g. "what about 20 inch?").
        let queryToRun = searchMessage;
        let backup = directMatches;
        if (hasConversationHistory && previousUser && !refersBack && /\b(?:what about|how about|any in|only|smaller|larger|bigger|cheaper)\b/i.test(searchMessage)) {
          const combinedRefinement = `${previousUser} ${searchMessage}`;
          const refinedHits = this.catalogSearch.search(combinedRefinement, 10);
          if (refinedHits.length) {
            queryToRun = combinedRefinement;
            backup = refinedHits;
          }
        }
        searchSummary = this.executeSearchPlan([{ query: queryToRun, fallbackQueries: [] }], backup, 10, !ASSISTANT_QUESTION_RE.test(searchMessage));
      }
    }

    const catalogMatches = searchSummary.matches;
    const routingQuery = intentAnalysis?.correctedMessage || message;

    let queryVec = null;
    let embeddingTokens = 0;
    if (this.client && Object.keys(this.embeddings).length > 0) {
      try {
        const emb = await this.client.embeddings.create({
          model: "text-embedding-3-small",
          input: routingQuery.slice(0, 1500),
        });
        queryVec = emb.data[0]?.embedding || null;
        embeddingTokens = emb.usage?.total_tokens || 0;
      } catch (err) {
        console.warn("[Skill-RAG] Query embedding failed, using trigger/lexical routing:", err.message);
      }
    }

    // Stage 1: Skill Selection
    const { selected, attrs } = this.routeSkills(routingQuery, queryVec, history);
    if ((catalogMatches.length || intentAnalysis?.isProductQuery) && !selected.some((entry) => entry.skill.usesProductIndex)) {
      const productSkill = this.skills.find((skill) => skill.usesProductIndex);
      if (productSkill) selected.unshift({ skill: productSkill, score: 1 });
    }
    // Stage 2: Scoped Chunk + Product Retrieval
    const { scopedChunks } = this.retrieveForSkills(
      selected,
      queryVec,
      attrs
    );
    const useProducts = selected.some((entry) => entry.skill.usesProductIndex);
    const scopedProducts = useProducts ? catalogMatches : [];

    const activeSkillsSummary = selected.map((s) => ({
      id: s.skill.skillId,
      title: s.skill.title,
      filename: s.skill.filename,
      md5: s.skill.md5,
      score: s.score,
    }));

    const skillContext = scopedChunks
      .map((c) => `[${c.sectionTitle}]\n${c.text}`)
      .join("\n\n");

    const searchNotes = [];
    if (searchSummary.matchedIntents.length > 1) {
      searchNotes.push(`Requested items resolved across sub-searches: ${searchSummary.matchedIntents.join(" | ")}`);
    }
    if (searchSummary.relaxedIntents.length) {
      searchNotes.push(`Closest alternatives only (no exact title/phrase match) for: ${searchSummary.relaxedIntents.join(" | ")}`);
    }
    if (searchSummary.missingIntents.length) {
      searchNotes.push(`No catalog match found for: ${searchSummary.missingIntents.join(" | ")}`);
    }

    const catalogContext = useProducts
      ? [
          searchNotes.length ? `SEARCH NOTES: ${searchNotes.join(" ; ")}` : "",
          scopedProducts.length
            ? scopedProducts
                .map(({ product: p, matchedVariant, matchedIntent, isRelaxed }) =>
                  [
                    matchedIntent ? `Matched Intent: ${matchedIntent}${isRelaxed ? " (closest alternative)" : ""}` : "",
                    `ID: ${p.id}`,
                    `SKU: ${p.sku}`,
                    `Name: ${p.name}`,
                    `Brand: ${p.brand}`,
                    `Category: ${p.category} > ${p.subcategory}`,
                    `Price: ${priceDisplay(p.priceDisplay)}`,
                    `Stock: ${p.stockBadge}`,
                    p.sizes.length ? `Sizes/Ratings: ${p.sizes.join(", ")}` : "",
                    p.colors.length ? `Colors: ${p.colors.join(", ")}` : "",
                    `Summary: ${p.shortDescription}`,
                    matchedVariant ? `Exact matching variant: ${matchedVariant.sku} ${matchedVariant.name} ${Object.entries(matchedVariant.specs || {}).map(([key, value]) => `${key}: ${value}`).join(", ")}` : "",
                    relevantVariantText(p, attrs, matchedVariant),
                  ]
                    .filter(Boolean)
                    .join(" | ")
                )
                .join("\n")
            : "No exact catalog items matched this query.",
        ]
          .filter(Boolean)
          .join("\n")
      : "No product catalog lookup needed for this question.";

    const intentInputTokens = intentAnalysis?.usage?.inputTokens || 0;
    const intentOutputTokens = intentAnalysis?.usage?.outputTokens || 0;

    if (!this.client) {
      return {
        reply: scopedProducts.length
          ? `Here are ${scopedProducts.length} matching products from Sonny's Direct.`
          : "I couldn't find a close catalog match. Try a product type, size, or specification.",
        products: scopedProducts.map(formatSearchCard),
        suggestedFollowUps: [],
        routing: {
          activeSkills: activeSkillsSummary,
          chunksPassed: scopedChunks.length,
          productsEvaluated: scopedProducts.length,
        },
      };
    }

    const systemPrompt = `You are "Sonny's Assistant", the specialized AI support & parts expert for SONNY'S The CarWash Factory (sonnysdirect.com).

RULES:
1. Understand what the customer actually means (including conversational requests like "do you have...", "give me...", spelling mistakes, or multi-part questions) and answer naturally and concisely (2–5 sentences or short clear "- " bullets) using ONLY verified facts from REFERENCE KNOWLEDGE, PRODUCT MATCHES, and prior conversation history.
2. When prior conversation turns exist (user messages, your previous replies, and [Products shown: ...]), treat follow-up questions and refinements as a seamless continuation—never answer as if prior context didn't happen.
3. Write plain text ONLY in "reply". NEVER include asterisks (*), Markdown bold/italics (** or *), Markdown links ([text](url)), raw URLs, or "View product" links inside "reply"—clickable product cards rendered below your reply already provide the product links. Never invent SKUs, products, prices, or specifications.
   - If the customer asked for TWO or more products (check SEARCH NOTES), address EVERY requested item clearly (even briefly listing what matched for each one).
   - If SEARCH NOTES indicate "closest alternative", clearly tell the shopper there was no exact match for that exact phrase while presenting the closest real catalog options found.
   - If PRODUCT MATCHES has no items, do NOT simply stop with a dead-end line unless nothing relates—explain what isn't found, share helpful category or selection guidance from REFERENCE KNOWLEDGE if relevant, and ask one helpful clarifying question (product type, equipment, size, or SKU). Never claim the catalog carries something absent from PRODUCT MATCHES.
4. For warranty, returns/RMA, history, headquarters, CarWash College, OneWash membership, or support phone options, give exact accurate facts from REFERENCE KNOWLEDGE.
5. NEVER mention skill names, skill titles (such as "Product Catalog & Search Metadata"), routing, metadata, internal search steps, or token usage to the customer. Never speak in the first person as the shopper.
6. suggestedFollowUps must be 1–2 short requests the SHOPPER can click to send to YOU (e.g., "Show me brass wire brushes", "Find 2-inch slide pads", "Show all foam buffing pads"). NEVER put an assistant question to the shopper (such as "Would you like...?", "Are you looking for...?", "What size do you need?") inside suggestedFollowUps.
7. For qualitative requests such as "strongest" or "best", explain the matching catalog specifications factually without inventing unverified rankings. A 0-degree spray is concentrated; the catalog does not establish which product is strongest.

Respond STRICTLY as valid JSON:
{
  "reply": "Conversational natural response text (no raw JSON inside reply)",
  "suggestedFollowUps": ["1-2 short shopper-voiced requests"]
}`;

    let completion;
    try { completion = await this.client.chat.completions.create({
      model: "gpt-6-luna",
      reasoning_effort: "none",
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        ...recentHistory,
        {
          role: "system",
          content: `REFERENCE KNOWLEDGE:\n${skillContext}\n\nPRODUCT MATCHES:\n${catalogContext}`,
        },
        { role: "user", content: message },
      ],
    }); } catch (error) {
      console.warn("[Catalog] Answer model unavailable; returning a safe fallback:", error.message);
      return {
        reply: scopedProducts.length
          ? `I found ${scopedProducts.length} matching products in Sonny's Direct catalog. You can open each product for current details.`
          : useProducts ? "I couldn't find a close catalog match. Try a product type, size, or specification."
            : "I'm having trouble answering right now. Please try again shortly.",
        products: scopedProducts.map(formatSearchCard),
        suggestedFollowUps: [],
        routing: { activeSkills: activeSkillsSummary, chunksPassed: scopedChunks.length, productsEvaluated: scopedProducts.length },
      };
    }

    const rawContent = completion.choices[0]?.message?.content || "{}";
    let parsed;
    try {
      parsed = JSON.parse(rawContent);
    } catch {
      parsed = { reply: rawContent, productIds: [] };
    }

    const products = scopedProducts.map(formatSearchCard);
    const rawReply = typeof parsed.reply === "string" ? parsed.reply.trim() : "";
    const safeReply = /^(?:yes[,!. ]+)?i(?:'m| am) looking for|^i (?:need|want) (?:a|an|the) /i.test(rawReply)
      ? "Here are the closest matches I found in Sonny's Direct catalog." : rawReply;
    const allExact = products.length > 0
      && searchSummary.relaxedIntents.length === 0
      && searchSummary.missingIntents.length === 0;
    const groundedReply = allExact && /\b(?:couldn't|didn't|did not|cannot|can't|no)\s+(?:find|see|have|matching|close match)/i.test(safeReply)
      ? `Here are ${products.length} matching products from Sonny's Direct catalog.` : safeReply;
    const cleanedReply = cleanPlainTextReply(groundedReply);
    const followUps = !ASSISTANT_QUESTION_RE.test(message.trim()) && Array.isArray(parsed.suggestedFollowUps)
      ? parsed.suggestedFollowUps
          .filter((value) => typeof value === "string" && value.trim().length > 0 && value.length <= 120 &&
            !ASSISTANT_QUESTION_RE.test(value.trim()))
          .slice(0, 2)
      : [];

    const finalInputTokens = completion.usage?.prompt_tokens ?? null;
    const finalOutputTokens = completion.usage?.completion_tokens ?? null;
    const finalTotalTokens = completion.usage?.total_tokens ?? null;
    const completionCached = completion.usage?.prompt_tokens_details?.cached_tokens;
    const intentCached = intentAnalysis?.usage?.cachedTokens;
    const hasCacheDetails = completionCached != null || intentCached != null;

    return {
      reply: cleanedReply || (products.length
        ? `Here are ${products.length} matching products from Sonny's Direct.`
        : "I couldn't find a close catalog match. Could you share a product type, size, or SKU?"),
      products,
      suggestedFollowUps: followUps,
      usage: {
        inputTokens: finalInputTokens != null ? finalInputTokens + intentInputTokens : null,
        outputTokens: finalOutputTokens != null ? finalOutputTokens + intentOutputTokens : null,
        ...(hasCacheDetails ? { cacheTokens: (completionCached || 0) + (intentCached || 0) } : {}),
        totalTokens: finalTotalTokens != null ? finalTotalTokens + intentInputTokens + intentOutputTokens : null,
        embeddingTokens,
      },
      routing: {
        activeSkills: activeSkillsSummary,
        chunksPassed: scopedChunks.length,
        productsEvaluated: scopedProducts.length,
      },
    };
  }
}

function formatSearchCard({ product, matchedVariant, relaxedLabel }) {
  const note = matchedVariant
    ? `${matchedVariant.name} • SKU: ${matchedVariant.sku}`
    : relaxedLabel || "";
  return formatMatchedCard(product, note, matchedVariant);
}

function formatMatchedCard(product, customNote = "", matchedVariant = null) {
  const autoTags = [];
  if (product.sizes?.length) autoTags.push(product.sizes.slice(0, 3).join(", "));
  if (product.colors?.length) autoTags.push(product.colors.slice(0, 3).join(", "));
  const resolvedVariantId = matchedVariant?.variantId ?? product.baseVariantId ?? null;

  return {
    id: product.id,
    productId: Number(product.id) || null,
    variantId: resolvedVariantId,
    hasOptions: Boolean(product.hasOptions),
    requiresOptionSelection: Boolean(product.hasOptions && !matchedVariant?.variantId),
    sku: matchedVariant?.sku || product.sku,
    name: product.name,
    brand: product.brand,
    priceDisplay: priceDisplay(product.priceDisplay),
    stockBadge: product.stockBadge,
    imageUrl: product.imageUrl,
    route: product.route,
    matchNote: customNote || autoTags.join(" • ") || product.subcategory,
  };
}
