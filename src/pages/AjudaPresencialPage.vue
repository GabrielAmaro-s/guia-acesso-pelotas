<script setup>
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import { Clock, LocateFixed, Map, MapPin, Phone, Search } from "lucide-vue-next";
import { formatTime, hoursStatus } from "../services/ubsHours";

// O mapa (Leaflet) só é baixado quando alguém pede para ver uma UBS no mapa.
const UbsMap = defineAsyncComponent(() => import("../components/UbsMap.vue"));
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
// A lista é o conteúdo principal da página: fica sempre visível.
const isUbsListExpanded = ref(true);
const ubsListPanel = ref(null);
const territoryQuery = ref("");
const territoryState = ref("idle");
const territoryError = ref("");
const territoryResult = ref(null);
const territorySource = getTerritorySource();

// Mapa e localização
const selectedUbs = ref("");
const userPoint = ref(null); // só na memória, nunca enviado nem gravado
const locating = ref(false);
const isWide = ref(false);
let wideQuery = null;
const syncWide = () => { isWide.value = Boolean(wideQuery?.matches); };

// Horário: recalcula a cada minuto enquanto a página está aberta
const now = ref(new Date());
let clock = null;

onMounted(() => {
  wideQuery = window.matchMedia("(min-width: 1100px)");
  syncWide();
  wideQuery.addEventListener("change", syncWide);
  clock = window.setInterval(() => { now.value = new Date(); }, 60000);
});
onBeforeUnmount(() => {
  wideQuery?.removeEventListener("change", syncWide);
  window.clearInterval(clock);
});

function statusFor(unidade) {
  const status = hoursStatus(unidade.hours, now.value);
  if (status.state === "open") {
    return { kind: "open", text: `${status.extended ? "Atendimento estendido (UBAI)" : "Dentro do horário"} agora, até ${formatTime(status.until)}` };
  }
  if (status.state === "closed") {
    return { kind: "closed", text: status.opensAt ? `Fora do horário agora · volta às ${formatTime(status.opensAt)}` : "Fora do horário agora" };
  }
  return null;
}

