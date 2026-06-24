<script setup>
import { computed, ref } from "vue";
import ubsData from "../data/ubsData.json";
import { geocodePelotasAddress } from "../services/geocodePelotasAddress";
import { logTerritorySearchIssue } from "../services/territorySearchLog";
import {
  findUbsTerritoryByCoordinates,
  getTerritoryDistrictName,
  getTerritorySource,
  getTerritoryUbsDetails,
  getUbsDistrictsByName
} from "../services/ubsTerritoryLookup";

const ubsDistrictsByName = getUbsDistrictsByName();
const unidades = [...ubsData]
  .map((unidade) => ({
    ...unidade,
    districts: ubsDistrictsByName.get(unidade.name) || []
  }))
  .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));

const searchQuery = ref("");
const selectedDistrict = ref("");
const isUbsListExpanded = ref(false);
const ubsListPanel = ref(null);
const territoryQuery = ref("");
const territoryState = ref("idle");
const territoryError = ref("");
const territoryResult = ref(null);
const territorySource = getTerritorySource();
const officialMapUrl = territorySource.url;
const districtOptions = [
  ...new Set(unidades.flatMap((unidade) => (unidade.districts.length ? unidade.districts : ["Sem distrito vinculado"])))
].sort((a, b) => a.localeCompare(b, "pt-BR"));

const filteredUnidades = computed(() => {
  const query = normalizeSearchText(searchQuery.value);
  const district = selectedDistrict.value;

  return unidades.filter((unidade) => {
    const matchesDistrict =
      !district ||
      (district === "Sem distrito vinculado" ? !unidade.districts.length : unidade.districts.includes(district));
    const searchableText = [
      unidade.name,
      unidade.address,
      unidade.cep,
      unidade.phone,
      ...(unidade.districts || []),
      ...(unidade.hours || []),
      ...(unidade.turnos || [])
    ].join(" ");

    return matchesDistrict && (!query || normalizeSearchText(searchableText).includes(query));
  });
});

const localSearchableUnidades = unidades.map((unidade) => ({
  unidade,
  name: normalizeLooseSearchText(unidade.name),
  address: normalizeLooseSearchText(unidade.address),
  cep: normalizeLooseSearchText(unidade.cep)
}));

