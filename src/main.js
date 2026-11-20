import { createApp } from "vue";
import { inject } from "@vercel/analytics";
import App from "./App.vue";
import router from "./router";
import { setupGoogleAnalytics } from "./services/analytics";
// Fontes servidas pelo próprio site (sem Google Fonts: mais rápido no 4G e sem rastrear visitantes)
import "@fontsource/source-sans-3/400.css";
import "@fontsource/source-sans-3/600.css";
import "@fontsource/source-sans-3/700.css";
import "@fontsource/manrope/500.css";
import "@fontsource/manrope/700.css";
import "@fontsource/manrope/800.css";
import "./assets/main.css";

inject();
setupGoogleAnalytics(router);

createApp(App).use(router).mount("#app");
