<script setup>
const siteName = "Guia de Acesso à Saúde de Pelotas";
const logoSrc = "/images/logo-site.png";
</script>

<template>
  <header class="site-header">
    <div class="brand-wrap">
      <img class="brand-logo" :src="logoSrc" alt="Logo do site" />
      <div class="brand-copy">
        <p class="brand-label">Saúde Digital de Pelotas</p>
        <h1>{{ siteName }}</h1>
        <p class="brand-description">
          Portal de orientação para as principais plataformas de saúde de Pelotas.
        </p>
      </div>
    </div>

    <nav class="top-nav" aria-label="Navegação principal">
      <RouterLink to="/">Início</RouterLink>
      <RouterLink to="/quando-procurar">Quando procurar</RouterLink>
      <RouterLink to="/ajuda-presencial">Ajuda presencial</RouterLink>
    </nav>
  </header>
</template>
