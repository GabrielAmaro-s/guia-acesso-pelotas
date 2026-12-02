import { createVaccineAssistantHandler } from "../server/vaccineAssistant.js";

// Função Node.js na Vercel: orientador de vacinas com resposta em streaming (SSE).
// OPENROUTER_API_KEY fica só no servidor.
export default createVaccineAssistantHandler();
