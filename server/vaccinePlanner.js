import { CHILD_SCHEDULE, vaccineById } from "../src/data/vaccineCalendar.js";

// Cálculo do que falta, feito por código a partir da base, nunca pela IA.
// A IA só recebe o resultado pronto para explicar em linguagem simples.

export const STATUS = {
  em_dia: "Em dia",
  pendente: "Pendente",
  verificar: "Conferir na caderneta",
  proxima: "Próxima",
  periodica: "Periódica",
  fora_da_idade: "Fora da idade"
};

export function ageLabel(months) {
  if (months === null || months === undefined) return "idade não informada";
  if (months < 1) return "recém-nascido";
  if (months < 24) return `${months} ${months === 1 ? "mês" : "meses"}`;
  const years = Math.floor(months / 12);
  const rest = months % 12;
  return rest && years < 10 ? `${years} anos e ${rest} ${rest === 1 ? "mês" : "meses"}` : `${years} anos`;
}

export function lifeStage(profile) {
  if (profile.gestante) return "gestante";
  const m = profile.idade_meses;
  if (m === null || m === undefined) return null;
  if (m < 120) return "crianca";
  if (m < 300) return "adolescente";
  if (m < 720) return "adulto";
  return "idoso";
}

// null = não disse nada; { doses: 0 } = disse que não tomou.
function informed(profile, id) {
  return profile.vacinas?.[id] ?? null;
}

const hasTaken = (profile, id) => Boolean(informed(profile, id) && informed(profile, id).doses !== 0);

// Quantas doses do calendário da criança já estão cobertas para a vacina.
function childDosesDone(profile, id, rows) {
  const info = informed(profile, id);
  const byAge = profile.em_dia_ate_meses ?? -1;
  const coveredByAge = rows.filter((r) => r.at <= byAge).length;
  const told = info ? (info.doses ?? null) : null;
  return { coveredByAge, told, toldWithoutCount: Boolean(info && info.doses === null) };
}

function childPlan(profile) {
  const age = profile.idade_meses;
  const items = [];
  const byVaccine = new Map();
  for (const row of CHILD_SCHEDULE) {
    if (!byVaccine.has(row.vaccine)) byVaccine.set(row.vaccine, []);
    byVaccine.get(row.vaccine).push(row);
  }
  for (const [id, rows] of byVaccine) {
    const due = rows.filter((r) => r.at <= age);
    const next = rows.find((r) => r.at > age);
    const { coveredByAge, told, toldWithoutCount } = childDosesDone(profile, id, rows);
    const done = Math.max(coveredByAge, told ?? 0);
    const base = { vaccine: id, name: vaccineById[id].name, chunk: `vac-${id}` };

    if (due.length) {
      const missing = due.slice(done);
      const stillOpen = missing.filter((r) => age <= r.until);
      const closed = missing.filter((r) => age > r.until);
      if (!missing.length) {
        items.push({ ...base, status: "em_dia", detail: `${due.length} de ${due.length} dose(s) prevista(s) até agora` });
      } else if (toldWithoutCount && !coveredByAge) {
        items.push({ ...base, status: "verificar", detail: `Você disse que tomou, mas sem a quantidade. Até agora estão previstas: ${due.map((r) => `${r.dose} (${ageLabel(r.at)})`).join(", ")}.` });
      } else if (stillOpen.length) {
        const knows = told !== null || profile.em_dia_ate_meses !== null;
        items.push({ ...base, status: knows ? "pendente" : "verificar",
          detail: `${knows ? "Falta" : "Prevista até agora"}: ${stillOpen.map((r) => `${r.dose} (prevista com ${ageLabel(r.at)})`).join(", ")}` });
      } else if (closed.length) {
        // Passou da idade de todas as doses que faltam.
        const knows = told !== null || profile.em_dia_ate_meses !== null;
        if (knows || id === "rotavirus") {
          items.push({ ...base, status: "fora_da_idade",
            detail: id === "rotavirus"
              ? "O prazo do rotavírus já passou; essa vacina não é mais aplicada nesta idade."
              : `Passou da idade desta vacina no calendário da criança (${closed.map((r) => r.dose).join(", ")}). A sala de vacina avalia o que fazer.` });
        }
      }
    }
    if (next && next.at - age <= 12 && next.at <= next.until) {
      items.push({ ...base, status: "proxima", detail: `${next.dose} com ${ageLabel(next.at)}`, at: next.at });
    }
  }
  if (age >= 6 && age < 72) {
        items.push({ vaccine: "influenza", name: vaccineById.influenza.name, chunk: "vac-influenza",
      status: hasTaken(profile, "influenza") ? "em_dia" : "periodica",
      detail: hasTaken(profile, "influenza") ? "Você informou que tomou nesta temporada." : "Todo ano. Na primeira vez são 2 doses com 30 dias de intervalo." });
  }
  return items;
}

const YEAR_WINDOW = 10;

