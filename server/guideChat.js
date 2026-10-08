import { chatbotTopics } from "../src/data/chatbotTopics.js";

const MAX_BODY_BYTES = 256;
const MAX_ANSWER_LENGTH = 700;
const FALLBACK_MESSAGE = "A explicação com IA não está disponível agora. Você pode continuar usando as orientações do guia.";
const SYSTEM_PROMPT = `Você explica como navegar no Guia de Acesso à Saúde de Pelotas.
Use SOMENTE os fatos fornecidos no conteúdo aprovado. Reescreva a explicação em português brasileiro,
com até 3 frases curtas, palavras simples e tom acolhedor. Não acrescente fatos, horários, prazos,
estoques, serviços, contatos ou capacidades de consulta. O guia é apenas uma ponte para canais oficiais.
NUNCA peça documentos, identificadores, dados pessoais, senhas, códigos, arquivos, imagens ou cadastro.
Não mencione esses itens na resposta; o aviso de privacidade já é exibido na interface.
Não avalie sintomas nem dê diagnósticos, tratamentos ou orientações clínicas.
Explique apenas o caminho. Não repita avisos sobre os limites do assistente.
Não crie links, números, perguntas adicionais, listas, HTML ou Markdown.
Não prometa consultar, agendar, recuperar acesso ou enviar mensagens em nome da pessoa.
Responda somente um objeto JSON com a propriedade "answer" contendo a explicação.`;

function send(res, status, payload) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.end(JSON.stringify(payload));
}

function fallback(res, topic, reason) {
  send(res, 200, { source: "guide", answer: topic.answer, message: FALLBACK_MESSAGE, reason });
}

