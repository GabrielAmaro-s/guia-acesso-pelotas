// Diagnóstico do chat: npm run diagnose:chat
// Testa a chave e o modelo do .env com os mesmos parâmetros do /api/conversa.
// Não mostra a chave.
import { readFileSync, existsSync } from "node:fs";

const env = { ...process.env };
for (const file of [".env", ".env.local"]) {
  if (!existsSync(file)) continue;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
const key = env.OPENROUTER_API_KEY;
const model = env.OPENROUTER_MODEL || "apodex/apodex-1.1-mini:free";
console.log("Chave encontrada:", key ? `sim (${key.slice(0, 6)}..., ${key.length} caracteres)` : "NÃO. Confira o nome OPENROUTER_API_KEY no .env");
console.log("Modelo:", model);
if (!key) process.exit(1);

async function call(label, extra) {
  const body = {
    model, stream: true, max_tokens: 60, temperature: 0.3,
    messages: [{ role: "user", content: "Responda só: ok" }],
    ...extra
  };
  const t = Date.now();
  try {
    const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    const text = await r.text();
    const content = [...text.matchAll(/"content":"([^"]*)"/g)].map((m) => m[1]).join("");
    const err = text.match(/"error":\{[^}]*\}/)?.[0];
    console.log(`\n[${label}] HTTP ${r.status} em ${Date.now() - t} ms`);
    console.log(err ? `  erro: ${err.slice(0, 300)}` : `  resposta: ${content || text.slice(0, 200)}`);
  } catch (e) {
    console.log(`\n[${label}] falhou sem resposta: ${e.message}`);
  }
}

await call("simples", {});
await call("igual ao site", {
  reasoning: { effort: "none", exclude: true },
  provider: { data_collection: "deny", max_price: { prompt: 0, completion: 0 } }
});
