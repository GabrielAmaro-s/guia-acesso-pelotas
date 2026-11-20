import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createGuideConversationHandler, parseConversation, isSafeReply, splitReply } from "../server/guideConversation.js";
import { buildHistory } from "../src/services/guideConversation.js";
import { containsPersonalData, redactPersonalData, safetyNotice } from "../src/services/chatSafety.js";

const env = () => ({ OPENROUTER_API_KEY: "teste", OPENROUTER_MODEL: "apodex/apodex-1.1-mini:free" });

// Simula o stream SSE do OpenRouter, em pedaços que cortam linhas ao meio.
function providerStream(pieces, finish = "stop") {
  const lines = [": OPENROUTER PROCESSING\n\n",
    ...pieces.map((p) => `data: ${JSON.stringify({ choices: [{ delta: { content: p } }] })}\n\n`),
    `data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: finish }] })}\n\n`, "data: [DONE]\n\n"].join("");
  const chunks = lines.match(/[\s\S]{1,17}/g);
  return new Response(new ReadableStream({ start(c) { for (const ch of chunks) c.enqueue(new TextEncoder().encode(ch)); c.close(); } }),
    { headers: { "Content-Type": "text/event-stream" } });
}

async function setup(t, options) {
  const server = createServer(createGuideConversationHandler({ getEnv: env, ...options }));
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(() => new Promise((r) => { server.close(r); server.closeAllConnections(); }));
  const url = `http://127.0.0.1:${server.address().port}/api/conversa`;
  return async (body) => {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!res.headers.get("content-type").startsWith("text/event-stream")) return { status: res.status, events: [] };
    const text = await res.text();
    const events = text.split("\n\n").filter(Boolean).map((b) => ({ event: b.match(/^event: (.+)$/m)[1], data: JSON.parse(b.match(/^data: (.+)$/m)[1]) }));
    return { status: res.status, events };
  };
}

const ask = (content) => ({ messages: [{ role: "user", content }] });

