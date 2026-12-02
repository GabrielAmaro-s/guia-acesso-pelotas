import { defineConfig, loadEnv } from "vite";
import vue from "@vitejs/plugin-vue";
import { createGuideConversationHandler } from "./server/guideConversation.js";
import { createVaccineAssistantHandler } from "./server/vaccineAssistant.js";

export default defineConfig({
  plugins: [vue(), {
    name: "guide-chat-local-api",
    configureServer(server) {
      const getEnv = () => ({ ...loadEnv(server.config.mode, server.config.envDir, "OPENROUTER_"), ...process.env });
      const routes = {
        "/api/conversa": createGuideConversationHandler({ getEnv }),
        "/api/vacinas": createVaccineAssistantHandler({ getEnv })
      };
      server.middlewares.use((req, res, next) => {
        const handler = routes[req.url?.split("?")[0]];
        if (!handler) return next();
        handler(req, res).catch(() => {
          if (!res.headersSent) { res.statusCode = 500; res.setHeader("Content-Type", "application/json"); res.end('{"error":"Ajuda temporariamente indisponível."}'); }
          else res.end();
        });
      });
    }
  }]
});
