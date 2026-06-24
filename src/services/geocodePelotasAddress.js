const NOMINATIM_SEARCH_URL = "https://nominatim.openstreetmap.org/search";
const PELOTAS_VIEWBOX = "-52.75,-31.55,-52.10,-32.05";
const cepCache = new Map();
const streetCache = new Map();

export async function geocodePelotasAddress(query) {
  const normalizedQuery = String(query).trim();

  if (!normalizedQuery) {
    throw new Error("Informe um endereço ou CEP.");
  }

  const resolvedQuery = await resolveQuery(normalizedQuery);

  if (resolvedQuery.coordinates) {
    return {
      inputType: resolvedQuery.inputType,
      searchText: resolvedQuery.searchTexts[0],
      label: resolvedQuery.label,
      latitude: resolvedQuery.coordinates.latitude,
      longitude: resolvedQuery.coordinates.longitude,
      candidates: [
        {
          label: resolvedQuery.label,
          latitude: resolvedQuery.coordinates.latitude,
          longitude: resolvedQuery.coordinates.longitude,
          road: resolvedQuery.expectedRoad || "",
          suburb: resolvedQuery.expectedNeighborhood || "",
          postcode: resolvedQuery.expectedPostcodes?.[0] || ""
        }
      ]
    };
  }

  const results = await searchNominatim(resolvedQuery.searchTexts);
  const pelotasResults = results.filter((result) => isPelotasResult(result));
  const pelotasResult = pickBestResult(pelotasResults, resolvedQuery);

  if (!pelotasResult) {
    throw new Error("Não conseguimos confirmar esse endereço com segurança. Confira se o CEP, a rua, o número e o bairro estão corretos.");
  }

  return {
    inputType: resolvedQuery.inputType,
    searchText: resolvedQuery.searchTexts[0],
    label: resolvedQuery.label || pelotasResult.display_name,
    latitude: Number(pelotasResult.lat),
    longitude: Number(pelotasResult.lon),
    candidates: pelotasResults.map((result) => ({
      label: result.display_name,
      latitude: Number(result.lat),
      longitude: Number(result.lon),
      road: result.address?.road || "",
      suburb: result.address?.suburb || "",
      postcode: result.address?.postcode || ""
    }))
  };
}

async function resolveQuery(query) {
  const cep = query.replace(/\D/g, "");

  if (cep.length === 8 && /^\d{8}$/.test(cep)) {
    return resolveCepQuery(cep);
  }

  return resolveAddressQuery(query);
}

async function resolveCepQuery(cep) {
  const cepData = await lookupCep(cep);

  if (!cepData) {
    throw new Error("Não encontramos esse CEP em Pelotas.");
  }

  const addressParts = [cepData.street, cepData.neighborhood].filter(Boolean);

  if (!addressParts.length) {
    throw new Error("Esse CEP foi encontrado, mas não possui logradouro suficiente para localizar a UBS.");
  }

  return {
    inputType: "cep",
    expectedRoad: cepData.street,
    expectedNeighborhood: cepData.neighborhood,
    expectedPostcodes: [cepData.cep],
    coordinates: cepData.coordinates,
    searchTexts: [
      addressParts.join(", "),
      cepData.street,
      cepData.cep,
      cep
    ].filter(Boolean),
    label: `${formatCep(cepData.cep)} - ${addressParts.join(", ")}, Pelotas, RS`
  };
}

async function resolveAddressQuery(query) {
  const street = extractStreetFromQuery(query);
  const addressMatches = street ? await searchCepByStreet(street) : [];
  const bestMatch = addressMatches[0];

  if (!bestMatch) {
    return {
      inputType: "address",
      searchTexts: [query],
      label: ""
    };
  }

  const queryWithNeighborhood = includesNeighborhood(query, bestMatch.neighborhood)
    ? query
    : `${query}, ${bestMatch.neighborhood}`;

  return {
    inputType: "address",
    expectedRoad: bestMatch.street,
    expectedNeighborhood: bestMatch.neighborhood,
    expectedPostcodes: addressMatches.map((match) => match.cep),
    searchTexts: [
      queryWithNeighborhood,
      `${bestMatch.street}, ${bestMatch.neighborhood}`,
      bestMatch.street,
      query
    ],
    label: ""
  };
}

async function lookupCep(cep) {
  if (cepCache.has(cep)) {
    return cepCache.get(cep);
  }

  const lookups = [lookupCepViaCep, lookupCepBrasilApi, lookupCepOpenCep];

  for (const lookup of lookups) {
    try {
      const result = await lookup(cep);

      if (result && normalize(result.city) === "pelotas" && normalize(result.state) === "rs") {
        cepCache.set(cep, result);
        return result;
      }
    } catch {
      // Try the next public CEP source.
    }
  }

  cepCache.set(cep, null);
  return null;
}

