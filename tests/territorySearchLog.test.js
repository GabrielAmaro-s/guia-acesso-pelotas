import test from "node:test";
import assert from "node:assert/strict";

// localStorage mínimo para o teste
const store = new Map();
globalThis.window = { localStorage: {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k)
} };
const KEY = "guia-ubs-pelotas-search-issues";
const DAY = 24 * 60 * 60 * 1000;

const { logTerritorySearchIssue, getTerritorySearchLogs } = await import("../src/services/territorySearchLog.js");

test("não grava o endereço nem nada que o identifique", () => {
  store.clear();
  logTerritorySearchIssue({
    reason: "territory_not_found", query: "Rua General Osório, 500", geocodedAs: "Rua General Osório, 500, Centro",
    result: "Py Crespo", candidates: ["A", "B"], inputType: "address", confidence: "medium"
  });
  const raw = store.get(KEY);
  assert.equal(raw.includes("Osório"), false);
  assert.equal(raw.includes("Py Crespo"), false);
  const [log] = getTerritorySearchLogs();
  assert.equal(log.reason, "territory_not_found");
  assert.equal(log.inputType, "address");
  assert.equal("query" in log || "geocodedAs" in log || "result" in log || "candidates" in log, false);
});

test("apaga registros com mais de 7 dias", () => {
  store.clear();
  const now = Date.parse("2026-11-20T12:00:00Z");
  logTerritorySearchIssue({ reason: "velho" }, now - 8 * DAY);
  logTerritorySearchIssue({ reason: "novo" }, now - 1 * DAY);
  assert.deepEqual(getTerritorySearchLogs(now).map((l) => l.reason), ["novo"]);
});

test("limpa registros antigos que já tinham o endereço gravado", () => {
  store.clear();
  const now = Date.now();
  store.set(KEY, JSON.stringify([{ id: "1", createdAt: new Date(now).toISOString(), reason: "geocode_failed", query: "Rua X, 10" }]));
  const logs = getTerritorySearchLogs(now);
  assert.equal(logs[0].reason, "geocode_failed");
  assert.equal(store.get(KEY).includes("Rua X"), false);
});

test("sem registros, não deixa a chave vazia no navegador", () => {
  store.clear();
  store.set(KEY, JSON.stringify([{ id: "1", createdAt: "2020-01-01T00:00:00Z", reason: "x" }]));
  getTerritorySearchLogs();
  assert.equal(store.has(KEY), false);
});