function threeDoses(profile, id, label) {
  const info = informed(profile, id);
  if (!info) return { status: "verificar", detail: "3 doses. Se não sabe se completou, confira a caderneta." };
  if (info.doses === 0) return { status: "pendente", detail: `Você disse que não tomou. ${label} tem 3 doses.` };
  if (info.doses !== null && info.doses >= 3) return { status: "em_dia", detail: "3 doses informadas." };
  if (info.doses === null) return { status: "verificar", detail: `Você disse que tomou, mas sem a quantidade. São 3 doses.` };
  return { status: "pendente", detail: `Informou ${info.doses} de 3 doses. Falta${3 - info.doses > 1 ? "m" : ""} ${3 - info.doses}.` };
}

function dtItem(profile, currentYear) {
  const info = informed(profile, "dt");
  const base = { vaccine: "dt", name: vaccineById.dt.name, chunk: "vac-dt" };
  if (info?.ultima_dose_ano) {
    const gap = currentYear - info.ultima_dose_ano;
    return gap < YEAR_WINDOW
      ? { ...base, status: "em_dia", detail: `Última dose em ${info.ultima_dose_ano}; próximo reforço em ${info.ultima_dose_ano + YEAR_WINDOW}.` }
      : { ...base, status: "pendente", detail: `Última dose em ${info.ultima_dose_ano}, há ${gap} anos. O reforço é a cada 10 anos.` };
  }
  return { ...base, status: "verificar", detail: "3 doses e reforço a cada 10 anos. Se não lembra da última dose, confira a caderneta." };
}

function onceIfNever(profile, id, detailNever) {
  const info = informed(profile, id);
  const base = { vaccine: id, name: vaccineById[id].name, chunk: `vac-${id}` };
  if (!info) return { ...base, status: "verificar", detail: detailNever };
  return info.doses === 0 ? { ...base, status: "pendente", detail: `Você disse que não tomou. ${detailNever}` } : { ...base, status: "em_dia", detail: "Você informou que já tomou." };
}

function adolescentAdultPlan(profile, currentYear) {
  const age = profile.idade_meses;
  const years = Math.floor(age / 12);
  const items = [];
  items.push({ vaccine: "hepatite_b", name: vaccineById.hepatite_b.name, chunk: "vac-hepatite_b", ...threeDoses(profile, "hepatite_b", "Hepatite B") });
  items.push(dtItem(profile, currentYear));
  if (years < 60) items.push(onceIfNever(profile, "febre_amarela", "1 dose para quem nunca tomou (até 59 anos)."));
  if (years < 60) {
    const need = years < 30 ? 2 : 1;
    const info = informed(profile, "triplice_viral");
    const base = { vaccine: "triplice_viral", name: vaccineById.triplice_viral.name, chunk: "vac-triplice_viral" };
    if (!info) items.push({ ...base, status: "verificar", detail: `${need} dose(s) nesta idade. Confira a caderneta.` });
    else if (info.doses === 0) items.push({ ...base, status: "pendente", detail: `Você disse que não tomou: ${need} dose(s) nesta idade.` });
    else if (info.doses === null || info.doses >= need) items.push({ ...base, status: info.doses === null && need > 1 ? "verificar" : "em_dia", detail: info.doses === null && need > 1 ? `São ${need} doses nesta idade; confirme quantas tomou.` : "Informada." });
    else items.push({ ...base, status: "pendente", detail: `Informou ${info.doses} de ${need} doses.` });
  }
  if (years >= 9 && years <= 14) {
    items.push(onceIfNever(profile, "hpv", "Dose única até 14 anos, 11 meses e 29 dias."));
  } else if (years >= 15 && years <= 19 && !hasTaken(profile, "hpv")) {
    items.push({ vaccine: "hpv", name: vaccineById.hpv.name, chunk: "vac-hpv", status: "verificar", detail: "De 15 a 19 anos, só por estratégia de resgate do estado. Pergunte na UBS." });
  }
  if (years >= 10 && years <= 14) {
    const info = informed(profile, "dengue");
    const base = { vaccine: "dengue", name: vaccineById.dengue.name, chunk: "vac-dengue" };
    if (!info) items.push({ ...base, status: "verificar", detail: "2 doses com 3 meses de intervalo." });
    else if (info.doses === 0) items.push({ ...base, status: "pendente", detail: "Você disse que não tomou: são 2 doses com 3 meses de intervalo." });
    else if (info.doses !== null && info.doses < 2) items.push({ ...base, status: "pendente", detail: "Falta a 2ª dose (3 meses depois da 1ª)." });
    else items.push({ ...base, status: info.doses === null ? "verificar" : "em_dia", detail: info.doses === null ? "São 2 doses; confirme se tomou as duas." : "2 doses informadas." });
  }
  if (years >= 11 && years <= 14) items.push(onceIfNever(profile, "meningo_acwy", "1 dose dos 11 aos 14 anos."));
  if (years >= 60) {
    items.push({ vaccine: "influenza", name: vaccineById.influenza.name, chunk: "vac-influenza", status: hasTaken(profile, "influenza") ? "em_dia" : "periodica", detail: hasTaken(profile, "influenza") ? "Você informou que tomou nesta temporada." : "1 dose todo ano." });
    items.push({ vaccine: "covid", name: vaccineById.covid.name, chunk: "vac-covid", status: hasTaken(profile, "covid") ? "em_dia" : "periodica", detail: hasTaken(profile, "covid") ? "Você informou uma dose recente. O intervalo é de 6 meses." : "1 dose a cada 6 meses." });
    if (years >= 85) items.push(onceIfNever(profile, "pneumococica", "Pneumo 20: 1 dose para quem tem 85 anos ou mais."));
  }
  return items;
}

