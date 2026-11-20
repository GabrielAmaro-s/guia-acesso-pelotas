<script setup>
// Mapa da UBS escolhida: mostra a área que ela atende e, quando conhecido, o ponto exato.
// O Leaflet e os mapas do OpenStreetMap só carregam quando este componente aparece.
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import ubsLocations from "../data/ubsLocations.json";
import { getTerritoriesForUbs } from "../services/ubsTerritoryLookup";

const props = defineProps({
  ubsName: { type: String, default: "" },
  // Ponto da pessoa (só se ela usou "minha localização"); fica só na memória
  userPoint: { type: Object, default: null }
});

const PELOTAS = [-31.765, -52.34];
const container = ref(null);
const status = ref("loading");
let L = null;
let map = null;
let layer = null;

// Só pontos conferidos aparecem no mapa
const pointsByName = new Map(
  ubsLocations.filter((p) => p.status === "confirmado" || p.status === "manual").map((p) => [p.name, p])
);

function readCssVar(name, fallback) {
  const value = container.value && getComputedStyle(container.value).getPropertyValue(name).trim();
  return value || fallback;
}

function draw() {
  if (!map) return;
  layer?.remove();
  layer = L.featureGroup().addTo(map);
  const blue = readCssVar("--g-blue", "#005985");
  const green = readCssVar("--g-green", "#2b7f52");
  const ochre = readCssVar("--g-ochre", "#c98a12");
  const white = readCssVar("--g-on-color", "#ffffff");

  for (const territory of getTerritoriesForUbs(props.ubsName)) {
    L.geoJSON(territory.geometry, {
      style: { color: green, weight: 2, fillColor: green, fillOpacity: 0.12 }
    }).addTo(layer);
  }

  const point = pointsByName.get(props.ubsName);
  if (point) {
    L.circleMarker([point.latitude, point.longitude], {
      radius: 10, color: white, weight: 3, fillColor: ochre, fillOpacity: 1
    }).bindTooltip(props.ubsName, { permanent: true, direction: "top", offset: [0, -10] }).addTo(layer);
  }

  if (props.userPoint) {
    L.circleMarker([props.userPoint.latitude, props.userPoint.longitude], {
      radius: 8, color: white, weight: 3, fillColor: blue, fillOpacity: 1
    }).bindTooltip("Você está aqui", { direction: "top", offset: [0, -8] }).addTo(layer);
  }

  const bounds = layer.getBounds();
  if (bounds.isValid()) map.fitBounds(bounds, { padding: [24, 24], maxZoom: 17 });
  else map.setView(PELOTAS, 12);
}

onMounted(async () => {
  try {
    const leaflet = await import("leaflet");
    await import("leaflet/dist/leaflet.css");
    L = leaflet.default || leaflet;
    if (!container.value) return;
    map = L.map(container.value, { scrollWheelZoom: false, zoomControl: true }).setView(PELOTAS, 12);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(map);
    status.value = "ready";
    draw();
  } catch {
    status.value = "error";
  }
});

watch(() => [props.ubsName, props.userPoint], draw);

onBeforeUnmount(() => {
  map?.remove();
  map = null;
});
</script>

<template>
  <figure class="ubs-map">
    <div ref="container" class="ubs-map-canvas" role="img"
      :aria-label="`Mapa com a área atendida pela UBS ${ubsName}`"></div>
    <figcaption class="ubs-map-caption">
      <template v-if="status === 'error'">Não foi possível carregar o mapa agora. O endereço e o telefone continuam na lista.</template>
      <template v-else>
        <span class="ubs-map-key ubs-map-key--area" aria-hidden="true"></span> Área atendida pela UBS {{ ubsName }}
        <template v-if="pointsByName.has(ubsName)">
          · <span class="ubs-map-key ubs-map-key--ubs" aria-hidden="true"></span> local da UBS
        </template>
        <template v-if="userPoint">
          · <span class="ubs-map-key ubs-map-key--you" aria-hidden="true"></span> você
        </template>
      </template>
    </figcaption>
  </figure>
</template>

<style>
.ubs-map { margin: 0; }
.ubs-map-canvas { height: 340px; border-radius: 20px; overflow: hidden; background: var(--g-canvas); border: 1px solid var(--g-line); z-index: 0; }
.ubs-map-caption { margin-top: 0.6rem; color: var(--g-muted); font-size: 0.9em; line-height: 1.5; }
.ubs-map-key { display: inline-block; width: 12px; height: 12px; border-radius: 50%; vertical-align: -1px; }
.ubs-map-key--area { border-radius: 3px; background: var(--g-green-soft); border: 2px solid var(--g-green); }
.ubs-map-key--ubs { background: var(--g-ochre); }
.ubs-map-key--you { background: var(--g-blue); }
.ubs-map .leaflet-tooltip { font: inherit; font-size: 0.85em; font-weight: 600; }
@media (max-width: 700px) {
  .ubs-map-canvas { height: 260px; }
}
</style>
