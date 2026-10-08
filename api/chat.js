import { createGuideChatHandler } from "../server/guideChat.js";

// Função Node.js na Vercel. OPENROUTER_API_KEY nunca é importada pelo cliente.
export default createGuideChatHandler();