async function lookupCepBrasilApi(cep) {
  const data = await fetchJson(`https://brasilapi.com.br/api/cep/v2/${cep}`);
  const coordinates = data.location?.coordinates;

  return {
    cep: data.cep,
    street: data.street,
    neighborhood: data.neighborhood,
    city: data.city,
    state: data.state,
    coordinates:
      Number.isFinite(Number(coordinates?.latitude)) && Number.isFinite(Number(coordinates?.longitude))
        ? {
            latitude: Number(coordinates.latitude),
            longitude: Number(coordinates.longitude)
          }
        : null
  };
}

async function lookupCepViaCep(cep) {
  const data = await fetchJson(`https://viacep.com.br/ws/${cep}/json/`);

  if (data.erro) {
    return null;
  }

  return {
    cep: data.cep,
    street: data.logradouro,
    neighborhood: data.bairro,
    city: data.localidade,
    state: data.uf,
    coordinates: null
  };
}

async function lookupCepOpenCep(cep) {
  const data = await fetchJson(`https://opencep.com/v1/${cep}`);

  return {
    cep: data.cep,
    street: data.logradouro,
    neighborhood: data.bairro,
    city: data.localidade,
    state: data.uf,
    coordinates: null
  };
}

async function searchCepByStreet(street) {
  const cacheKey = normalize(street);

  if (streetCache.has(cacheKey)) {
    return streetCache.get(cacheKey);
  }

  const data = await fetchJson(`https://viacep.com.br/ws/RS/Pelotas/${encodeURIComponent(street)}/json/`);

  if (!Array.isArray(data)) {
    streetCache.set(cacheKey, []);
    return [];
  }

  const matches = data
    .filter((item) => item.logradouro && normalize(item.localidade) === "pelotas" && normalize(item.uf) === "rs")
    .map((item) => ({
      cep: item.cep,
      street: item.logradouro,
      neighborhood: item.bairro
    }));

  streetCache.set(cacheKey, matches);
  return matches;
}

async function searchNominatim(searchTexts) {
  for (const searchText of searchTexts) {
    const params = new URLSearchParams({
      q: `${searchText}, Pelotas, Rio Grande do Sul, Brasil`,
      format: "jsonv2",
      addressdetails: "1",
      limit: "5",
      countrycodes: "br",
      bounded: "1",
      viewbox: PELOTAS_VIEWBOX
    });

    const results = await fetchJson(`${NOMINATIM_SEARCH_URL}?${params.toString()}`);

    if (results.length) {
      return results;
    }
  }

  return [];
}

async function fetchJson(url, timeoutMs = 5000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const headers = { Accept: "application/json" };

    if (typeof window === "undefined") {
      headers["User-Agent"] = "guia-ubs-pelotas/0.0.1";
    }

    const response = await fetch(url, {
      headers,
      signal: controller.signal
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}

function pickBestResult(results, resolvedQuery) {
  if (!resolvedQuery.expectedRoad) {
    return results[0];
  }

  const expectedRoad = normalizeStreet(resolvedQuery.expectedRoad);
  const expectedPostcodes = new Set((resolvedQuery.expectedPostcodes || []).map(normalizeCep));
  const roadMatches = results.filter((result) => normalizeStreet(result.address?.road).includes(expectedRoad));

  if (!roadMatches.length) {
    return null;
  }

  const neighborhood = normalize(resolvedQuery.expectedNeighborhood);
  const neighborhoodMatch = roadMatches.find((result) => normalize(result.address?.suburb).includes(neighborhood));

  if (neighborhoodMatch) {
    return neighborhoodMatch;
  }

  const postcodeMatch = roadMatches.find((result) => expectedPostcodes.has(normalizeCep(result.address?.postcode)));

  return postcodeMatch || null;
}

function isPelotasResult(result) {
  const cityFields = [
    result.address?.city,
    result.address?.town,
    result.address?.municipality,
    result.address?.county,
    result.display_name
  ];

  return cityFields.some((field) => normalize(field).includes("pelotas"));
}

function extractStreetFromQuery(query) {
  return query
    .replace(/\b\d+[a-z]?\b/gi, "")
    .replace(/\b(apto|apartamento|casa|bloco|fundos)\b.*$/i, "")
    .replace(/\s+/g, " ")
    .replace(/,\s*$/, "")
    .trim();
}

function includesNeighborhood(query, neighborhood) {
  return Boolean(neighborhood) && normalize(query).includes(normalize(neighborhood));
}

function formatCep(value) {
  const cep = normalizeCep(value);
  return cep.length === 8 ? `${cep.slice(0, 5)}-${cep.slice(5)}` : value;
}

function normalizeCep(value) {
  return String(value ?? "").replace(/\D/g, "");
}

function normalize(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function normalizeStreet(value) {
  return normalize(value).replace(/\b(rua|avenida|av|travessa|tv|doutor|dr|professor|prof)\b/g, "").replace(/\s+/g, " ").trim();
}
