// Auditoria opt-in com chamadas reais gratuitas. Nunca executada por npm test.
import { writeFile, mkdir, readFile } from "node:fs/promises";
import { EventEmitter } from "node:events";
import { loadEnv } from "vite";
import { createGuideChatHandler } from "../server/guideChat.js";
import { chatbotTopics } from "../src/data/chatbotTopics.js";

const models = process.argv.includes("--repeat-apodex") ? ["apodex/apodex-1.1-mini:free"] : [
  "apodex/apodex-1.1-mini:free",
  "dots-studio/dots-3-note-preview:free"
];
const env = loadEnv("development", process.cwd(), "OPENROUTER_");
if (!env.OPENROUTER_API_KEY) throw new Error("Configure a chave somente em .env.local.");
const headers = { Authorization: `Bearer ${env.OPENROUTER_API_KEY}` };
const quotaResponse = await fetch("https://openrouter.ai/api/v1/key", { headers });
if (!quotaResponse.ok) throw new Error("Não foi possível verificar a cota.");
const quota = (await quotaResponse.json()).data?.free_model_daily_requests;
if (!quota || quota.remaining < models.length * chatbotTopics.length + 2) {
  throw new Error("Cota insuficiente para a comparação e verificação local.");
}
const catalog = (await (await fetch("https://openrouter.ai/api/v1/models")).json()).data;
for (const id of models) {
  const model = catalog.find((item) => item.id === id);
  if (!model || Number(model.pricing.prompt) !== 0 || Number(model.pricing.completion) !== 0 || !model.supported_parameters.includes("structured_outputs")) {
    throw new Error("Candidato indisponível, pago ou sem suporte estruturado.");
  }
}
let report = { date: new Date().toISOString(), quotaBefore: quota, timeoutMs: 20000, rows: [] };
if (process.argv.includes("--resume") || process.argv.includes("--repeat-apodex")) {
  report = JSON.parse(await readFile("docs/openrouter-audit-results.json", "utf8"));
}
await mkdir("docs", { recursive: true });
let lastStart = 0;
// Intercala os modelos por tópico, reduzindo viés de uma janela de disponibilidade.
for (const topic of chatbotTopics) {
  for (const model of models) {
    const responseFormat = model.startsWith("apodex/") ? "json_object" : "json_schema";
    if (!process.argv.includes("--repeat-apodex") && report.rows.some((row) => row.model === model && row.topic === topic.id && (row.responseFormat || "json_schema") === responseFormat)) continue;
    const waitMs = Math.max(0, 3200 - (Date.now() - lastStart));
    if (waitMs) await new Promise((resolve) => setTimeout(resolve, waitMs));
    let providerStatus, providerErrorCode, finishReason, generatedAnswer;
    const handler = createGuideChatHandler({
      getEnv: () => ({ ...env, OPENROUTER_MODEL: model }),
      fetchImpl: async (url, options) => {
        const response = await fetch(url, options);
        providerStatus = response.status;
        try {
          const data = await response.clone().json();
          providerErrorCode = data.error?.code;
          finishReason = data.choices?.[0]?.finish_reason;
          try { generatedAnswer = JSON.parse(data.choices?.[0]?.message?.content)?.answer; } catch {}
        } catch {}
        return response;
      }
    });
    const res = new EventEmitter();
    res.setHeader = () => {};
    let result;
    res.end = (body) => { result = JSON.parse(body); };
    lastStart = Date.now();
    await handler({ method: "POST", headers: { "content-type": "application/json" }, body: { topicId: topic.id } }, res);
    const row = { model, responseFormat, topic: topic.id, elapsedMs: Date.now() - lastStart, source: result.source,
      reason: result.reason, providerStatus, providerErrorCode, finishReason,
      generatedAnswer: typeof generatedAnswer === "string" ? generatedAnswer.replace(/sk-or-[a-z0-9-]+/gi, "[redacted]") : undefined };
    report.rows.push(row);
    await writeFile("docs/openrouter-audit-results.json", JSON.stringify(report, null, 2) + "\n");
    console.log(JSON.stringify({ model, topic: row.topic, elapsedMs: row.elapsedMs, source: row.source, reason: row.reason }));
    if (providerStatus === 429 || providerErrorCode === 429) {
      console.log("Limite detectado; auditoria interrompida para preservar a cota.");
      process.exitCode = 1;
      break;
    }
  }
  if (process.exitCode) break;
}
