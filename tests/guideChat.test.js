import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createGuideChatHandler, isSafeExplanation } from "../server/guideChat.js";

const approvedExplanation = "Você pode acompanhar seu encaminhamento no Gercon oficial. Abra o portal pelo botão abaixo e siga as orientações de lá. Se precisar de ajuda, procure sua UBS.";

test("permite consultar endereço público da UBS sem pedir endereço do usuário", () => {
  assert.equal(isSafeExplanation("Veja os endereços das unidades na lista de UBSs do guia."), true);
  assert.equal(isSafeExplanation("Para continuar, precisamos do seu endereço."), false);
  assert.equal(isSafeExplanation("Qual unidade você procura?"), false);
});
const modelResponse = (answer = approvedExplanation, finishReason = "stop") => new Response(JSON.stringify({
  choices: [{ finish_reason: finishReason, message: { content: JSON.stringify({ answer }) } }]
}), { headers: { "Content-Type": "application/json" } });

async function setup(t, options = {}) {
  const server = createServer(createGuideChatHandler(options));
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); }));
  const url = `http://127.0.0.1:${server.address().port}/api/chat`;
  return async (body = { topicId: "encaminhamento" }, extra = {}) => {
    const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), ...extra });
    return { status: response.status, body: await response.json(), headers: response.headers };
  };
}

test("sem chave mantém a orientação local sem chamar provedor", async (t) => {
  const post = await setup(t, { getEnv: () => ({}), fetchImpl: () => assert.fail("não pode chamar provedor") });
  const result = await post();
  assert.equal(result.status, 200);
  assert.equal(result.body.source, "guide");
  assert.equal(result.body.reason, "not_configured");
  assert.equal(result.headers.get("cache-control"), "no-store");
});

test("aceita apenas IDs conhecidos e recusa dados extras sem enviá-los", async (t) => {
  const post = await setup(t, { fetchImpl: () => assert.fail("entrada inválida não pode chegar ao provedor") });
  for (const body of [null, [], { topicId: "desconhecido" }, { topicId: "encaminhamento", message: "dado pessoal fictício" }, { messages: [] }, { topicId: 42 }]) {
    assert.equal((await post(body)).status, 400);
  }
  assert.equal((await post({ topicId: "x".repeat(300) })).status, 413);
  assert.equal((await post({}, { body: "{json inválido" })).status, 400);
  assert.equal((await post({}, { headers: { "Content-Type": "text/plain" } })).status, 415);
  assert.equal((await post({}, { headers: { "Content-Type": "application/json", Origin: "https://outro-site.example" } })).status, 403);
  assert.equal((await post({}, { method: "GET", body: undefined })).status, 405);
});

test("chama OpenRouter com chave só no servidor, conteúdo aprovado e modelo gratuito", async (t) => {
  const post = await setup(t, {
    getEnv: () => ({ OPENROUTER_API_KEY: "fake-test-key" }),
    fetchImpl: async (url, options) => {
      assert.equal(url, "https://openrouter.ai/api/v1/chat/completions");
      assert.equal(options.headers.Authorization, "Bearer fake-test-key");
      const payload = JSON.parse(options.body);
      assert.equal(payload.model, "apodex/apodex-1.1-mini:free");
      assert.deepEqual(payload.reasoning, { effort: "none", exclude: true });
      assert.equal(payload.messages.length, 2);
      assert.match(payload.messages[0].content, /NUNCA peça documentos/);
      assert.deepEqual(Object.keys(JSON.parse(payload.messages[1].content)), ["question", "approvedAnswer", "approvedSteps"]);
      assert.equal(payload.provider.data_collection, "deny");
      assert.deepEqual(payload.provider.max_price, { prompt: 0, completion: 0 });
      assert.deepEqual(payload.response_format, { type: "json_object" });
      return modelResponse();
    }
  });
  const result = await post();
  assert.deepEqual(result.body, { source: "ai", answer: approvedExplanation });
  assert.ok(!JSON.stringify(result.body).includes("fake-test-key"));
});

test("mantém JSON Schema para o modelo Dots alternativo", async (t) => {
  const post = await setup(t, {
    getEnv: () => ({ OPENROUTER_API_KEY: "fake-test-key", OPENROUTER_MODEL: "dots-studio/dots-3-note-preview:free" }),
    fetchImpl: async (_, options) => {
      const payload = JSON.parse(options.body);
      assert.equal(payload.response_format.type, "json_schema");
      assert.equal(payload.response_format.json_schema.strict, true);
      return modelResponse();
    }
  });
  assert.equal((await post()).body.source, "ai");
});

