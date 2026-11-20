import { createGuideConversationHandler } from "../server/guideConversation.js";

// Função Node.js na Vercel com resposta em streaming (Server-Sent Events).
// OPENROUTER_API_KEY fica só no servidor.
export default createGuideConversationHandler();
