import { CARE_PLACES, CHAT_TOPICS as chatbotTopics, CONTACTS, MANCHESTER, TASKS } from "../src/data/guideContent.js";
import ubsData from "../src/data/ubsData.json" with { type: "json" };

// Base de conhecimento da conversa: só conteúdo público e revisado do guia.
// Vai inteira no prompt de sistema (cerca de 3 mil tokens). Se crescer muito,
// trocar por busca dos trechos relevantes (RAG).

// Mesmo conteúdo das páginas (guideContent.js): o chat nunca diz algo diferente do site.
const careGuide = [
  ...CARE_PLACES.map((place) => [
    `${place.subtitle} (${place.title}): ${place.description}`,
    ...place.sections.map((section) => `${section.title}: ${section.items.join(" ")}`),
    place.note
  ].join(" ")),
  `Protocolo de Manchester no Pronto Socorro: ${MANCHESTER.map((m) => `${m.color} é ${m.title.toLowerCase()} (${m.description})`).join("; ")}.`,
  `Em emergência grave, ligue para o SAMU no ${CONTACTS.samu}.`,
  `Ouvidoria do SUS Pelotas: WhatsApp ${CONTACTS.ouvidoria.phone}, ${CONTACTS.ouvidoria.hours}.`
];

function topicBlock(topic) {
  const actions = [topic.action, topic.secondaryAction].filter(Boolean).map((a) => a.label).join("; ");
  return `- [${topic.id}] ${topic.question}\n  ${topic.aiContext || topic.answer}\n  Passos: ${topic.steps.join(" ")}\n  Botões que o site mostra: ${actions}`;
}

function ubsLine(ubs) {
  const hours = ubs.hours?.length ? ubs.hours.join(" / ") : "horário não informado";
  return `- ${ubs.name}: ${ubs.address}. Telefone ${ubs.phone || "não informado"}. Horário: ${hours}.`;
}

export const knowledgeBase = [
  "### PERGUNTAS DO GUIA (id entre colchetes)",
  ...chatbotTopics.map(topicBlock),
  "",
  "### CAMINHOS DO GUIA",
  ...TASKS.filter((t) => t.steps).map((t) => `- ${t.title}: ${t.intro} Passos: ${t.steps.join(" ")}${t.tip ? ` Dica: ${t.tip}` : ""}`),
  "",
  "### QUANDO PROCURAR UBS, UPA OU PRONTO SOCORRO",
  ...careGuide.map((line) => `- ${line}`),
  "",
  "### UBSs DE PELOTAS (nome, endereço, telefone, horário)",
  ...ubsData.map(ubsLine)
].join("\n");

export const topicIds = chatbotTopics.map((t) => t.id);

// Telefones que a IA pode citar: os da base, mais SAMU, CVV e Ouvidoria.
export const allowedPhoneDigits = new Set([
  ...ubsData.map((u) => (u.phone || "").replace(/\D/g, "")).filter(Boolean),
  CONTACTS.samu, CONTACTS.cvv, CONTACTS.ouvidoria.phone.replace(/\D/g, ""), `55${CONTACTS.ouvidoria.phone.replace(/\D/g, "")}`
]);

// Palavras-chave para sugerir botões quando o modelo não sugerir e para o modo sem IA.
const keywords = {
  encaminhamento: /encaminhament|gercon|especialista|regula[cç]/i,
  medicamentos: /medicament|rem[eé]dio|farm[aá]cia/i,
  ubs: /\bubs\b|postinho|posto de sa[uú]de|unidade b[aá]sica|minha unidade/i,
  acesso: /\bacess|login|senha|n[aã]o consigo entrar|n[aã]o consegui entrar/i,
  ouvidoria: /ouvidoria|reclama|den[uú]ncia|elogi/i,
  atendimento: /\bupa\b|pronto[- ]socorro|\bps\b|emerg[eê]ncia|urg[eê]ncia|quando procurar|onde ir|aonde ir/i
};

export function matchTopics(text, limit = 2) {
  return Object.entries(keywords).filter(([, re]) => re.test(text)).map(([id]) => id).slice(0, limit);
}
