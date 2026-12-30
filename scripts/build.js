import { writeFileSync, existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { CATALOG } from "../lib/catalog.js";
const items = CATALOG.flatMap(c => c.items);
for (const p of items) {
  if (p.image && !existsSync(`public/img/${p.image}.jpg`)) throw new Error("Missing image for " + p.name);
  if (p.price !== null && !(p.price > 0)) throw new Error("Invalid price for " + p.name);
}
for (const f of readdirSync("api")) await import("../api/" + f);
writeFileSync("public/catalog.json", JSON.stringify(CATALOG));
for (const f of readdirSync("public")) {
  const path = "public/" + f;
  if (statSync(path).isFile() && /sk_(live|test)_\w+/.test(readFileSync(path, "utf8"))) throw new Error("Secret key found in " + path);
}
console.log(`Build OK: ${items.length} products, ${items.filter(p => p.price === null).length} awaiting prices.`);
