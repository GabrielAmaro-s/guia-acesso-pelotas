import { createApp } from "vue";
import { inject } from "@vercel/analytics";
import App from "./App.vue";
import router from "./router";
import { setupGoogleAnalytics } from "./services/analytics";
import "./assets/main.css";

inject();
setupGoogleAnalytics(router);

createApp(App).use(router).mount("#app");