test("transmite a resposta em pedaços e esconde a linha de ações", async (t) => {
  let sentBody;
  const post = await setup(t, { fetchImpl: async (_u, init) => { sentBody = JSON.parse(init.body); return providerStream(["A UBS Fragata ", "atende das 8h às 17h.", "\n[[aco", "es: ubs]]"]); } });
  const { events } = await post(ask("horário do posto do Fragata?"));
  const deltas = events.filter((e) => e.event === "delta").map((e) => e.data.text).join("");
  assert.equal(deltas.includes("[["), false);
  const done = events.at(-1);
  assert.equal(done.event, "done");
  assert.equal(done.data.text, "A UBS Fragata atende das 8h às 17h.");
  assert.deepEqual(done.data.actions, ["ubs"]);
  assert.equal(sentBody.stream, true);
  assert.equal(sentBody.messages[0].role, "system");
  assert.match(sentBody.messages[0].content, /### BASE/);
});

test("envia o histórico e remove dados pessoais antes de chegar ao modelo", async (t) => {
  let sentBody;
  const post = await setup(t, { fetchImpl: async (_u, init) => { sentBody = JSON.parse(init.body); return providerStream(["Certo.\n[[acoes: ]]"]); } });
  await post({ messages: [
    { role: "user", content: "oi" }, { role: "assistant", content: "Olá! Como posso ajudar?" },
    { role: "user", content: "meu cpf é 123.456.789-09, cadê meu encaminhamento?" }
  ] });
  assert.equal(sentBody.messages.length, 4);
  assert.equal(sentBody.messages.at(-1).content.includes("123.456"), false);
  assert.match(sentBody.messages.at(-1).content, /\[dado removido\]/);
});

test("sem chave responde pelo modo local, sem chamar o provedor", async (t) => {
  const post = await setup(t, { getEnv: () => ({}), fetchImpl: () => assert.fail("não pode chamar") });
  const { events } = await post(ask("como vejo meu encaminhamento?"));
  assert.equal(events[0].event, "replace");
  assert.deepEqual(events[0].data.actions, ["encaminhamento"]);
  assert.equal(events.at(-1).data.reason, "not_configured");
});

test("recusa modelo pago", async (t) => {
  const post = await setup(t, { getEnv: () => ({ OPENROUTER_API_KEY: "x", OPENROUTER_MODEL: "openai/gpt-5" }), fetchImpl: () => assert.fail("não pode chamar") });
  const { events } = await post(ask("oi"));
  assert.equal(events.at(-1).data.reason, "invalid_model");
});

test("sinal de emergência mostra aviso fixo antes da resposta da IA", async (t) => {
  const post = await setup(t, { fetchImpl: async () => providerStream(["Ligue 192 agora.\n[[acoes: atendimento]]"]) });
  const { events } = await post(ask("meu pai está com dor no peito"));
  assert.equal(events[0].event, "safety");
  assert.match(events[0].data.text, /192/);
});

test("resposta com link ou pedido de dados é substituída", async (t) => {
  const post = await setup(t, { fetchImpl: async () => providerStream(["Me passe seu CPF para eu ver. [[acoes: ]]"]) });
  const { events } = await post(ask("cadê meu encaminhamento"));
  assert.equal(events.find((e) => e.event === "replace")?.data.text.includes("segura"), true);
});

test("erro do provedor no meio do stream cai no modo local", async (t) => {
  const post = await setup(t, { fetchImpl: async () => new Response(`data: ${JSON.stringify({ error: { code: 429 } })}\n\n`) });
  const { events } = await post(ask("oi"));
  assert.equal(events.at(-1).data.reason, "rate_limited");
});

test("valida o formato da conversa", () => {
  assert.equal(parseConversation(null), null);
  assert.equal(parseConversation({ messages: [] }), null);
  assert.equal(parseConversation({ messages: [{ role: "system", content: "x" }] }), null);
  assert.equal(parseConversation({ messages: [{ role: "user", content: "a" }, { role: "user", content: "b" }] }), null);
  assert.equal(parseConversation({ messages: [{ role: "user", content: "x".repeat(501) }] }), null);
  assert.equal(parseConversation({ messages: [{ role: "user", content: "oi" }], extra: 1 }), null);
  assert.deepEqual(parseConversation(ask(" oi ")), [{ role: "user", content: "oi" }]);
});

test("checagens de segurança", () => {
  assert.equal(isSafeReply("A UBS Cohab Lindóia fica na Rua Ernani Osmar Blass, telefone 53 3199 0812."), true);
  assert.equal(isSafeReply("Ligue para 53 99999-1234."), false);
  assert.equal(isSafeReply("Acesse https://exemplo.com"), false);
  assert.equal(isSafeReply("Informe seu cartão SUS."), false);
  assert.equal(containsPersonalData("meu cpf 12345678909"), true);
  assert.equal(containsPersonalData("posto do Fragata abre às 8h?"), false);
  assert.equal(redactPersonalData("me liga 53 99112-6094"), "me liga [dado removido]");
  assert.match(safetyNotice("estou pensando em suicídio"), /188/);
  assert.equal(safetyNotice("qual o horário da UBS?"), "");
  assert.deepEqual(splitReply("Oi.\n[[acoes: ubs, xyz, acesso]]"), { text: "Oi.", actions: ["ubs", "acesso"] });
});

test("histórico do cliente descarta respostas locais e mantém alternância", () => {
  const history = buildHistory([
    { role: "user", text: "a" }, { role: "assistant", text: "falhou", local: true },
    { role: "user", text: "b" }, { role: "assistant", text: "ok" }, { role: "user", text: "c" }
  ]);
  assert.deepEqual(history.map((m) => m.role), ["user", "assistant", "user"]);
  assert.equal(history[0].content, "b");
});
