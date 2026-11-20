// Procura modelos gratuitos que funcionam com o chat: npm run find:model
// Lista os modelos ":free" de hoje no OpenRouter e testa cada um com os mesmos
// parâmetros do /api/conversa (streaming, sem raciocínio, sem coleta de dados).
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
if (!key) { console.log("Sem OPENROUTER_API_KEY no .env"); process.exit(1); }
const MAX_TESTS = Number(process.argv[2]) || 12;

const list = await (await fetch("https://openrouter.ai/api/v1/models")).json();
const free = list.data
  .filter((m) => m.id.endsWith(":free") && (m.context_length || 0) >= 16000)
  .filter((m) => (m.architecture?.output_modalities || ["text"]).includes("text"))
  .sort((a, b) => (b.context_length || 0) - (a.context_length || 0));
console.log(`${free.length} modelos gratuitos com contexto suficiente. Testando até ${MAX_TESTS}...\n`);

const question = "Responda em português, em uma frase curta: qual é a capital do Rio Grande do Sul?";
const results = [];
for (const m of free.slice(0, MAX_TESTS)) {
  const t = Date.now();
  let status = "", text = "", error = "";
  try {
    const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      signal: AbortSignal.timeout(25000),
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: m.id, stream: true, max_tokens: 120, temperature: 0.3,
        messages: [{ role: "system", content: "Você é uma assistente que responde em português." }, { role: "user", content: question }],
        reasoning: { effort: "none", exclude: true },
        provider: { data_collection: "deny", max_price: { prompt: 0, completion: 0 } }
      })
    });
    status = r.status;
    const raw = await r.text();
    for (const line of raw.split("\n")) {
      if (!line.startsWith("data: ") || line.includes("[DONE]")) continue;
      try {
        const j = JSON.parse(line.slice(6));
        if (j.error) error = j.error.message;
        text += j.choices?.[0]?.delta?.content || "";
      } catch {}
    }
    if (!r.ok) error = raw.match(/"message":"([^"]+)"/)?.[1] || raw.slice(0, 150);
  } catch (e) { error = e.name === "TimeoutError" ? "demorou mais de 25 s" : e.message; }
  const ms = Date.now() - t;
  const ok = !error && /porto alegre/i.test(text);
  results.push({ id: m.id, ok, ms });
  console.log(`${ok ? "OK  " : "FALHOU"} ${m.id}  (${ms} ms)  ${ok ? text.trim().slice(0, 80) : `HTTP ${status} ${error}`.slice(0, 140)}`);
}

const good = results.filter((r) => r.ok).sort((a, b) => a.ms - b.ms);
console.log("\n" + (good.length
  ? `Mais rápido que funcionou: ${good[0].id}\nColoque no .env:\nOPENROUTER_MODEL=${good[0].id}`
  : "Nenhum funcionou com data_collection: deny. Rode de novo com mais testes (npm run find:model 30) ou me mande este resultado."));
