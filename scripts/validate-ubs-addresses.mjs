import { readFile, writeFile } from "node:fs/promises";
import { geocodePelotasAddress } from "../src/services/geocodePelotasAddress.js";

const OUTPUT_PATH = "docs/ubs-validacao-enderecos.csv";
const territoriesData = JSON.parse(await readFile("src/data/ubsTerritories.json", "utf8"));
const ubsData = JSON.parse(await readFile("src/data/ubsData.json", "utf8"));
const ubsDistrictsByName = getUbsDistrictsByName();
const localSearchableUnidades = ubsData.map((unidade) => ({
  unidade,
  name: normalizeLoose(unidade.name),
  address: normalizeLoose(unidade.address)
}));

const cases = [
  {
    address: "Rua General Osório, 500",
    reference: "Centro",
    expected: "Osório",
    note: "Homologado tecnicamente pelo território do mapa."
  },
  {
    address: "Av. Pery Ribas, 523",
    reference: "Arco Íris",
    expected: "Arco Íris"
  },
  {
    address: "Rua Apolinário de Porto Alegre, 290",
    reference: "Areal",
    expected: "Areal I - UCPel"
  },
  {
    address: "Av. Itália, 350",
    reference: "Bom Jesus",
    expected: "Bom Jesus"
  },
  {
    address: "96080470",
    reference: "CEP sem hífen",
    expected: "Bom Jesus"
  },
  {
    address: "96080-470",
    reference: "CEP com hífen",
    expected: "Bom Jesus"
  },
  {
    address: "96010000",
    reference: "CEP geral do Centro",
    expected: "Erro na geocodificação"
  },
  {
    address: "Rua Félix Xavier da Cunha, 910",
    reference: "Centro",
    expected: "Erro na geocodificação"
  },
  {
    address: "Rua Doutor Benjamin Gastal",
    reference: "Areal",
    expected: "Bom Jesus"
  },
  {
    address: "Rua Guararapes, 50",
    reference: "Areal",
    expected: "CSU Areal - UFPel"
  },
  {
    address: "Rua Baldomero Trápaga, 480",
    reference: "Fátima",
    expected: "Fátima - UCPel"
  },
  {
    address: "Av. Pinheiro Machado, 168",
    reference: "Fragata",
    expected: "PAM - Fragata"
  },
  {
    address: "Rua São Borja, 683",
    reference: "Laranjal",
    expected: "Laranjal"
  },
  {
    address: "Rua São Miguel, 5",
    reference: "Três Vendas",
    expected: "Santa Terezinha"
  },
  {
    address: "Rua Epitácio Pessoa, 1291",
    reference: "Fragata",
    expected: "Virgílio Costa"
  }
];

const rows = [
  [
    "endereco_pesquisado",
    "bairro_ou_referencia",
    "distrito",
    "resultado_esperado",
    "resultado_do_sistema",
    "situacao",
    "observacao"
  ]
];

for (const [index, testCase] of cases.entries()) {
  if (index > 0) {
    await sleep(1200);
  }

  const result = await validateCase(testCase);
  rows.push([
    testCase.address,
    testCase.reference,
    result.district,
    testCase.expected,
    result.systemResult,
    result.status,
    result.note || testCase.note || ""
  ]);

  console.log(`${testCase.address} -> ${result.systemResult} (${result.status})`);
}

await writeFile(OUTPUT_PATH, `${rows.map(toCsvLine).join("\n")}\n`, "utf8");

async function validateCase(testCase) {
  try {
    const localExactMatch = findUnidadeByExactLocalQuery(testCase.address);

    if (localExactMatch) {
      return {
        district: (ubsDistrictsByName.get(localExactMatch.name) || []).join(" / "),
        systemResult: localExactMatch.name,
        status: normalize(localExactMatch.name) === normalize(testCase.expected) ? "Aprovado" : "Revisar",
        note: "Correspondência exata encontrada na base local antes da geocodificação."
      };
    }

    const location = await geocodePelotasAddress(testCase.address);
    const territory = findTerritoryByCoordinates(location);

    if (!territory) {
      return {
        district: "",
        systemResult: "Não encontrado",
        status: normalize("Não encontrado") === normalize(testCase.expected) ? "Aprovado" : "Revisar",
        note: `Geocodificado como: ${location.label}`
      };
    }

    const systemResult = territory.match?.ubsDataName
      ? territory.match.ubsDataName
      : `${territory.status === "limbo" ? "Área em revisão" : "Território pendente"}: ${territory.sourceName}`;

    return {
      district: formatDistrictName(territory.district),
      systemResult,
      status: normalize(systemResult) === normalize(testCase.expected) ? "Aprovado" : "Revisar",
      note: `Geocodificado como: ${location.label}`
    };
  } catch (error) {
    const unidade = findUnidadeByLocalQuery(testCase.address);

    if (unidade) {
      return {
        district: (ubsDistrictsByName.get(unidade.name) || []).join(" / "),
        systemResult: unidade.name,
        status: normalize(unidade.name) === normalize(testCase.expected) ? "Aprovado" : "Revisar",
        note: `Geocodificação externa falhou; correspondência encontrada na base local. Erro original: ${error.message}`
      };
    }

    return {
      district: "",
      systemResult: "Erro na geocodificação",
      status: normalize("Erro na geocodificação") === normalize(testCase.expected) ? "Aprovado" : "Revisar",
      note: error.message
    };
  }
}

function findTerritoryByCoordinates({ latitude, longitude }) {
  const point = [longitude, latitude];
  return territoriesData.territories.find((territory) => geometryContainsPoint(territory.geometry, point)) ?? null;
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

function getUbsDistrictsByName() {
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

  return new Map([...districtsByName].map(([ubsName, districts]) => [ubsName, [...districts].sort((a, b) => a.localeCompare(b, "pt-BR"))]));
}

function findUnidadeByLocalQuery(query) {
  const normalizedQuery = normalizeLoose(query);

  if (!normalizedQuery) {
    return null;
  }

  const exactAddressMatch = localSearchableUnidades.find(({ address }) => address === normalizedQuery);

  if (exactAddressMatch) {
    return exactAddressMatch.unidade;
  }

  const partialAddressMatch = localSearchableUnidades.find(
    ({ address }) => address.includes(normalizedQuery) || normalizedQuery.includes(address)
  );

  if (partialAddressMatch) {
    return partialAddressMatch.unidade;
  }

  const nameMatch = localSearchableUnidades.find(({ name }) => name.includes(normalizedQuery) || normalizedQuery.includes(name));

  return nameMatch?.unidade || null;
}

function findUnidadeByExactLocalQuery(query) {
  const normalizedQuery = normalizeLoose(query);

  if (!normalizedQuery) {
    return null;
  }

  const exactMatch = localSearchableUnidades.find(({ name, address }) => name === normalizedQuery || address === normalizedQuery);

  return exactMatch?.unidade || null;
}

function formatDistrictName(value) {
  return String(value)
    .replace(/^\d+\s+UBSs\s+Distrito\s+/i, "")
    .replace(/^8\s+UBSs\s+/i, "")
    .trim();
}

function normalizeLoose(value) {
  return normalize(value).replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
}

function normalize(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function toCsvLine(values) {
  return values.map(toCsvValue).join(",");
}

function toCsvValue(value) {
  const text = String(value ?? "");
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function sleep(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
