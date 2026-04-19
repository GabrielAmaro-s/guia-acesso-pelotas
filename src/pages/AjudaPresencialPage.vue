<script setup>
import ubsData from "../data/ubsData.json";

const unidades = [...ubsData].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));

function formattedPhone(phone) {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 8) {
    return digits.replace(/(\d{4})(\d{4})/, "$1-$2");
  }
  if (digits.length === 9) {
    return digits.replace(/(\d{5})(\d{4})/, "$1-$2");
  }
  if (digits.length === 10) {
    return digits.replace(/(\d{2})(\d{4})(\d{4})/, "($1) $2-$3");
  }
  if (digits.length === 11) {
    return digits.replace(/(\d{2})(\d{5})(\d{4})/, "($1) $2-$3");
  }
  return phone;
}
</script>

<template>
  <main id="conteudo" class="help-page">
    <section class="help-header">
      <p class="help-kicker">Ajuda Presencial</p>
      <h2>Unidades Básicas de Saúde (UBSs) de Pelotas</h2>
      <p>
        Conteúdo organizado com base no documento oficial emitido pela Prefeitura de Pelotas, apresentando as UBSs com endereço, telefone, horário de
        funcionamento e tipo de atendimento.
      </p>
      <RouterLink class="support-link" to="/">Voltar para o guia inicial</RouterLink>
    </section>

    <section class="ubs-grid-section" aria-label="Lista de UBSs">
      <article v-for="unidade in unidades" :key="`${unidade.name}-${unidade.phone}`" class="ubs-card">
        <h3>{{ unidade.name }}</h3>

        <p><strong>Endereço:</strong> {{ unidade.address }}</p>
        <p><strong>Telefone:</strong> {{ formattedPhone(unidade.phone) }}</p>

        <div v-if="unidade.hours?.length">
          <p class="card-subtitle"><strong>Horário:</strong></p>
          <ul>
            <li v-for="hour in unidade.hours" :key="hour">{{ hour }}</li>
          </ul>
        </div>

        <div v-if="unidade.turnos?.length">
          <p class="card-subtitle"><strong>Turno e atendimento:</strong></p>
          <ul>
            <li v-for="turno in unidade.turnos" :key="turno">{{ turno }}</li>
          </ul>
        </div>
      </article>
    </section>
  </main>
</template>
