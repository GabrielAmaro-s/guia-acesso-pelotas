import { createRouter, createWebHistory } from "vue-router";
import AjudaPresencialPage from "./pages/AjudaPresencialPage.vue";
import HomePage from "./pages/HomePage.vue";
import QuandoProcurarPage from "./pages/QuandoProcurarPage.vue";

// Página do orientador de vacinas: carrega só quando aberta.
const VacinasPage = () => import("./pages/VacinasPage.vue");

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
      path: "/vacinas",
      name: "vacinas",
      component: VacinasPage
    },
    {
      // Endereços antigos continuam funcionando
      path: "/:caminho(prototipo|home-antiga)",
      redirect: "/"
    }
  ]
});

export default router;
