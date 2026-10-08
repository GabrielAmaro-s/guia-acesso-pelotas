import test from "node:test";
import assert from "node:assert/strict";

test("reutiliza apenas sucessos por pergunta e permite repetir falhas", async (t) => {
  const { requestGuideExplanation } = await import("../src/services/guideChat.js?cache-test");
  let calls = 0;
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  globalThis.fetch = async (url, options) => {
    calls++;
    assert.equal(url, "/api/chat");
    assert.deepEqual(Object.keys(JSON.parse(options.body)), ["topicId"]);
    return Response.json(calls === 1
      ? { source: "guide", answer: "Orientação original do guia.", reason: "rate_limited" }
      : { source: "ai", answer: "Abra o canal oficial pelo botão abaixo para acompanhar." });
  };
  assert.equal((await requestGuideExplanation("encaminhamento")).source, "guide");
  const success = await requestGuideExplanation("encaminhamento");
  assert.equal(success.source, "ai");
  success.answer = "alteração no objeto retornado";
  assert.equal((await requestGuideExplanation("encaminhamento")).answer, "Abra o canal oficial pelo botão abaixo para acompanhar.");
  assert.equal(calls, 2);
  await requestGuideExplanation("ubs");
  assert.equal(calls, 3);
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(requestGuideExplanation("encaminhamento", controller.signal), { name: "AbortError" });
  await assert.rejects(requestGuideExplanation("desconhecido"), /invalid_topic/);
  assert.equal(calls, 3);
});

test("explica motivos conhecidos e não exibe erro bruto desconhecido", async () => {
  const { explanationUnavailableNotice } = await import("../src/services/guideChat.js");
  assert.match(explanationUnavailableNotice("rate_limited"), /limite de uso/);
  assert.match(explanationUnavailableNotice("timeout"), /demorou/);
  assert.match(explanationUnavailableNotice("invalid_response"), /revisão automática/);
  assert.match(explanationUnavailableNotice("busy"), /um minuto/);
  assert.ok(!explanationUnavailableNotice("Bearer fake-test-key").includes("fake-test-key"));
});
