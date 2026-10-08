import { chatbotTopics } from "../data/chatbotTopics.js";

// Somente explicações públicas aprovadas pela API, em memória nesta visita.
// Não salva escolhas, documentos ou dados pessoais no armazenamento do navegador.
const explanations = new Map();
const knownTopics = new Set(chatbotTopics.map((topic) => topic.id));

export function explanationUnavailableNotice(reason) {
  const notices = {
    busy: "Muitas explicações foram pedidas agora. Aguarde um minuto e tente novamente.",
    rate_limited: "O serviço de IA atingiu um limite de uso. Tente novamente mais tarde.",
    timeout: "A IA demorou para responder. Você pode tentar novamente.",
    invalid_response: "A nova explicação não passou pela revisão automática. Você pode tentar novamente."
  };
  return `${notices[reason] || "A IA está indisponível nesta tentativa. Tente novamente mais tarde."} As orientações do guia continuam abaixo.`;
}

export async function requestGuideExplanation(topicId, signal) {
  if (!knownTopics.has(topicId)) throw new Error("invalid_topic");
  signal?.throwIfAborted();
  if (explanations.has(topicId)) return { ...explanations.get(topicId) };
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ topicId }),
    signal
  });
  if (!response.ok) throw new Error("explanation_unavailable");
  const result = await response.json();
  if (!["ai", "guide"].includes(result.source) || typeof result.answer !== "string" || result.answer.length > 700) {
    throw new Error("invalid_explanation");
  }
  // Falhas nunca ficam no cache: uma nova tentativa pode funcionar.
  if (result.source === "ai") explanations.set(topicId, { source: "ai", answer: result.answer });
  return result;
}
