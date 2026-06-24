import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { generateUbsTerritoriesPayload } from "./lib/ubs-territories-generator.mjs";

const OUTPUT_PATH = path.resolve("src/data/ubsTerritories.json");

const payload = await generateUbsTerritoriesPayload();

await mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
await writeFile(OUTPUT_PATH, `${JSON.stringify(payload, null, 2)}\n`, "utf8");

console.log(`Territórios gerados: ${payload.summary.territories}`);
console.log(`Ativos: ${payload.summary.active}`);
console.log(`Revisão: ${payload.summary.review}`);
console.log(`Limbo: ${payload.summary.limbo}`);
