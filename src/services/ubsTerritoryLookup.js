import ubsData from "../data/ubsData.json";
import territoriesData from "../data/ubsTerritories.json";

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

function geometryContainsPoint(geometry, point) {
  if (geometry.type === "Polygon") {
    return polygonContainsPoint(geometry.coordinates, point);
  }

  if (geometry.type === "MultiPolygon") {
    return geometry.coordinates.some((polygon) => polygonContainsPoint(polygon, point));
  }

  return false;
}

function polygonContainsPoint(rings, point) {
  if (!rings.length || !ringContainsPoint(rings[0], point)) {
    return false;
  }

  return !rings.slice(1).some((hole) => ringContainsPoint(hole, point));
}

function ringContainsPoint(ring, point) {
  const [longitude, latitude] = point;
  let inside = false;

  for (let current = 0, previous = ring.length - 1; current < ring.length; previous = current++) {
    const [currentLongitude, currentLatitude] = ring[current];
    const [previousLongitude, previousLatitude] = ring[previous];
    const intersects =
      currentLatitude > latitude !== previousLatitude > latitude &&
      longitude <
        ((previousLongitude - currentLongitude) * (latitude - currentLatitude)) /
          (previousLatitude - currentLatitude) +
          currentLongitude;

    if (intersects) {
      inside = !inside;
    }
  }

  return inside;
}
