import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { hoursStatus, parseHours, formatTime } from "../src/services/ubsHours.js";

const tuesday = (h, m = 0) => new Date(2026, 10, 17, h, m);
const saturday = new Date(2026, 10, 21, 10, 0);

test("lê todos os formatos de horário cadastrados", () => {
  const ubs = JSON.parse(readFileSync("src/data/ubsData.json", "utf8"));
  const unreadable = ubs.filter((u) => !parseHours(u.hours).length).map((u) => u.name);
  assert.deepEqual(unreadable, []);
  assert.deepEqual(parseHours(["8h as 12h e 13h as 17h"]).map((r) => [r.start, r.end]), [[480, 720], [780, 1020]]);
  assert.deepEqual(parseHours(["07:30 às 11:30"]).map((r) => [r.start, r.end]), [[450, 690]]);
});

test("dentro e fora do horário em dia útil", () => {
  const hours = ["8h às 12h", "13h às 17h"];
  assert.deepEqual(hoursStatus(hours, tuesday(9)), { state: "open", until: 720, extended: false });
  assert.deepEqual(hoursStatus(hours, tuesday(12, 30)), { state: "closed", opensAt: 780 });
  assert.deepEqual(hoursStatus(hours, tuesday(18)), { state: "closed", opensAt: null });
});

test("UBAI conta como atendimento estendido até meia-noite", () => {
  const status = hoursStatus(["13h às 17h UBAI 18h às 00h"], tuesday(20));
  assert.equal(status.state, "open");
  assert.equal(status.extended, true);
  assert.equal(formatTime(status.until), "0h");
});

test("fim de semana não afirma nada (os dados não dizem os dias)", () => {
  assert.equal(hoursStatus(["8h às 12h"], saturday).state, "unknown");
});
