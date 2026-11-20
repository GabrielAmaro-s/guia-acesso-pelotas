import test from "node:test";
import assert from "node:assert/strict";
import { CARE_PLACES, CHAT_TOPICS, CONTACTS, TASKS } from "../src/data/guideContent.js";
import { knowledgeBase } from "../server/guideKnowledge.js";

test("contatos aparecem iguais nas páginas, no chat e na base da IA", () => {
  const ouvidoriaTask = TASKS.find((t) => t.id === "ouvidoria");
  assert.equal(ouvidoriaTask.action.href, CONTACTS.ouvidoria.whatsappUrl);
  assert.ok(ouvidoriaTask.steps.some((s) => s.includes(CONTACTS.ouvidoria.phone)));
  assert.equal(CHAT_TOPICS.find((t) => t.id === "encaminhamento").action.href, CONTACTS.gercon);
  assert.ok(knowledgeBase.includes(CONTACTS.ouvidoria.phone));
  assert.ok(knowledgeBase.includes(CONTACTS.ouvidoria.hours));
});

test("'Saber onde ir agora' usa os mesmos lugares da página Quando procurar", () => {
  const places = TASKS.find((t) => t.id === "onde-ir").places;
  assert.deepEqual(places.map((p) => p.name), CARE_PLACES.map((p) => p.shortName));
  assert.equal(places.filter((p) => p.urgent).length, 1);
});

test("ids das perguntas do chat continuam os mesmos (a IA usa para sugerir botões)", () => {
  assert.deepEqual(CHAT_TOPICS.map((t) => t.id), ["encaminhamento", "medicamentos", "ubs", "acesso", "ouvidoria", "atendimento"]);
});
