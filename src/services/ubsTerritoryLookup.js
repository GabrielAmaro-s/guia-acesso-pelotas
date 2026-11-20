import ubsData from "../data/ubsData.json";
import territoriesData from "../data/ubsTerritories.json";
import { geometryContainsPoint } from "./geometry.js";

const unidadesByName = new Map(ubsData.map((unidade) => [unidade.name, unidade]));

export function findUbsTerritoryByCoordinates({ latitude, longitude }) {
  const point = [longitude, latitude];

  return territoriesData.territories.find((territory) => geometryContainsPoint(territory.geometry, point)) ?? null;
}

export function getTerritoryUbsDetails(territory) {
  if (!territory?.match?.ubsDataName) {
    return null;
  }

  return unidadesByName.get(territory.match.ubsDataName) ?? null;
}

export function getTerritorySource() {
  return territoriesData.source;
}

export function getTerritoryDistrictName(territory) {
  return formatDistrictName(territory?.district);
}

export function getUbsDistrictsByName() {
  const districtsByName = new Map();

  for (const territory of territoriesData.territories) {
    const ubsName = territory.match?.ubsDataName;

    if (!ubsName || territory.status !== "active") {
      continue;
    }

    const district = formatDistrictName(territory.district);

    if (!districtsByName.has(ubsName)) {
      districtsByName.set(ubsName, new Set());
    }

    districtsByName.get(ubsName).add(district);
  }

  return new Map([...districtsByName].map(([ubsName, districts]) => [ubsName, [...districts].sort(sortPtBr)]));
}

function formatDistrictName(value) {
  return String(value)
    .replace(/^\d+\s+UBSs\s+Distrito\s+/i, "")
    .replace(/^8\s+UBSs\s+/i, "")
    .trim();
}

function sortPtBr(a, b) {
  return a.localeCompare(b, "pt-BR");
}

// Territórios (geometria do mapa) atendidos por uma UBS, para desenhar no mapa.
export function getTerritoriesForUbs(ubsName) {
  return territoriesData.territories.filter((territory) => territory.match?.ubsDataName === ubsName);
}