test("JSON do Apodex continua recusando campos extras", async (t) => {
  const post = await setup(t, {
    getEnv: () => ({ OPENROUTER_API_KEY: "fake-test-key" }),
    fetchImpl: async () => Response.json({ choices: [{ finish_reason: "stop", message: {
      content: JSON.stringify({ answer: approvedExplanation, extra: "campo inesperado" })
    } }] })
  });
  assert.equal((await post()).body.reason, "invalid_response");
});

test("recusa configuração de modelo pago sem chamar provedor", async (t) => {
  const post = await setup(t, { getEnv: () => ({ OPENROUTER_API_KEY: "fake-test-key", OPENROUTER_MODEL: "modelo/pago" }), fetchImpl: () => assert.fail("modelo pago recusado") });
  assert.equal((await post()).body.reason, "invalid_model");
});

test("falhas do provedor não expõem erros ou chave e preservam o guia", async (t) => {
  for (const fetchImpl of [
    async () => new Response("fake-test-key", { status: 429 }),
    async () => { throw new Error("Bearer fake-test-key"); },
    async () => new Response("resposta inválida")
  ]) {
    const post = await setup(t, { getEnv: () => ({ OPENROUTER_API_KEY: "fake-test-key" }), fetchImpl });
    const result = await post();
    assert.equal(result.body.source, "guide");
    assert.ok(!JSON.stringify(result.body).includes("fake-test-key"));
  }
});

test("recusa pedido de documentos, HTML, contatos, orientação clínica e resposta cortada", async (t) => {
  const unsafe = ["Envie seu CPF para consultar o encaminhamento.", "Informe seu nome completo e senha para começar.", "<script>alert('teste')</script>", "Acesse https://site-inventado.example para começar.", "Tome uma dose de medicamento para tratar sintomas.", "Ligue para o número inventado 12345.", "a".repeat(701)];
  for (const answer of unsafe) {
    const post = await setup(t, { getEnv: () => ({ OPENROUTER_API_KEY: "fake-test-key" }), fetchImpl: async () => modelResponse(answer) });
    assert.equal((await post()).body.source, "guide");
  }
  const post = await setup(t, { getEnv: () => ({ OPENROUTER_API_KEY: "fake-test-key" }), fetchImpl: async () => modelResponse(approvedExplanation, "length") });
  assert.equal((await post()).body.reason, "invalid_response");
});

test("timeout retorna alternativa local", async (t) => {
  const post = await setup(t, {
    getEnv: () => ({ OPENROUTER_API_KEY: "fake-test-key" }), timeoutMs: 10,
    fetchImpl: (_, { signal }) => new Promise((_, reject) => signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true }))
  });
  assert.equal((await post()).body.reason, "timeout");
});

test("distingue limite do provedor de indisponibilidade sem expor erro bruto", async (t) => {
  const post = await setup(t, {
    getEnv: () => ({ OPENROUTER_API_KEY: "fake-test-key" }),
    fetchImpl: async () => new Response("Bearer fake-test-key", { status: 429 })
  });
  const result = await post();
  assert.equal(result.body.reason, "rate_limited");
  assert.equal(result.body.source, "guide");
  assert.ok(!JSON.stringify(result.body).includes("fake-test-key"));
});

test("trata erros do provedor dentro de HTTP 200 como indisponibilidade", async (t) => {
  for (const [payload, reason] of [
    [{ error: { code: 429, message: "fake-test-key" } }, "rate_limited"],
    [{ error: { code: 503, message: "fake-test-key" } }, "provider_unavailable"],
    [{ choices: [] }, "provider_unavailable"]
  ]) {
    const post = await setup(t, {
      getEnv: () => ({ OPENROUTER_API_KEY: "fake-test-key" }),
      fetchImpl: async () => Response.json(payload)
    });
    const result = await post();
    assert.equal(result.body.reason, reason);
    assert.ok(!JSON.stringify(result.body).includes("fake-test-key"));
  }
});

test("limita chamadas por instância e libera nova janela", async (t) => {
  let clock = 0;
  let calls = 0;
  const post = await setup(t, {
    getEnv: () => ({ OPENROUTER_API_KEY: "fake-test-key" }), now: () => clock,
    fetchImpl: async () => { calls++; return modelResponse(); }
  });
  for (let i = 0; i < 10; i++) assert.equal((await post()).body.source, "ai");
  assert.equal((await post()).body.reason, "busy");
  assert.equal(calls, 10);
  clock = 60000;
  assert.equal((await post()).body.source, "ai");
});