async function readBody(req) {
  if (req.body !== undefined) {
    const raw = typeof req.body === "string" ? req.body : JSON.stringify(req.body);
    if (Buffer.byteLength(raw) > MAX_BODY_BYTES) throw new Error("body_too_large");
    return JSON.parse(raw);
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += Buffer.byteLength(chunk);
    if (size > MAX_BODY_BYTES) throw new Error("body_too_large");
    chunks.push(Buffer.from(chunk));
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

export function isSafeExplanation(answer) {
  if (typeof answer !== "string" || answer.trim().length < 20 || answer.length > MAX_ANSWER_LENGTH) return false;
  // Defesa adicional: não é um verificador semântico de fatos. Os links e passos
  // continuam fixos no conteúdo aprovado, independentemente da resposta do modelo.
  return !/(?:https?:|www\.|[<>?\d]|\[[^\]]*\]|\b(?:cpf|rg|cns|senha|documentos?|identidade|cadastro|comprovante|passaporte|carteirinha|diagn[oó]sticos?|sintomas?|tratamentos?|dosagem|dose|mg|receita)\b|documenta[cç][aã]o|identifica[cç][aã]o|certid[aã]o|cart[aã]o|c[oó]digo|nome completo|seu\s+endere[cç]o|e-?mail|envi(?:e|ar)|informe|forne[cç]a|anexe|compartilhe|digite|preencha|me diga|seu telefone)/iu.test(answer);
}

export function createGuideChatHandler({ getEnv = () => process.env, fetchImpl = globalThis.fetch, timeoutMs = 20000, now = Date.now } = {}) {
  // Limite local por instância, sem identificar ou armazenar dados dos usuários.
  // O limite global do OpenRouter e controles da hospedagem continuam necessários.
  let windowStart = now();
  let callsInWindow = 0;
  let activeCalls = 0;

  return async function guideChat(req, res) {
    if (req.method !== "POST") {
      res.setHeader("Allow", "POST");
      send(res, 405, { error: "Use uma pergunta disponível no guia." });
      return;
    }
    if (!/^application\/json(?:\s*;|$)/i.test(req.headers["content-type"] || "")) {
      send(res, 415, { error: "Formato não aceito." });
      return;
    }
    // Não habilita CORS. Chamadas de navegadores devem vir do próprio site.
    if (req.headers.origin) {
      try {
        if (new URL(req.headers.origin).host !== req.headers.host) throw new Error("foreign_origin");
      } catch {
        send(res, 403, { error: "Abra a ajuda pelo próprio guia." });
        return;
      }
    }
    let body;
    try { body = await readBody(req); }
    catch (error) {
      send(res, error.message === "body_too_large" ? 413 : 400, { error: "Escolha uma pergunta disponível no guia." });
      return;
    }
    // Recusa campos extras, mensagens, histórico, arquivos e instruções do cliente.
    if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).length !== 1 || typeof body.topicId !== "string") {
      send(res, 400, { error: "Escolha uma pergunta disponível no guia." });
      return;
    }
    const topic = chatbotTopics.find((item) => item.id === body.topicId);
    if (!topic) { send(res, 400, { error: "Pergunta não disponível." }); return; }

    const env = getEnv();
    if (!env.OPENROUTER_API_KEY?.trim()) { fallback(res, topic, "not_configured"); return; }
    const model = env.OPENROUTER_MODEL?.trim() || "apodex/apodex-1.1-mini:free";
    // Não permite que uma configuração incorreta use um modelo pago.
    if (model !== "openrouter/free" && !model.endsWith(":free")) { fallback(res, topic, "invalid_model"); return; }
    if (now() - windowStart >= 60000) { windowStart = now(); callsInWindow = 0; }
    if (callsInWindow >= 10 || activeCalls >= 2) { fallback(res, topic, "busy"); return; }
    callsInWindow += 1;
    activeCalls += 1;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    const disconnect = () => { if (!res.writableEnded) controller.abort(); };
    res.once("close", disconnect);
    try {
      const response = await fetchImpl("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${env.OPENROUTER_API_KEY}`, "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: JSON.stringify({ question: topic.question, approvedAnswer: topic.aiContext || topic.answer, approvedSteps: topic.steps }) }
          ],
          max_tokens: 700,
          reasoning: { effort: "none", exclude: true },
          temperature: 0.2,
          provider: { data_collection: "deny", require_parameters: true, max_price: { prompt: 0, completion: 0 } },
          // O endpoint gratuito do Apodex aceita JSON, mas rejeita json_schema,
          // apesar do catálogo anunciar structured_outputs. Validação local igual.
          response_format: model === "apodex/apodex-1.1-mini:free" ? { type: "json_object" } : {
            type: "json_schema",
            json_schema: { name: "guide_explanation", strict: true, schema: {
              type: "object", properties: { answer: { type: "string" } }, required: ["answer"], additionalProperties: false
            } }
          }
        })
      });
      if (!response.ok) { fallback(res, topic, response.status === 429 ? "rate_limited" : "provider_unavailable"); return; }
      const data = await response.json();
      // O provedor também pode devolver um erro dentro de uma resposta HTTP 200.
      if (data.error || !Array.isArray(data.choices) || !data.choices.length) {
        fallback(res, topic, data.error?.code === 429 ? "rate_limited" : "provider_unavailable"); return;
      }
      const choice = data.choices?.[0];
      if (choice?.finish_reason !== "stop") { fallback(res, topic, "invalid_response"); return; }
      const parsed = JSON.parse(choice.message?.content);
      if (!parsed || Object.keys(parsed).length !== 1 || !isSafeExplanation(parsed.answer)) {
        fallback(res, topic, "invalid_response"); return;
      }
      send(res, 200, { source: "ai", answer: parsed.answer.trim() });
    } catch {
      // Nunca devolve ou registra erros brutos do provedor (podem conter segredos).
      fallback(res, topic, controller.signal.aborted ? "timeout" : "provider_unavailable");
    } finally {
      clearTimeout(timeout);
      res.off("close", disconnect);
      activeCalls -= 1;
    }
  };
}
