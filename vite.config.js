import { defineConfig, loadEnv } from "vite";
import vue from "@vitejs/plugin-vue";
import { createGuideChatHandler } from "./server/guideChat.js";

export default defineConfig({
  plugins: [vue(), {
    name: "guide-chat-local-api",
    configureServer(server) {
      const handler = createGuideChatHandler({
        getEnv: () => ({ ...loadEnv(server.config.mode, server.config.envDir, "OPENROUTER_"), ...process.env })
      });
      server.middlewares.use((req, res, next) => {
        if (req.url?.split("?")[0] !== "/api/chat") return next();
        handler(req, res).catch(() => {
          if (!res.headersSent) { res.statusCode = 500; res.setHeader("Content-Type", "application/json"); res.end('{"error":"Ajuda temporariamente indisponível."}'); }
          else res.end();
        });
      });
    }
  }]
});
