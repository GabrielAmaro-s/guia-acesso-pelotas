<script setup>
import { computed, ref } from "vue";
import ubsData from "../data/ubsData.json";

const unidades = [...ubsData].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
const searchQuery = ref("");

const filteredUnidades = computed(() => {
  const query = normalizeSearchText(searchQuery.value);

  if (!query) {
    return unidades;
  }

  return unidades.filter((unidade) => {
    const searchableText = [
      unidade.name,
      unidade.address,
      unidade.phone,
      ...(unidade.hours || []),
      ...(unidade.turnos || [])
    ].join(" ");

    return normalizeSearchText(searchableText).includes(query);
  });
});

function normalizeSearchText(value) {
  return String(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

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

function phoneHref(phone) {
  const digits = phone.replace(/\D/g, "");

  if (!digits) {
    return "";
  }

  return `tel:${digits}`;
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

    <section class="ubs-search-section" aria-labelledby="ubs-busca-titulo">
      <div>
        <h3 id="ubs-busca-titulo">Buscar UBS</h3>
        <p>Pesquise por nome, endereço, telefone, horário ou tipo de atendimento.</p>
      </div>

      <label class="search-field">
        <span>Busca</span>
        <input
          v-model="searchQuery"
          type="search"
          placeholder="Ex.: Areal, farmácia, 3278..."
          autocomplete="off"
        />
      </label>

      <p class="search-count" aria-live="polite">
        {{ filteredUnidades.length }} de {{ unidades.length }} UBSs encontradas
      </p>
    </section>

    <section class="ubs-grid-section" aria-label="Lista de UBSs">
      <p v-if="!filteredUnidades.length" class="empty-results">
        Nenhuma UBS encontrada para essa busca.
      </p>

      <article v-for="unidade in filteredUnidades" :key="`${unidade.name}-${unidade.phone}`" class="ubs-card">
        <h3>{{ unidade.name }}</h3>

        <p><strong>Endereço:</strong> {{ unidade.address }}</p>
        <p>
          <strong>Telefone:</strong>
          <a class="phone-link" :href="phoneHref(unidade.phone)">
            {{ formattedPhone(unidade.phone) }}
          </a>
        </p>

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
