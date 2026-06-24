import { readFile } from "node:fs/promises";

export const MAP_ID = "1D6SDvi-BRD-GIhiKeRsM6oYAgty-jDQ";
export const KML_URL = `https://www.google.com/maps/d/kml?mid=${MAP_ID}&forcekml=1`;
export const MAP_URL = `https://www.google.com/maps/d/u/0/viewer?mid=${MAP_ID}`;

const aliases = new Map(
  Object.entries({
    "guabiroba": "Cohab Guabiroba",
    "cohab lindoia": "UBAI Lindóia",
    "areal leste": "Areal Fundos - UFPel",
    "areal leste ufpel": "Areal Fundos - UFPel",
    "caic pestano": "CAIC Pestano - UCPel",
    "gruppelli": "Grupelli",
    "predreiras": "Pedreiras",
    "pam fragata": "PAM - Fragata",
    "py crespo": "Py Crespo - UCPel",
    "csu areal": "CSU Areal - UFPel",
    "cruzeiro": "CSU Cruzeiro",
    "fatima": "Fátima - UCPel",
    "cohab fragata": "Cohab Fragata",
    "balsa": "Balsa",
    "porto": "Porto",
    "navegantes": "Navegantes",
    "osorio": "Osório",
    "leocadia": "Leocádia",
    "colonia z3": "Colônia Z3",
    "posto branco": "Vila Princesa"
  })
);

export async function generateUbsTerritoriesPayload({ ubsDataPath = "src/data/ubsData.json", generatedAt = new Date().toISOString() } = {}) {
  const response = await fetch(KML_URL);

  if (!response.ok) {
    throw new Error(`Não foi possível baixar o KML: ${response.status} ${response.statusText}`);
  }

  const kml = await response.text();
  const ubsData = JSON.parse(await readFile(ubsDataPath, "utf8"));
  const localNames = new Map(ubsData.map((ubs) => [normalize(ubs.name), ubs.name]));
  const territories = [];

  for (const folderBlock of matchAll(kml, /<Folder\b[^>]*>([\s\S]*?)<\/Folder>/g)) {
    const folderName = readTag(folderBlock, "name");

    for (const placemarkBlock of matchAll(folderBlock, /<Placemark\b[^>]*>([\s\S]*?)<\/Placemark>/g)) {
      const polygonBlocks = matchAll(placemarkBlock, /<Polygon\b[^>]*>([\s\S]*?)<\/Polygon>/g);

      if (!polygonBlocks.length) {
        continue;
      }

      const sourceName = readTag(placemarkBlock, "name");
      const match = matchLocalUbs(sourceName, localNames);
      const status = sourceName.toLowerCase().startsWith("limbo") ? "limbo" : match.ubsDataName ? "active" : "review";
      const coordinates = polygonBlocks
        .map((polygonBlock) => parsePolygonCoordinates(polygonBlock))
        .filter((rings) => rings.length);

      if (!coordinates.length) {
        continue;
      }

      territories.push({
        id: slugify(sourceName),
        name: stripUbsPrefix(sourceName),
        displayName: stripUbsPrefix(sourceName),
        sourceName,
        district: folderName,
        status,
        match,
        geometry:
          coordinates.length === 1
            ? { type: "Polygon", coordinates: coordinates[0] }
            : { type: "MultiPolygon", coordinates }
      });
    }
  }

  const sortedTerritories = territories.sort((a, b) => a.displayName.localeCompare(b.displayName, "pt-BR"));

  return {
    source: {
      name: "Mapa UBSs Pelotas",
      url: MAP_URL,
      kmlUrl: KML_URL,
      generatedAt
    },
    summary: {
      territories: sortedTerritories.length,
      active: sortedTerritories.filter((territory) => territory.status === "active").length,
      review: sortedTerritories.filter((territory) => territory.status === "review").length,
      limbo: sortedTerritories.filter((territory) => territory.status === "limbo").length
    },
    territories: sortedTerritories
  };
}

function matchLocalUbs(sourceName, localNames) {
  const aliasKey = normalize(sourceName);

  if (aliases.has(aliasKey)) {
    const ubsDataName = aliases.get(aliasKey);

    return {
      ubsDataName,
      confidence: ubsDataName ? "alias" : "none"
    };
  }

  const directName = localNames.get(normalize(stripUbsPrefix(sourceName)));

  if (directName) {
    return {
      ubsDataName: directName,
      confidence: "confirmed"
    };
  }

  return {
    ubsDataName: null,
    confidence: "review"
  };
}

function parsePolygonCoordinates(polygonBlock) {
  const rings = [];

  for (const ringBlock of matchAll(polygonBlock, /<(?:outerBoundaryIs|innerBoundaryIs)>[\s\S]*?<\/(?:outerBoundaryIs|innerBoundaryIs)>/g)) {
    const coordinatesText = readTag(ringBlock, "coordinates");
    const ring = coordinatesText
      .trim()
      .split(/\s+/)
      .map((coordinate) => {
        const [longitude, latitude] = coordinate.split(",").map(Number);
        return [longitude, latitude];
      })
      .filter(([longitude, latitude]) => Number.isFinite(longitude) && Number.isFinite(latitude));

    if (ring.length) {
      rings.push(ring);
    }
  }

  return rings;
}

function readTag(value, tagName) {
  const match = value.match(new RegExp(`<${tagName}\\b[^>]*>([\\s\\S]*?)<\\/${tagName}>`));
  return decodeXml(match?.[1]?.trim() ?? "");
}

function matchAll(value, regex) {
  return [...value.matchAll(regex)].map((match) => match[1] ?? match[0]);
}

function stripUbsPrefix(value) {
  return value.replace(/^UBS\s+/i, "").replace(/\s+/g, " ").trim();
}

function slugify(value) {
  return normalize(value).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function normalize(value) {
  return stripUbsPrefix(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\u00a0/g, " ")
    .replace(/[-–]/g, " ")
    .replace(/\b(ubai|ucpel|ufpel)\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function decodeXml(value) {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&quot;/g, "\"")
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/\u00a0/g, " ");
}
