// Runs before "npm run dev" and "npm run build": checks src/data and resizes images.
import { prepareContent, pruneOptimized } from "../src/lib/content.ts";

try {
  const manifest = await prepareContent();
  pruneOptimized(manifest);
  console.log(`Content is valid. ${Object.keys(manifest).length} images ready.`);
} catch (e) {
  console.error(`\n${(e as Error).message}\n`);
  process.exit(1);
}