async function showOnMap(name) {
  selectedUbs.value = selectedUbs.value === name ? "" : name;
  if (!selectedUbs.value) return;
  await nextTick();
  const target = isWide.value ? document.querySelector(".ubs-map-aside") : document.querySelector(`[data-ubs="${CSS.escape(name)}"] .ubs-map`);
  target?.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function useMyLocation() {
  territoryError.value = "";
  territoryResult.value = null;
  if (!("geolocation" in navigator)) {
    territoryError.value = "Este aparelho não permite usar a localização. Digite seu endereço ou CEP.";
    return;
  }
  locating.value = true;
  navigator.geolocation.getCurrentPosition(
    (position) => {
      locating.value = false;
      const { latitude, longitude, accuracy } = position.coords;
      userPoint.value = { latitude, longitude };
      const territory = findUbsTerritoryByCoordinates({ latitude, longitude });
      if (!territory) {
        territoryError.value = "Sua localização parece estar fora das áreas das UBSs de Pelotas. Tente digitar o endereço.";
        registerSearchIssue("gps_territory_not_found", { inputType: "gps" });
        return;
      }
      const unidade = getTerritoryUbsDetails(territory);
      if (territory.status !== "active" || !unidade) {
        territoryResult.value = { type: "review", territory };
        registerSearchIssue("gps_territory_review", { inputType: "gps", status: territory.status });
        return;
      }
      territoryResult.value = {
        type: "success",
        source: "gps",
        territory,
        unidade,
        approximate: accuracy > 150
      };
    },
    (error) => {
      locating.value = false;
      territoryError.value = error.code === error.PERMISSION_DENIED
        ? "Sem permissão para usar a localização. Você pode digitar o endereço ou CEP."
        : "Não foi possível pegar sua localização agora. Tente de novo ou digite o endereço.";
    },
    { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }
  );
}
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
        message: "Encontramos uma UBS correspondente na lista de UBSs.",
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
        message: "Não foi possível localizar esse endereço no mapa, mas encontramos uma UBS correspondente na lista de UBSs.",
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
  // O registro guarda só o tipo de problema; o endereço digitado nunca é gravado
  // (territorySearchLog.js descarta qualquer campo fora da lista permitida).
  logTerritorySearchIssue({ reason, ...details });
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
  <main id="conteudo" class="acolhe ubs">
    <header class="ubs-intro">
      <h2>Encontre sua UBS</h2>
      <p class="ubs-lead">O postinho perto da sua casa é a porta de entrada do SUS. Aqui estão as {{ unidades.length }} UBSs de Pelotas, com endereço, telefone e horário.</p>
    </header>

    <!-- 1. Qual é a minha UBS? (pelo endereço) -->
    <section class="ubs-finder" aria-labelledby="territorio-busca-titulo">
      <h3 id="territorio-busca-titulo">Qual é a minha UBS?</h3>
      <p>Cada UBS atende as ruas perto dela. Digite seu endereço ou CEP para descobrir qual é a sua.</p>

      <form class="ubs-finder-form" @submit.prevent="territoryState !== 'loading' && searchTerritory()">
        <label for="ubs-endereco" class="chatbot-sr">Endereço ou CEP</label>
        <input id="ubs-endereco" v-model="territoryQuery" type="search"
          placeholder="Ex.: Rua General Osório, 500" autocomplete="street-address" />
        <button class="acolhe-primary" type="submit" :aria-disabled="territoryState === 'loading'">
          <Search :size="18" aria-hidden="true" /> {{ territoryState === "loading" ? "Buscando..." : "Buscar" }}
        </button>
      </form>
      <button class="acolhe-secondary ubs-locate" type="button" :aria-disabled="locating" @click="!locating && useMyLocation()">
        <LocateFixed :size="18" aria-hidden="true" /> {{ locating ? "Procurando você..." : "Usar minha localização" }}
      </button>
      <p class="ubs-finder-hint">
        Com a localização, a UBS é descoberta no próprio aparelho e nada é guardado.
        Pelo endereço, ele é consultado em serviços de mapa (OpenStreetMap e busca de CEP).
      </p>

      <p v-if="territoryError" class="ubs-message" role="alert">
        {{ territoryError }}
        <a :href="officialMapUrl" target="_blank" rel="noopener noreferrer">Ver no mapa oficial</a>
      </p>

      <article v-if="territoryResult?.type === 'success' || territoryResult?.type === 'localFallback'" class="ubs-result" aria-live="polite">
        <p class="ubs-result-label">{{ territoryResult.type === 'success' ? "Sua UBS de referência" : "Encontramos esta UBS" }}</p>
        <h4>{{ territoryResult.unidade.name }}</h4>
        <p class="ubs-line"><MapPin :size="18" aria-hidden="true" /> {{ territoryResult.unidade.address }}</p>
        <a v-if="phoneHref(territoryResult.unidade.phone)" class="ubs-call" :href="phoneHref(territoryResult.unidade.phone)">
          <Phone :size="18" aria-hidden="true" /> Ligar {{ formattedPhone(territoryResult.unidade.phone) }}
        </a>
        <p class="ubs-result-note">
          <template v-if="territoryResult.source === 'gps'">Calculado pela sua localização{{ territoryResult.approximate ? " (aproximada: confira no mapa)" : "" }}.</template>
          <template v-else>{{ territoryResult.type === 'success' ? "Calculado pelo mapa oficial das UBSs." : territoryResult.message }}</template>
          Na dúvida, confirme por telefone antes de ir.
        </p>
        <div class="ubs-result-actions">
          <button class="acolhe-secondary" type="button" @click="showUbsInList(territoryResult.unidade); showOnMap(territoryResult.unidade.name)"><MapPin :size="18" aria-hidden="true" /> Ver no mapa e horários</button>
          <a class="acolhe-secondary" :href="officialMapUrl" target="_blank" rel="noopener noreferrer"><Map :size="18" aria-hidden="true" /> Mapa oficial</a>
        </div>
      </article>

      <article v-if="territoryResult?.type === 'review'" class="ubs-result is-review" aria-live="polite">
        <p class="ubs-result-label">Precisamos de mais detalhes</p>
        <h4>Tente com rua e número</h4>
        <p>Achamos a região, mas ela fica na divisa entre UBSs. Com o número da casa a busca fica certeira.</p>
        <div class="ubs-result-actions">
          <button v-if="canShowTerritoryDistrict(territoryResult.territory)" class="acolhe-secondary" type="button"
            @click="showTerritoryDistrictInList(territoryResult.territory)">Ver UBSs da região</button>
          <a class="acolhe-secondary" :href="officialMapUrl" target="_blank" rel="noopener noreferrer"><Map :size="18" aria-hidden="true" /> Mapa oficial</a>
        </div>
      </article>
    </section>

    <!-- 2. Todas as UBSs -->
    <section ref="ubsListPanel" class="ubs-list" aria-labelledby="ubs-lista-titulo">
      <div class="ubs-list-head">
        <h3 id="ubs-lista-titulo">Todas as UBSs</h3>
        <div class="ubs-filters">
          <label class="ubs-field">
            <span>Procurar</span>
            <input v-model="searchQuery" type="search" placeholder="Nome, bairro ou rua" autocomplete="off" />
          </label>
          <label class="ubs-field">
            <span>Distrito</span>
            <select v-model="selectedDistrict">
              <option value="">Todos</option>
              <option v-for="district in districtOptions" :key="district" :value="district">{{ district }}</option>
            </select>
          </label>
        </div>
        <p class="ubs-count" aria-live="polite">{{ filteredUnidades.length }} de {{ unidades.length }} UBSs</p>
      </div>

      <p v-if="!filteredUnidades.length" class="ubs-empty">
        Nenhuma UBS com esse nome. Tente o nome do bairro ou
        <button type="button" class="ubs-link" @click="searchQuery = ''; selectedDistrict = ''">ver todas</button>.
      </p>

      <div class="ubs-browse" :class="{ 'has-map': selectedUbs && isWide }">
      <ul id="ubs-lista-completa" class="ubs-grid" role="list">
        <li v-for="unidade in filteredUnidades" :key="`${unidade.name}-${unidade.phone}`" class="ubs-card"
          :class="{ 'is-selected': selectedUbs === unidade.name }" :data-ubs="unidade.name">
          <h4>{{ unidade.name }}</h4>
          <p v-if="unidade.districts.length" class="ubs-district">{{ unidade.districts.join(", ") }}</p>
          <p class="ubs-line"><MapPin :size="18" aria-hidden="true" /> <span>{{ unidade.address }}<span v-if="unidade.cep" class="ubs-cep"> · CEP {{ unidade.cep }}</span></span></p>
          <p v-if="unidade.hours?.length" class="ubs-line"><Clock :size="18" aria-hidden="true" /> <span>{{ unidade.hours.join(" · ") }}</span></p>
          <p v-for="turno in unidade.turnos" :key="turno" class="ubs-turno">{{ turno }}</p>
          <p v-if="statusFor(unidade)" class="ubs-status" :class="`is-${statusFor(unidade).kind}`">{{ statusFor(unidade).text }}</p>
          <a v-if="phoneHref(unidade.phone)" class="ubs-call" :href="phoneHref(unidade.phone)">
            <Phone :size="18" aria-hidden="true" /> {{ formattedPhone(unidade.phone) }}
          </a>
          <p v-else class="ubs-line ubs-muted">Telefone não informado</p>
          <button type="button" class="ubs-map-toggle" :aria-pressed="selectedUbs === unidade.name" @click="showOnMap(unidade.name)">
            <Map :size="18" aria-hidden="true" /> {{ selectedUbs === unidade.name ? "Fechar mapa" : "Ver no mapa" }}
          </button>
          <UbsMap v-if="!isWide && selectedUbs === unidade.name" :ubs-name="unidade.name" :user-point="userPoint" />
        </li>
      </ul>
      <aside v-if="isWide && selectedUbs" class="ubs-map-aside" aria-label="Mapa da UBS escolhida">
        <UbsMap :ubs-name="selectedUbs" :user-point="userPoint" />
      </aside>
      </div>

      <p class="ubs-source">Dados da lista oficial da Prefeitura de Pelotas. O "dentro do horário" usa o horário cadastrado, de segunda a sexta, e não considera feriados: na dúvida, ligue antes de ir.</p>
    </section>
  </main>
</template>

<style>
.ubs-intro h2 { font-size: clamp(1.9rem, 3.4vw, 2.6rem); line-height: 1.15; color: var(--ac-ink); }
.ubs-lead { margin-top: 0.75rem; max-width: 56ch; font-size: 1.1em; line-height: 1.6; color: var(--ac-muted); }

.ubs-finder { margin-top: 2rem; padding: 1.75rem; border-radius: 24px; background: var(--ac-ochre-soft); max-width: 820px; }
.ubs-finder h3 { font-size: 1.35em; color: var(--ac-ink); }
.ubs-finder > p { margin-top: 0.4rem; line-height: 1.55; }
.ubs-finder-form { display: flex; gap: 0.5rem; margin-top: 1rem; }
.ubs-finder-form input, .ubs-field input, .ubs-field select {
  flex: 1; min-width: 0; min-height: 48px; padding: 0 1rem; border: 1px solid var(--ac-field); border-radius: 12px;
  background: var(--ac-paper); color: var(--ac-ink); font: inherit;
}
.ubs-finder-form input:focus, .ubs-field input:focus, .ubs-field select:focus { outline: none; border-color: var(--ac-blue); box-shadow: inset 0 0 0 1px var(--ac-blue); }
.ubs-finder-hint { margin-top: 0.5rem !important; font-size: 0.88em; color: var(--ac-muted); }
.ubs-message { margin-top: 1rem !important; padding: 0.75rem 1rem; border-radius: 12px; background: var(--ac-paper); }
.ubs-message a { color: var(--ac-blue); margin-left: 0.25rem; }

.ubs-result { margin-top: 1.25rem; padding: 1.5rem; border-radius: 20px; background: var(--ac-paper); border: 1px solid var(--ac-ochre-line); animation: acolhe-in var(--ac-dur) ease-out; }
.ubs-result-label { margin: 0; color: var(--ac-green); font-weight: 700; }
.ubs-result.is-review .ubs-result-label { color: var(--ac-ochre); }
.ubs-result h4 { margin-top: 0.25rem; font-size: 1.4em; font-family: "Manrope", sans-serif; color: var(--ac-ink); }
.ubs-result > p { line-height: 1.55; }
.ubs-result-note { margin-top: 0.75rem !important; color: var(--ac-muted); font-size: 0.92em; }
.ubs-result-actions { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 1rem; }
.ubs-result-actions a { text-decoration: none; }

.ubs-list { margin-top: 3rem; }
.ubs-list-head { display: grid; grid-template-columns: auto 1fr auto; gap: 1rem 1.5rem; align-items: end; }
.ubs-list-head h3 { font-size: 1.35em; color: var(--ac-ink); align-self: center; }
.ubs-filters { display: flex; gap: 0.75rem; justify-content: flex-end; }
.ubs-field { display: flex; flex-direction: column; gap: 0.3rem; font-size: 0.9em; color: var(--ac-muted); min-width: 220px; }
.ubs-count { margin: 0; color: var(--ac-muted); font-size: 0.92em; white-space: nowrap; align-self: center; }
.ubs-empty { margin-top: 1.5rem; }
.ubs-link { border: 0; background: none; padding: 0; color: var(--ac-blue); font: inherit; text-decoration: underline; cursor: pointer; }

.ubs-grid { list-style: none; margin: 1.5rem 0 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1rem; }
.ubs-card { display: flex; flex-direction: column; gap: 0.5rem; padding: 1.25rem; border-radius: 20px; background: var(--ac-paper); border: 1px solid var(--ac-line); }
.ubs-card h4 { margin: 0; font-family: "Manrope", sans-serif; font-size: 1.1em; color: var(--ac-ink); }
.ubs-card > p { margin: 0; }
.ubs-district { color: var(--ac-muted); font-size: 0.88em; }
.ubs-line { margin: 0; display: flex; gap: 0.5rem; align-items: flex-start; line-height: 1.45; }
.ubs-line svg { flex: none; margin-top: 0.15rem; color: var(--ac-green); }
.ubs-cep, .ubs-muted { color: var(--ac-muted); }
.ubs-turno { margin: 0 0 0 1.6rem; font-size: 0.9em; color: var(--ac-muted); }
.ubs-call {
  align-self: flex-start; display: inline-flex; align-items: center; gap: 0.45rem; min-height: 44px; margin-top: auto; padding: 0 1rem;
  border-radius: 12px; background: var(--ac-green-soft); color: var(--ac-green); font-weight: 700; text-decoration: none;
  transition: background-color var(--ac-dur) ease;
}
.ubs-card .ubs-call { margin-top: 0.5rem; }
.ubs-call:hover { background: var(--ac-ochre-soft); }
.ubs-locate { margin-top: 0.6rem; }
.ubs-status { margin: 0; align-self: flex-start; padding: 0.2rem 0.65rem; border-radius: 999px; font-size: 0.88em; font-weight: 600; }
.ubs-status.is-open { background: var(--ac-green-soft); color: var(--ac-green); }
.ubs-status.is-closed { background: var(--g-canvas); color: var(--ac-muted); }
.ubs-map-toggle { align-self: flex-start; display: inline-flex; align-items: center; gap: 0.4rem; min-height: 44px; padding: 0 0.25rem; border: 0; background: none; color: var(--ac-blue); font: inherit; font-weight: 600; cursor: pointer; }
.ubs-map-toggle:hover { text-decoration: underline; }
.ubs-card.is-selected { border-color: var(--ac-ochre); box-shadow: inset 4px 0 0 var(--ac-ochre); }
.ubs-browse { margin-top: 1.5rem; }
.ubs-browse .ubs-grid { margin-top: 0; }
.ubs-browse.has-map { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 1.5rem; align-items: start; }
.ubs-browse.has-map .ubs-grid { grid-template-columns: 1fr; }
.ubs-map-aside { position: sticky; top: 1rem; }
.ubs-map-aside .ubs-map-canvas { height: min(70vh, 560px); }
.ubs-source { margin-top: 1.5rem; color: var(--ac-muted); font-size: 0.88em; }

@media (max-width: 1100px) {
  .ubs-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ubs-list-head { grid-template-columns: 1fr; align-items: start; }
  .ubs-filters { justify-content: flex-start; }
}
@media (max-width: 700px) {
  .ubs-finder { padding: 1.25rem; }
  .ubs-finder-form { flex-direction: column; }
  .ubs-grid { grid-template-columns: 1fr; }
  .ubs-filters { flex-direction: column; }
  .ubs-field { min-width: 0; }
}
</style>
