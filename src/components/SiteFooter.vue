<script setup>
const siteName = "Guia de Acesso à Saúde de Pelotas";
const portalUrl = "https://www.pelotas.com.br/saude";
const currentYear = new Date().getFullYear();
</script>

<template>
  <footer class="footer">
    <div class="footer-grid">
      <div>
        <p class="footer-title">{{ siteName }}</p>
        <p>Guia informativo para apoio ao acesso digital à população da cidade de Pelotas.</p>
      </div>
      <div>
        <p class="footer-title">Acesso oficial</p>
        <a :href="portalUrl" target="_blank" rel="noopener noreferrer">Saúde · Prefeitura de Pelotas</a>
      </div>
      <div>
        <p class="footer-title">Observação</p>
        <p>Este site não realiza login e nunca solicita documentos, senhas ou códigos de acesso. Ele orienta o acesso aos canais oficiais de saúde.</p>
      </div>
    </div>
    <p class="footer-copy">{{ siteName }} • {{ currentYear }}</p>
    <p class="footer-signature">Desenvolvido por: Gabriel Amaro</p>
  </footer>
</template>
