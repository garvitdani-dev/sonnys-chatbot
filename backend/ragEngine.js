import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import OpenAI from "openai";
import { catalogConfigured, readJson } from "./catalog.js";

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

function scoreProductLexical(productObj, attrs) {
  const lower = productObj.documentText.toLowerCase();
  let score = 0;

  if (productObj.variantSkus?.some((s) => attrs.raw.includes(s.toLowerCase()))) {
    score += 1.6;
  }

  for (const c of attrs.colors) {
    if (productObj.colors.some((pc) => pc.toLowerCase().includes(c))) {
      score += 0.35;
    } else if (productObj.colors.length) {
      score -= 0.25;
    }
  }

  for (const nu of attrs.numUnits) {
    const sizeText = `${productObj.sizes.join(" ")} ${productObj.name} ${JSON.stringify(productObj.specs)} ${productObj.documentText}`.toLowerCase();
    if (nu.unit && new RegExp(`\\b${nu.num}\\s*${nu.unit}\\b`, "i").test(sizeText)) {
      score += 0.45;
    } else if (!nu.unit && new RegExp(`(^|[^0-9])${nu.num.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![0-9])`, "i").test(sizeText)) {
      score += 0.22;
    } else if (nu.unit && new RegExp(`\\b\\d+(?:[./-]\\d+)?\\s*${nu.unit}\\b`, "i").test(sizeText)) {
      score -= 0.75;
    } else if (nu.unit) {
      score -= 0.25;
    }
  }

  for (const w of attrs.words) {
    if (lower.includes(w)) {
      score += 0.14;
      if (
        productObj.name.toLowerCase().includes(w) ||
        productObj.subcategory.toLowerCase().includes(w)
      ) {
        score += 0.14;
      }
    }
  }

  const keyWords = [...new Set(attrs.words.filter((word) => !attrs.colors.includes(word) && !/^\d/.test(word)))];
  if (keyWords.length >= 3) {
    const name = productObj.name.toLowerCase();
    const nameMatches = keyWords.filter((word) => name.includes(word)).length;
    if (nameMatches < 2) score -= 0.6;
  }

  return Math.max(-1, Math.min(score, 2.3));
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

function relevantVariantText(product, attrs) {
  if (!product.variantOptions?.length) return "";
  const ranked = product.variantOptions.map((variant) => {
    const text = `${variant.sku} ${variant.name} ${Object.values(variant.specs).join(" ")}`.toLowerCase();
    let score = attrs.raw.includes(variant.sku.toLowerCase()) ? 10 : 0;
    for (const word of attrs.words) if (text.includes(word)) score += 1;
    for (const color of attrs.colors) if (text.includes(color)) score += 2;
    for (const size of attrs.numUnits) {
      if (size.unit && text.includes(`${size.num}${size.unit}`)) score += 3;
    }
    return { variant, score };
  }).sort((a, b) => b.score - a.score).slice(0, 8);
  return `Variant options: ${ranked.map(({ variant }) => `${variant.sku} ${variant.name} ${Object.entries(variant.specs).filter(([key]) => /length|color|size|diameter|horsepower/i.test(key)).map(([key, value]) => `${key}: ${value}`).join(", ")}`).join("; ")}`;
}

export class SonnysSkillRagEngine {
  constructor(apiKey) {
    this.client = apiKey ? new OpenAI({ apiKey }) : null;
    this.skills = [];
    this.skillChunks = [];
    this.products = [];
    this.productsById = new Map();
    this.embeddings = {};
    this.ready = false;
    this.catalogEnabled = catalogConfigured();
    this.catalogUpdatedAt = null;
    this.catalogCounts = null;
    this.catalogSource = "none";
    this.nextCatalogCheck = 0;
  }

  async init() {
    if (fs.existsSync(CATALOG_SNAPSHOT_PATH)) {
      this.products = JSON.parse(fs.readFileSync(CATALOG_SNAPSHOT_PATH, "utf8")).filter(Boolean);
      this.productsById = new Map(this.products.map((p) => [String(p.id), p]));
      if (fs.existsSync(CATALOG_SNAPSHOT_MANIFEST_PATH)) {
        this.catalogCounts = JSON.parse(fs.readFileSync(CATALOG_SNAPSHOT_MANIFEST_PATH, "utf8"));
        this.catalogUpdatedAt = this.catalogCounts.updatedAt;
      }
      this.catalogSource = "bundled";
    }
    if (this.catalogEnabled) await this.refreshCatalog(true);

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
      this.products = products;
      this.productsById = new Map(products.map((p) => [String(p.id), p]));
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

    let scopedProducts = [];
    if (useProducts) {
      scopedProducts = this.products
        .map((p) => {
          const vecScore = queryVec ? cosineSimilarity(queryVec, this.embeddings[`prod:${p.id}`]) : 0;
          const lex = scoreProductLexical(p, attrs);
          return { product: p, score: vecScore * 1.1 + lex * 0.65 };
        })
        .sort((a, b) => b.score - a.score)
        .filter((item) => item.score > 0.08)
        .slice(0, 12);
    }

    return { scopedChunks, scopedProducts, useProducts };
  }

  async chat(message, history = []) {
    await this.refreshCatalog();
    let queryVec = null;
    let embeddingTokens = 0;
    if (this.client && Object.keys(this.embeddings).length > 0) {
      try {
        const emb = await this.client.embeddings.create({
          model: "text-embedding-3-small",
          input: message.slice(0, 1500),
        });
        queryVec = emb.data[0]?.embedding || null;
        embeddingTokens = emb.usage?.total_tokens || 0;
      } catch (err) {
        console.warn("[Skill-RAG] Query embedding failed, using trigger/lexical routing:", err.message);
      }
    }

    // Stage 1: Skill Selection
    const { selected, attrs } = this.routeSkills(message, queryVec, history);
    // Stage 2: Scoped Chunk + Product Retrieval
    const { scopedChunks, scopedProducts, useProducts } = this.retrieveForSkills(
      selected,
      queryVec,
      attrs
    );

    const activeSkillsSummary = selected.map((s) => ({
      id: s.skill.skillId,
      title: s.skill.title,
      filename: s.skill.filename,
      md5: s.skill.md5,
      score: s.score,
    }));

    const skillContext = scopedChunks
      .map((c) => `[Skill: ${c.skillId} — ${c.sectionTitle}]\n${c.text}`)
      .join("\n\n");

    const catalogContext = useProducts
      ? scopedProducts
          .map(({ product: p }) =>
            [
              `ID: ${p.id}`,
              `SKU: ${p.sku}`,
              `Name: ${p.name}`,
              `Brand: ${p.brand}`,
              `Category: ${p.category} > ${p.subcategory}`,
              `Price: ${p.priceDisplay}`,
              `Stock: ${p.stockBadge}`,
              p.sizes.length ? `Sizes/Ratings: ${p.sizes.join(", ")}` : "",
              p.colors.length ? `Colors: ${p.colors.join(", ")}` : "",
              `Route: ${p.route}`,
              `Summary: ${p.shortDescription}`,
              relevantVariantText(p, attrs),
            ]
              .filter(Boolean)
              .join(" | ")
          )
          .join("\n")
      : "No product catalog lookup needed for this skill route.";

    if (!this.client) {
      return {
        reply: `Matched via ${activeSkillsSummary.map((s) => s.title).join(" + ")}. Call 1-800-327-8723 for live assistance.`,
        products: useProducts ? scopedProducts.slice(0, 5).map(({ product }) => formatMatchedCard(product)) : [],
        suggestedFollowUps: [],
        routing: {
          activeSkills: activeSkillsSummary,
          chunksPassed: scopedChunks.length,
          productsEvaluated: scopedProducts.length,
        },
      };
    }

    const recentHistory = (Array.isArray(history) ? history : [])
      .slice(-6)
      .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
      .map((m) => ({ role: m.role, content: m.content.slice(0, 1200) }));

    const systemPrompt = `You are "Sonny's Assistant", the specialized AI support & parts expert for SONNY'S The CarWash Factory (sonnysdirect.com).

The Skill Router selected these active skill(s) for this request:
${activeSkillsSummary.map((s) => `- ${s.id} (${s.title})`).join("\n")}

RULES:
1. Answer naturally, concisely (2–4 sentences or short clear bullets), and strictly using facts from the SCOPED SKILL KNOWLEDGE and PRODUCT MATCHES below.
2. When product recommendations apply (and PRODUCT MATCHES are present), choose the 5 best matching IDs in "productIds" when 5 good matches exist. Never invent products or links.
   - Highlight exact matching sizes (e.g., 35 ft, 45 ft, 50 ft, inches, HP, PSI) or colors (e.g., Blue, Black) in "matchNotes".
   - If the requested size/type doesn't exist (e.g., a "55 ft valve"), explain honestly that valves use port sizes (1/4in–1in) while offering the closest stocked Sonny's valves and never inventing SKUs.
3. For warranty, returns/RMA, history, headquarters, CarWash College, OneWash membership, or support phone options, give exact accurate facts from the SCOPED SKILL KNOWLEDGE.

Respond STRICTLY as valid JSON:
{
  "reply": "Conversational natural response text (no raw JSON inside reply)",
  "productIds": ["exact product ID strings (0 to 5 items; empty array [] if question is purely company/policy/training)"],
  "matchNotes": { "<id>": "Short 4-8 word attribute highlight" },
  "suggestedFollowUps": ["2 concise natural next questions"]
}`;

    const completion = await this.client.chat.completions.create({
      model: "gpt-6-luna",
      reasoning_effort: "none",
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        {
          role: "system",
          content: `SCOPED SKILL KNOWLEDGE:\n${skillContext}\n\nPRODUCT MATCHES:\n${catalogContext}`,
        },
        ...recentHistory,
        { role: "user", content: message },
      ],
    });

    const rawContent = completion.choices[0]?.message?.content || "{}";
    let parsed;
    try {
      parsed = JSON.parse(rawContent);
    } catch {
      parsed = { reply: rawContent, productIds: [] };
    }

    const validIds = useProducts && Array.isArray(parsed.productIds) ? parsed.productIds : [];
    const products = validIds
      .map((id) => this.productsById.get(String(id)))
      .filter(Boolean)
      .slice(0, 5)
      .map((p) => formatMatchedCard(p, parsed.matchNotes?.[p.id]));

    return {
      reply:
        typeof parsed.reply === "string" && parsed.reply.trim()
          ? parsed.reply.trim()
          : "I checked Sonny's knowledge skills—please let me know any SKU, size, or policy question!",
      products,
      suggestedFollowUps: Array.isArray(parsed.suggestedFollowUps)
        ? parsed.suggestedFollowUps.slice(0, 2)
        : [],
      usage: {
        inputTokens: completion.usage?.prompt_tokens ?? null,
        outputTokens: completion.usage?.completion_tokens ?? null,
        totalTokens: completion.usage?.total_tokens ?? null,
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

function formatMatchedCard(product, customNote = "") {
  const autoTags = [];
  if (product.sizes?.length) autoTags.push(product.sizes.slice(0, 3).join(", "));
  if (product.colors?.length) autoTags.push(product.colors.slice(0, 3).join(", "));

  return {
    id: product.id,
    sku: product.sku,
    name: product.name,
    brand: product.brand,
    priceDisplay: product.priceDisplay,
    stockBadge: product.stockBadge,
    imageUrl: product.imageUrl,
    route: product.route,
    matchNote: customNote || autoTags.join(" • ") || product.subcategory,
  };
}
