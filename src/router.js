import { createRouter, createWebHistory } from "vue-router";
import AjudaPresencialPage from "./pages/AjudaPresencialPage.vue";
import HomePage from "./pages/HomePage.vue";
import QuandoProcurarPage from "./pages/QuandoProcurarPage.vue";

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: "/",
      name: "home",
      component: HomePage
    },
    {
      path: "/ajuda-presencial",
      name: "ajuda-presencial",
      component: AjudaPresencialPage
    },
    {
      path: "/quando-procurar",
      name: "quando-procurar",
      component: QuandoProcurarPage
    },
    {
      // Endereços antigos continuam funcionando
      path: "/:caminho(prototipo|home-antiga)",
      redirect: "/"
    }
  ]
});

export default router;
