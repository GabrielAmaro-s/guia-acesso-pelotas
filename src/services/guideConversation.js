// Cliente da conversa: envia o histórico (só em memória, nesta visita) e lê a
// resposta em streaming (Server-Sent Events) do /api/conversa.

const MAX_HISTORY = 8;

export function buildHistory(messages) {
  const turns = messages
    .filter((m) => (m.role === "user" || m.role === "assistant") && !m.local && m.text?.trim())
    .map((m) => ({ role: m.role, content: m.text.trim() }))
    // Uma resposta que falhou não entra no histórico: fica só a pergunta mais recente.
    .reduce((acc, m) => {
      if (acc.length && acc.at(-1).role === m.role) acc[acc.length - 1] = m;
      else acc.push(m);
      return acc;
    }, [])
    .slice(-MAX_HISTORY);
  while (turns.length && turns[0].role !== "user") turns.shift();
  return turns;
}

export async function streamGuideReply(messages, { signal, onEvent }) {
  const response = await fetch("/api/conversa", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages: buildHistory(messages) }),
    signal
  });
  if (!response.ok || !response.body) throw new Error("conversation_unavailable");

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
