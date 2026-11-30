import "dotenv/config";
import express from "express";
import cors from "cors";
import { fileURLToPath } from "node:url";
import { SonnysSkillRagEngine } from "../backend/ragEngine.js";
import { registerCartRoutes } from "../backend/cartStore.js";

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(cors());
app.use(express.json({ limit: "1mb" }));

// Serve the self-contained embed from the same origin as the API.
app.get("/sonnys-chat.js", (_req, res) => {
  res.set("Cache-Control", "public, max-age=300");
  res.sendFile(fileURLToPath(new URL("../dist/sonnys-chat.js", import.meta.url)));
});

const rag = new SonnysSkillRagEngine(process.env.OPENAI_API_KEY);
const initPromise = rag.init().catch((err) => {
  console.error("[Skill-RAG] Initialization error:", err);
});

app.get("/api/health", async (_req, res) => {
  await initPromise;
  res.json({
    ok: true,
    ready: rag.ready && Boolean(rag.client),
    configured: Boolean(rag.client),
    skillsLoaded: rag.skills.length,
    skillChunks: rag.skillChunks.length,
    productsIndexed: rag.products.length,
    embeddingsCached: Object.keys(rag.embeddings).length,
  });
});

app.get("/api/skills", async (_req, res) => {
  await initPromise;
  res.json({
    skills: rag.skills.map((s) => ({
      id: s.skillId,
      filename: s.filename,
      title: s.title,
      description: s.description,
      usesProductIndex: s.usesProductIndex,
      md5: s.md5,
    })),
  });
});

app.post("/api/chat", async (req, res) => {
  try {
    await initPromise;
    const message = String(req.body?.message || "").trim();
    const history = Array.isArray(req.body?.history) ? req.body.history : [];

    if (!message) {
      return res.status(400).json({ error: "Please enter a question or product search." });
    }
    if (!rag.client || !rag.ready) {
      return res.status(503).json({ error: "Chatbot is not configured or still initializing." });
    }

    const result = await rag.chat(message, history);
    res.json(result);
  } catch (err) {
    console.error("[API /api/chat] Error:", err);
    res.status(500).json({
      reply:
        "I had a brief connection hiccup reaching the AI assistant. Please try again or call Sonny's Technical Support at 1-800-327-8723.",
      products: [],
      suggestedFollowUps: [],
      routing: { activeSkills: [], chunksPassed: 0, productsEvaluated: 0 },
    });
  }
});

registerCartRoutes(app, {
  findProduct: (productId, sku) => rag.findProduct(productId, sku),
  initPromise,
});

// Production shop pages also provide the destination for widget product links.
app.use(express.static(fileURLToPath(new URL("../dist", import.meta.url))));
app.get(/.*/, (req, res) => {
  if (req.path.startsWith("/api/") || req.path.includes(".")) return res.sendStatus(404);
  res.sendFile(fileURLToPath(new URL("../dist/index.html", import.meta.url)));
});

export default app;

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  app.listen(PORT, () => {
    console.log(`Sonny's Skill-Routed RAG Assistant API listening on http://localhost:${PORT}`);
  });
}
