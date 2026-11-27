import "dotenv/config";
import { syncCatalog } from "../catalog.js";

try {
  const result = await syncCatalog();
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