function pregnancyPlan(profile, currentYear) {
  const weeks = profile.semanas_gestacao;
  const items = [];
  items.push({ vaccine: "hepatite_b", name: vaccineById.hepatite_b.name, chunk: "vac-hepatite_b", ...threeDoses(profile, "hepatite_b", "Hepatite B") });
  const dt = dtItem(profile, currentYear);
  items.push({ ...dt, detail: `${dt.detail} Na gestação, a dTpa conta como uma das doses.` });
  items.push({ vaccine: "influenza", name: vaccineById.influenza.name, chunk: "vac-influenza", status: hasTaken(profile, "influenza") ? "em_dia" : "pendente", detail: hasTaken(profile, "influenza") ? "Informada nesta temporada." : "1 dose na temporada." });
  items.push({ vaccine: "covid", name: vaccineById.covid.name, chunk: "vac-covid", status: hasTaken(profile, "covid") ? "em_dia" : "pendente", detail: hasTaken(profile, "covid") ? "Informada nesta gestação." : "1 dose nesta gestação." });
  for (const [id, from] of [["dtpa", 20], ["vsr", 28]]) {
    const base = { vaccine: id, name: vaccineById[id].name, chunk: `vac-${id}` };
    if (hasTaken(profile, id)) items.push({ ...base, status: "em_dia", detail: "Informada nesta gestação." });
    else if (weeks === null || weeks === undefined) items.push({ ...base, status: "verificar", detail: `A partir da ${from}ª semana. Informe com quantas semanas está.` });
    else if (weeks >= from) items.push({ ...base, status: "pendente", detail: `Já pode tomar: está com ${weeks} semanas (a partir da ${from}ª).` });
    else items.push({ ...base, status: "proxima", detail: `A partir da ${from}ª semana (faltam ${from - weeks}).` });
  }
  return items;
}

const ORDER = ["pendente", "verificar", "periodica", "proxima", "fora_da_idade", "em_dia"];

// Recebe o perfil (memória da conversa) e devolve a situação calculada.
export function buildVaccinePlan(profile, { currentYear = new Date().getFullYear() } = {}) {
  const stage = lifeStage(profile);
  if (!stage) return null;
  let items;
  if (stage === "gestante") items = pregnancyPlan(profile, currentYear);
  else if (stage === "crianca") items = childPlan(profile);
  else items = adolescentAdultPlan(profile, currentYear);
  items.sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status) || (a.at ?? 0) - (b.at ?? 0));
  return { stage, ageLabel: stage === "gestante" ? (profile.semanas_gestacao ? `${profile.semanas_gestacao} semanas de gestação` : "gestante") : ageLabel(profile.idade_meses), items };
}

const STAGE_LABEL = { crianca: "criança", adolescente: "adolescente/jovem", adulto: "adulto", idoso: "pessoa idosa", gestante: "gestante" };

// Texto compacto do plano para o prompt (menos tokens que JSON).
export function planToPrompt(plan) {
  if (!plan) return "Sem dados suficientes para calcular.";
  const lines = plan.items.map((i) => `- [${i.chunk}] ${i.name}: ${STATUS[i.status].toUpperCase()}. ${i.detail}`);
  return [`Perfil: ${STAGE_LABEL[plan.stage]}, ${plan.ageLabel}.`, ...lines].join("\n");
}

// Resposta pronta, sem IA: usada no modo local e quando a resposta da IA é barrada.
export function planToText(plan) {
  if (!plan) return "";
  const pick = (s) => plan.items.filter((i) => i.status === s);
  const parts = [`Pelo Calendário Nacional de Vacinação, para ${STAGE_LABEL[plan.stage]} (${plan.ageLabel}):`];
  const groups = [["pendente", "Para colocar em dia"], ["verificar", "Para conferir na caderneta"], ["periodica", "Vacinas periódicas"], ["proxima", "Próximas"], ["fora_da_idade", "Fora da idade"]];
  for (const [s, title] of groups) {
    const list = pick(s);
    if (list.length) parts.push(`${title}:\n${list.slice(0, 6).map((i) => `- ${i.name}: ${i.detail}`).join("\n")}`);
  }
  if (plan.items.every((i) => i.status === "em_dia")) parts.push("Pelo que você contou, está tudo em dia.");
  parts.push("Leve a caderneta à sala de vacina da UBS: a equipe confere e aplica o que faltar.");
  return parts.join("\n\n");
}
