import path from "node:path";
import { pruneThumbCache } from "./thumb-cache.mjs";

try {
  const bytes = await pruneThumbCache(path.join(process.cwd(), "out", ".thumbs"));
  console.log(`Küçük resim önbelleği: ${bytes} bayt.`);
} catch (error) {
  console.error(`Küçük resim temizliği atlandı: ${error.message}`);
  process.exitCode = 1;
}
