// Cliente do orientador de vacinas: envia o histórico e o perfil (memória da
// conversa, só no navegador) e lê os eventos em streaming do /api/vacinas.

export const MAX_HISTORY = 12;
export const SESSION_TOKEN_BUDGET = 20000;

export function buildHistory(messages) {
  const turns = messages
    .filter((m) => (m.role === "user" || m.role === "assistant") && !m.failed && m.text?.trim())
    .map((m) => ({ role: m.role, content: m.text.trim().slice(0, 2500) }))
    .reduce((acc, m) => {
      if (acc.length && acc.at(-1).role === m.role) acc[acc.length - 1] = m;
      else acc.push(m);
      return acc;
    }, [])
    .slice(-MAX_HISTORY);
  while (turns.length && turns[0].role !== "user") turns.shift();
  return turns;
}

export async function streamVaccineReply({ messages, perfil }, { signal, onEvent }) {
  const response = await fetch("/api/vacinas", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages: buildHistory(messages), perfil }),
    signal
  });
  if (response.status === 429) throw new Error("rate_limited");
  if (!response.ok || !response.body) throw new Error("unavailable");

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const blocks = buffer.split("\n\n");
    buffer = blocks.pop();
    for (const block of blocks) {
      const event = block.match(/^event: (.+)$/m)?.[1];
      const data = block.match(/^data: (.+)$/m)?.[1];
      if (event && data) onEvent(event, JSON.parse(data));
    }
  }
}
