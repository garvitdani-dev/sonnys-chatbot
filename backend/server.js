import "dotenv/config";
import express from "express";
import cors from "cors";
import { fileURLToPath } from "node:url";
import { SonnysSkillRagEngine } from "./ragEngine.js";
import { registerCartRoutes } from "./cartStore.js";
import { CATALOG_REFRESH_MS, catalogConfigured, catalogRefreshDue, readJson, syncCatalog } from "./catalog.js";

const app = express();
const port = Number(process.env.PORT) || 3001;
const publicDir = fileURLToPath(new URL("./public/", import.meta.url));
const rag = new SonnysSkillRagEngine(process.env.OPENAI_API_KEY);
const initPromise = rag.init().catch((error) => {
  console.error("[Skill-RAG] Initialization error:", error);
});

app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(express.static(publicDir));

app.get("/api/health", async (_req, res) => {
  await initPromise;
  const catalog = rag.catalogCounts;
  res.json({
    ok: true,
    ready: rag.ready && Boolean(rag.client),
    configured: Boolean(rag.client),
    skillsLoaded: rag.skills.length,
    skillChunks: rag.skillChunks.length,
    productsIndexed: rag.products.length,
    embeddingsCached: Object.keys(rag.embeddings).length,
    catalogConfigured: catalogConfigured(),
    catalogSource: rag.catalogSource,
    catalogUpdatedAt: catalog?.updatedAt || null,
    catalogProducts: catalog?.products || 0,
    catalogMetafields: catalog?.metafields || 0,
  });
});

app.get("/api/sync", async (req, res) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  try {
    const lastSync = catalogConfigured() ? await readJson("manifest") : null;
    if (req.query.force !== "1" && !catalogRefreshDue(lastSync)) {
      return res.json({
        ok: true,
        skipped: true,
        reason: "Catalog is less than 48 hours old",
        nextSyncAt: new Date(Date.parse(lastSync.updatedAt) + CATALOG_REFRESH_MS).toISOString(),
      });
    }
    const result = await syncCatalog();
    await rag.refreshCatalog(true);
    res.json({ ok: true, ...result });
  } catch (error) {
    console.error("[Catalog] Sync failed:", error);
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/skills", async (_req, res) => {
  await initPromise;
  res.json({
    skills: rag.skills.map((skill) => ({
      id: skill.skillId,
      title: skill.title,
      description: skill.description,
    })),
  });
});

app.post("/api/chat", async (req, res) => {
  try {
    await initPromise;
    const message = String(req.body?.message || "").trim();
    const history = Array.isArray(req.body?.history) ? req.body.history : [];
    if (!message) return res.status(400).json({ error: "Please enter a question." });
    if (!rag.ready || !rag.client) {
      return res.status(503).json({ error: "Chatbot is not configured or still initializing." });
    }

    const result = await rag.chat(message, history);
    const shopUrl = process.env.SHOP_URL;
    if (shopUrl) {
      result.products = result.products.map((product) => ({
        ...product,
        route: new URL(product.route, shopUrl).href,
      }));
    }
    res.json(result);
  } catch (error) {
    console.error("[API /api/chat] Error:", error);
    res.status(500).json({ error: "Chatbot request failed. Please try again." });
  }
});

registerCartRoutes(app, {
  findProduct: (productId, sku) => rag.findProduct(productId, sku),
  initPromise,
});

app.use("/api", (_req, res) => res.status(404).json({ error: "Not found" }));

export default app;

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  app.listen(port, () => {
    console.log(`Sonny's chatbot backend listening on http://localhost:${port}`);
  });
}
