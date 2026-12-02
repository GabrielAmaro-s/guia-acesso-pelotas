// Avalia a classificação do orientador de vacinas com frases de teste.
// Sempre mede o classificador local; com OPENROUTER_API_KEY, mede também a IA.
//   npm run eval:vacinas
import { readFileSync } from "node:fs";
import { classifyLocally, classifyMessage } from "../server/vaccineClassifier.js";

const cases = JSON.parse(readFileSync(new URL("../tests/fixtures/vaccine-eval.json", import.meta.url), "utf8"));

function compare(data, expected) {
  const got = {
    intencao: data.intencao,
    idade_total_meses: data.idade_anos === null && data.idade_meses === null ? null : (data.idade_anos ?? 0) * 12 + (data.idade_meses ?? 0),
    gestante: data.gestante, semanas_gestacao: data.semanas_gestacao, em_dia_ate_meses: data.em_dia_ate_meses,
    vacina_perguntada: data.vacina_perguntada, reacao_grave: data.reacao_grave,
    vacinas_tomadas: data.vacinas_tomadas.map((v) => v.vacina).sort(), vacinas_nao_tomadas: [...data.vacinas_nao_tomadas].sort()
  };
  const wrong = Object.entries(expected).filter(([k, v]) => JSON.stringify(Array.isArray(v) ? [...v].sort() : v) !== JSON.stringify(got[k]));
  return { intentOk: got.intencao === expected.intencao, fieldsOk: wrong.length === 0, wrong: wrong.map(([k, v]) => `${k}: esperado ${JSON.stringify(v)}, veio ${JSON.stringify(got[k])}`) };
}

async function run(label, classify) {
  let intent = 0, all = 0, tokens = 0;
  const fails = [];
  for (const c of cases) {
    const { data, usage, origin } = await classify(c.texto);
    tokens += (usage?.prompt_tokens || 0) + (usage?.completion_tokens || 0);
    const r = compare(data, c.esperado);
    intent += r.intentOk; all += r.fieldsOk;
    if (!r.fieldsOk) fails.push(`  - "${c.texto}"${origin ? ` [${origin}]` : ""}\n      ${r.wrong.join("\n      ")}`);
  }
  const pct = (n) => `${Math.round((n / cases.length) * 100)}%`;
  console.log(`\n${label}\n  intenção correta: ${intent}/${cases.length} (${pct(intent)})\n  todos os campos corretos: ${all}/${cases.length} (${pct(all)})${tokens ? `\n  tokens gastos: ${tokens}` : ""}`);
  if (fails.length) console.log(`  erros:\n${fails.join("\n")}`);
}

await run("Classificador local (palavras-chave)", async (t) => ({ data: classifyLocally(t) }));
if (process.env.OPENROUTER_API_KEY) {
  await run(`IA (${process.env.OPENROUTER_MODEL || "openrouter/free"})`, (t) => classifyMessage({ text: t, profile: null, env: process.env }));
} else {
  console.log("\nIA: defina OPENROUTER_API_KEY (ex.: node --env-file=.env.local) para avaliar o modelo também.");
}
