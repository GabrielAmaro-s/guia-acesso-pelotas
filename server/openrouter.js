// Cliente mínimo do OpenRouter usado pelo orientador de vacinas.
// - Só modelos gratuitos (":free" ou "openrouter/free").
// - Tenta o próximo modelo da lista se um estiver fora do ar ou no limite.
// - Devolve o uso de tokens informado pelo provedor.

const ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";
const DEFAULT_MODEL = "openrouter/free";

export const isFreeModel = (m) => m === "openrouter/free" || m.endsWith(":free");

export function modelList(env) {
  const list = [env.OPENROUTER_MODEL, ...(env.OPENROUTER_FALLBACK_MODELS || "").split(","), DEFAULT_MODEL]
    .map((m) => (m || "").trim()).filter(Boolean).filter(isFreeModel);
  return [...new Set(list)];
}

export class ProviderError extends Error {
  constructor(message, { status, retryable = true } = {}) { super(message); this.status = status; this.retryable = retryable; }
}

const emptyUsage = () => ({ prompt_tokens: 0, completion_tokens: 0 });

export function addUsage(a, b) {
  return { prompt_tokens: (a?.prompt_tokens || 0) + (b?.prompt_tokens || 0), completion_tokens: (a?.completion_tokens || 0) + (b?.completion_tokens || 0) };
}

function bodyFor(model, messages, { maxTokens, temperature, stream }) {
  return JSON.stringify({
    model, messages, stream, max_tokens: maxTokens, temperature,
    usage: { include: true },
    reasoning: { effort: "none", exclude: true },
    provider: { data_collection: "deny", max_price: { prompt: 0, completion: 0 } }
  });
}

async function post({ env, fetchImpl, model, messages, options, signal }) {
  const response = await fetchImpl(ENDPOINT, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.OPENROUTER_API_KEY}`, "Content-Type": "application/json", "X-Title": "Guia de Acesso a Saude de Pelotas - Vacinas" },
    body: bodyFor(model, messages, options),
    signal
  });
  if (!response.ok || !response.body) {
    const detail = await response.text().catch(() => "");
    throw new ProviderError(`HTTP ${response.status} ${detail.slice(0, 200)}`, { status: response.status, retryable: response.status === 429 || response.status >= 500 || response.status === 404 });
  }
  return response;
}

// Chama cada modelo da lista até um responder. `run` recebe a resposta HTTP.
async function withFallback({ env, fetchImpl, messages, options, signal, run, onModelError }) {
  const models = modelList(env);
  let lastError = new ProviderError("no_model");
  for (const model of models) {
    try {
      const response = await post({ env, fetchImpl, model, messages, options, signal });
      return { ...(await run(response)), model };
    } catch (error) {
      if (signal?.aborted) throw error;
      lastError = error;
      onModelError?.(model, error);
      if (error.retryable === false || error.partial) throw error;
    }
  }
  throw lastError;
}

// Resposta completa (sem streaming): usada na classificação em JSON.
export function complete({ env, fetchImpl = globalThis.fetch, messages, maxTokens = 300, temperature = 0, signal, onModelError }) {
  return withFallback({
    env, fetchImpl, messages, signal, onModelError,
    options: { maxTokens, temperature, stream: false },
    run: async (response) => {
      const json = await response.json();
      if (json.error) throw new ProviderError(`provider_error: ${json.error.message || ""}`, { status: json.error.code });
      const text = json.choices?.[0]?.message?.content;
      if (typeof text !== "string" || !text.trim()) throw new ProviderError("empty_reply");
      return { text, usage: { ...emptyUsage(), ...json.usage } };
    }
  });
}

// Resposta em streaming: onDelta recebe cada pedaço de texto.
export function stream({ env, fetchImpl = globalThis.fetch, messages, maxTokens = 500, temperature = 0.2, signal, onDelta, onModelError }) {
  return withFallback({
    env, fetchImpl, messages, signal, onModelError,
    options: { maxTokens, temperature, stream: true },
    run: async (response) => {
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let text = "";
      let usage = emptyUsage();
      let finish = null;
      const handle = (payload) => {
        const json = JSON.parse(payload);
        if (json.error) throw Object.assign(new ProviderError(`provider_error: ${json.error.message || ""}`, { status: json.error.code }), { partial: text.length > 0 });
        if (json.usage) usage = { ...usage, ...json.usage };
        const choice = json.choices?.[0];
        if (choice?.delta?.content) { text += choice.delta.content; onDelta(choice.delta.content); }
        if (choice?.finish_reason) finish = choice.finish_reason;
      };
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop();
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const payload = line.slice(6).trim();
          if (payload === "[DONE]") return { text, usage, finish };
          handle(payload);
        }
      }
      if (!text) throw new ProviderError("empty_reply");
      return { text, usage, finish };
    }
  });
}
