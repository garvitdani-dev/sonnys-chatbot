import "dotenv/config";
import express from "express";
import cors from "cors";
import { fileURLToPath } from "node:url";
import { SonnysSkillRagEngine } from "./ragEngine.js";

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

app.use("/api", (_req, res) => res.status(404).json({ error: "Not found" }));

export default app;

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  app.listen(port, () => {
    console.log(`Sonny's chatbot backend listening on http://localhost:${port}`);
  });
}