function normalizeSearchText(value) {
  return String(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function normalizeLooseSearchText(value) {
  return normalizeSearchText(value).replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
}

function looseFieldMatches(field, query) {
  return Boolean(field) && (field.includes(query) || query.includes(field));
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

async function searchTerritory() {
  territoryError.value = "";
  territoryResult.value = null;

  if (!territoryQuery.value.trim()) {
    territoryError.value = "Digite um endereço ou CEP em Pelotas.";
    territoryState.value = "idle";
    return;
  }

  territoryState.value = "loading";

  try {
    const localExactMatch = findUnidadeByExactLocalQuery(territoryQuery.value);

    if (localExactMatch) {
      territoryResult.value = {
        type: "localFallback",
        unidade: localExactMatch,
        message: "Encontramos uma UBS correspondente na lista do documento-base.",
        confidence: {
          level: "medium",
          label: "Confiança média",
          note: "Resultado encontrado por correspondência exata na lista local. Confirme o território quando for usar para contrarreferência."
        }
      };
      territoryState.value = "done";
      registerSearchIssue("local_exact_match", {
        result: localExactMatch.name,
        confidence: "medium"
      });
      return;
    }

    const location = await geocodePelotasAddress(territoryQuery.value);
    const territory = findUbsTerritoryByCoordinates(location);

    if (!territory) {
      territoryError.value = "Não encontramos uma UBS de referência para esse endereço. Confirme pelo mapa oficial ou com a SMS.";
      territoryState.value = "idle";
      registerSearchIssue("territory_not_found", {
        geocodedAs: location.label,
        inputType: location.inputType
      });
      return;
    }

    const unidade = getTerritoryUbsDetails(territory);
    const confidence = classifyTerritoryConfidence(location, territory);

    if (territory.status !== "active" || !unidade) {
      territoryResult.value = {
        type: "review",
        location,
        territory,
        confidence
      };
      territoryState.value = "done";
      registerSearchIssue("territory_review", {
        territory: territory.sourceName,
        status: territory.status,
        confidence: confidence.level,
        geocodedAs: location.label,
        inputType: location.inputType
      });
      return;
    }

    territoryResult.value = {
      type: "success",
      location,
      territory,
      unidade,
      confidence
    };
    territoryState.value = "done";

    if (confidence.level !== "high") {
      registerSearchIssue("low_confidence_result", {
        result: unidade.name,
        territory: territory.sourceName,
        confidence: confidence.level,
        geocodedAs: location.label,
        inputType: location.inputType,
        candidates: summarizeCandidateTerritories(location)
      });
    }
  } catch (error) {
    const unidade = findUnidadeByLocalQuery(territoryQuery.value);

    if (unidade) {
      territoryResult.value = {
        type: "localFallback",
        unidade,
        message: "Não foi possível localizar esse endereço no mapa, mas encontramos uma UBS correspondente na lista do documento-base.",
        confidence: {
          level: "medium",
          label: "Confiança média",
          note: "Resultado encontrado pela lista local após falha na geocodificação. Confirme no mapa oficial antes de contrarreferenciar."
        }
      };
      territoryState.value = "done";
      registerSearchIssue("geocode_failed_local_match", {
        result: unidade.name,
        confidence: "medium",
        error: error.message
      });
      return;
    }

    territoryError.value = error.message || "Não foi possível buscar esse endereço agora.";
    territoryState.value = "idle";
    registerSearchIssue("geocode_failed", {
      error: territoryError.value
    });
  }
}

function classifyTerritoryConfidence(location, territory) {
  if (territory.status !== "active") {
    return {
      level: "low",
      label: "Precisa de confirmação",
      note: "O território ainda não está liberado para resposta automática."
    };
  }

  const candidateTerritories = summarizeCandidateTerritories(location);
  const hasMultipleTerritories = candidateTerritories.length > 1;
  const isAddressWithoutNumber = location.inputType === "address" && !/\d/.test(territoryQuery.value);

  if (hasMultipleTerritories || isAddressWithoutNumber) {
    return {
      level: "medium",
      label: "Confiança média",
      note: "A busca pode envolver rua sem número, CEP amplo ou mais de um território possível. Confirme antes de usar para contrarreferência."
    };
  }

  return {
    level: "high",
    label: "Alta confiança",
    note: "Resultado calculado pelo território homologado."
  };
}

function summarizeCandidateTerritories(location) {
  const names = new Set();

  for (const candidate of location.candidates || []) {
    const territory = findUbsTerritoryByCoordinates(candidate);
    const name = territory?.match?.ubsDataName || territory?.sourceName;

    if (name) {
      names.add(name);
    }
  }

  return [...names].sort((a, b) => a.localeCompare(b, "pt-BR"));
}

function registerSearchIssue(reason, details = {}) {
  logTerritorySearchIssue({
    reason,
    query: territoryQuery.value.trim(),
    ...details
  });
}

function findUnidadeByLocalQuery(query) {
  const normalizedQuery = normalizeLooseSearchText(query);

  if (!normalizedQuery) {
    return null;
  }

  const exactAddressMatch = localSearchableUnidades.find(({ address, cep }) => address === normalizedQuery || cep === normalizedQuery);

  if (exactAddressMatch) {
    return exactAddressMatch.unidade;
  }

  const partialAddressMatch = localSearchableUnidades.find(
    ({ address, cep }) => looseFieldMatches(address, normalizedQuery) || looseFieldMatches(cep, normalizedQuery)
  );

  if (partialAddressMatch) {
    return partialAddressMatch.unidade;
  }

  const nameMatch = localSearchableUnidades.find(({ name }) => name.includes(normalizedQuery) || normalizedQuery.includes(name));

  return nameMatch?.unidade || null;
}

function findUnidadeByExactLocalQuery(query) {
  const normalizedQuery = normalizeLooseSearchText(query);

  if (!normalizedQuery) {
    return null;
  }

  const exactMatch = localSearchableUnidades.find(
    ({ name, address, cep }) => name === normalizedQuery || address === normalizedQuery || cep === normalizedQuery
  );

  return exactMatch?.unidade || null;
}

function clearTerritorySearch() {
  territoryQuery.value = "";
  territoryState.value = "idle";
  territoryError.value = "";
  territoryResult.value = null;
}

function toggleUbsList() {
  isUbsListExpanded.value = !isUbsListExpanded.value;
}

function openUbsList({ search = "", district = "" } = {}) {
  searchQuery.value = search;
  selectedDistrict.value = districtOptions.includes(district) ? district : "";
  isUbsListExpanded.value = true;

  requestAnimationFrame(() => {
    ubsListPanel.value?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
}

function showUbsInList(unidade) {
  openUbsList({
    search: unidade.name,
    district: unidade.districts?.[0] || ""
  });
}

function showTerritoryDistrictInList(territory) {
  openUbsList({
    district: getTerritoryDistrictName(territory)
  });
}

function canShowTerritoryDistrict(territory) {
  return districtOptions.includes(getTerritoryDistrictName(territory));
}
</script>

<template>
  <main id="conteudo" class="help-page">
    <section class="help-header">
      <p class="help-kicker">Ajuda Presencial</p>
      <h2>Unidades Básicas de Saúde (UBSs) de Pelotas</h2>
      <p>
        Conteúdo organizado com base no documento oficial emitido pela Prefeitura de Pelotas, apresentando as UBSs com endereço, CEP, telefone e horário de
        funcionamento.
      </p>
      <RouterLink class="support-link" to="/">Voltar para o guia inicial</RouterLink>
    </section>

    <section class="territory-search-section" aria-labelledby="territorio-busca-titulo">
      <div>
        <p class="help-kicker">Território UBS</p>
        <h3 id="territorio-busca-titulo">Encontrar UBS de referência</h3>
        <p>
          Digite um endereço ou CEP de Pelotas para consultar o território de referência conforme o mapa público das UBSs.
        </p>
      </div>

      <form class="territory-form" @submit.prevent="searchTerritory">
        <label class="search-field">
          <span>Endereço ou CEP</span>
          <input
            v-model="territoryQuery"
            type="search"
            placeholder="Ex.: Rua General Osório, 500 ou 96020-000"
            autocomplete="street-address"
          />
        </label>

        <div class="territory-actions">
          <button class="territory-button" type="submit" :disabled="territoryState === 'loading'">
            {{ territoryState === "loading" ? "Buscando..." : "Buscar UBS" }}
          </button>
          <button class="territory-clear-button" type="button" @click="clearTerritorySearch">
            Limpar
          </button>
        </div>
      </form>

      <p v-if="territoryError" class="territory-message error" aria-live="polite">
        {{ territoryError }}
      </p>

      <article v-if="territoryResult?.type === 'success'" class="territory-result" aria-live="polite">
        <p class="result-label">UBS de referência encontrada</p>
        <h3>{{ territoryResult.unidade.name }}</h3>
        <p><strong>Endereço:</strong> {{ territoryResult.unidade.address }}</p>
        <p v-if="territoryResult.unidade.cep"><strong>CEP:</strong> {{ territoryResult.unidade.cep }}</p>
        <p>
          <strong>Telefone:</strong>
          <a v-if="phoneHref(territoryResult.unidade.phone)" class="phone-link" :href="phoneHref(territoryResult.unidade.phone)">
            {{ formattedPhone(territoryResult.unidade.phone) }}
          </a>
          <span v-else>Não informado</span>
        </p>
        <p><strong>Território:</strong> {{ territoryResult.territory.sourceName }}</p>
        <p class="territory-note">
          Resultado calculado pelo território do mapa. Em caso de dúvida, confirme com a unidade ou com a SMS.
        </p>
        <div class="territory-result-actions">
          <button class="territory-secondary-action" type="button" @click="showUbsInList(territoryResult.unidade)">
            Ver detalhes na lista
          </button>
          <a class="territory-secondary-action link" :href="officialMapUrl" target="_blank" rel="noopener noreferrer">
            Abrir mapa oficial
          </a>
        </div>
      </article>

      <article v-if="territoryResult?.type === 'localFallback'" class="territory-result review" aria-live="polite">
        <p class="result-label">Encontrado na lista de UBSs</p>
        <h3>{{ territoryResult.unidade.name }}</h3>
        <p>{{ territoryResult.message }}</p>
        <p><strong>Endereço:</strong> {{ territoryResult.unidade.address }}</p>
        <p v-if="territoryResult.unidade.cep"><strong>CEP:</strong> {{ territoryResult.unidade.cep }}</p>
        <p>
          <strong>Telefone:</strong>
          <a v-if="phoneHref(territoryResult.unidade.phone)" class="phone-link" :href="phoneHref(territoryResult.unidade.phone)">
            {{ formattedPhone(territoryResult.unidade.phone) }}
          </a>
          <span v-else>Não informado</span>
        </p>
        <p class="territory-note">
          Confirme o território pelo mapa oficial ou com a SMS antes de usar este resultado para contrarreferência.
        </p>
        <div class="territory-result-actions">
          <button class="territory-secondary-action" type="button" @click="showUbsInList(territoryResult.unidade)">
            Ver detalhes na lista
          </button>
          <a class="territory-secondary-action link" :href="officialMapUrl" target="_blank" rel="noopener noreferrer">
            Conferir no mapa oficial
          </a>
        </div>
      </article>

      <article v-if="territoryResult?.type === 'review'" class="territory-result review" aria-live="polite">
        <p class="result-label">Não foi possível confirmar automaticamente</p>
        <h3>Confira pelo endereço completo</h3>
        <p>
          Encontramos a região informada, mas ela precisa de confirmação no mapa oficial antes de indicar uma UBS. Tente informar rua e número.
        </p>
        <div class="territory-result-actions">
          <button
            v-if="canShowTerritoryDistrict(territoryResult.territory)"
            class="territory-secondary-action"
            type="button"
            @click="showTerritoryDistrictInList(territoryResult.territory)"
          >
            Ver UBSs do distrito
          </button>
          <a class="territory-secondary-action link" :href="officialMapUrl" target="_blank" rel="noopener noreferrer">
            Conferir no mapa oficial
          </a>
        </div>
      </article>

      <a class="official-map-link" :href="officialMapUrl" target="_blank" rel="noopener noreferrer">
        Abrir mapa oficial das UBSs
      </a>
    </section>

    <section
      ref="ubsListPanel"
      class="ubs-list-panel"
      :class="{ expanded: isUbsListExpanded }"
      aria-labelledby="ubs-lista-titulo"
    >
      <div class="ubs-list-header">
        <div>
          <p class="help-kicker">Lista de UBSs</p>
          <h3 id="ubs-lista-titulo">Todas as UBSs</h3>
          <p>Consulte a lista do documento-base quando quiser navegar por todas as unidades.</p>
        </div>

        <button
          class="ubs-list-toggle"
          type="button"
          :aria-expanded="isUbsListExpanded"
          aria-controls="ubs-lista-completa"
          @click="isUbsListExpanded ? toggleUbsList() : openUbsList()"
        >
          {{ isUbsListExpanded ? "Ocultar lista" : "Ver lista completa" }}
        </button>
      </div>

      <div v-if="isUbsListExpanded" id="ubs-lista-completa" class="ubs-list-content">
        <div class="ubs-filter-bar">
        <label class="search-field">
          <span>Distrito</span>
          <select v-model="selectedDistrict">
            <option value="">Todos os distritos</option>
            <option v-for="district in districtOptions" :key="district" :value="district">
              {{ district }}
            </option>
          </select>
        </label>

        <label class="search-field">
          <span>Busca</span>
          <input
            v-model="searchQuery"
            type="search"
            placeholder="Ex.: Areal, 96080-590, 53 3199..."
            autocomplete="off"
          />
        </label>

          <p class="search-count" aria-live="polite">
            {{ filteredUnidades.length }} de {{ unidades.length }} UBSs encontradas
          </p>
        </div>

        <section class="ubs-grid-section" aria-label="Lista de UBSs">
          <p v-if="!filteredUnidades.length" class="empty-results">
            Nenhuma UBS encontrada para essa busca.
          </p>

          <article v-for="unidade in filteredUnidades" :key="`${unidade.name}-${unidade.phone}`" class="ubs-card">
            <h3>{{ unidade.name }}</h3>

            <div class="district-chip-row" aria-label="Distrito">
              <span v-if="!unidade.districts.length" class="district-chip muted">Sem distrito vinculado</span>
              <template v-else>
                <span v-for="district in unidade.districts" :key="district" class="district-chip">
                  {{ district }}
                </span>
              </template>
            </div>

            <p><strong>Endereço:</strong> {{ unidade.address }}</p>
            <p v-if="unidade.cep"><strong>CEP:</strong> {{ unidade.cep }}</p>
            <p>
              <strong>Telefone:</strong>
              <a v-if="phoneHref(unidade.phone)" class="phone-link" :href="phoneHref(unidade.phone)">
                {{ formattedPhone(unidade.phone) }}
              </a>
              <span v-else>Não informado</span>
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
      </div>
    </section>
  </main>
</template>
