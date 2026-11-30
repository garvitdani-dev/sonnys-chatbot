import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { syncCatalog } from "../catalog.js";

const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

try {
  const result = await syncCatalog();
  if (!process.env.VERCEL && !process.env.CATALOG_DATA_DIR) {
    const dataDir = path.join(backendDir, "catalog-data");
    const snapshotDir = path.join(backendDir, "knowledge", "data");
    await fs.mkdir(snapshotDir, { recursive: true });
    await fs.copyFile(path.join(dataDir, "search-index.json"), path.join(snapshotDir, "catalog_search_index.json"));
    await fs.copyFile(path.join(dataDir, "manifest.json"), path.join(snapshotDir, "catalog_snapshot_manifest.json"));
  }
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
