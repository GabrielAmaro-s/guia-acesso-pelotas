import { createApp } from "vue";
import App from "./App.vue";
import router from "./router";
import { setupGoogleAnalytics } from "./services/analytics";
import "./assets/main.css";

setupGoogleAnalytics(router);

createApp(App).use(router).mount("#app");
