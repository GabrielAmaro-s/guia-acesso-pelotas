import { createRouter, createWebHistory } from "vue-router";
import AjudaPresencialPage from "./pages/AjudaPresencialPage.vue";
import HomePage from "./pages/HomePage.vue";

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
    }
  ]
});

export default router;
