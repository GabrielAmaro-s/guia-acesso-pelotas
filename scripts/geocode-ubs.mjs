// Gera src/data/ubsLocations.json com o ponto de cada UBS no mapa.
// Uso: npm run geocode:ubs   (precisa de internet; leva cerca de 1 minuto)
//
// Consulta o Nominatim (OpenStreetMap), respeitando o limite de 1 pedido por
// segundo. Um ponto só vira "confirmado" quando cai dentro do território da
// própria UBS; os demais ficam como "revisar" e NÃO aparecem no mapa até alguém
// conferir e mudar para "manual". Pontos "manual" nunca são sobrescritos.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { geometryContainsPoint } from "../src/services/geometry.js";

const ubsData = JSON.parse(readFileSync("src/data/ubsData.json", "utf8"));
const { territories } = JSON.parse(readFileSync("src/data/ubsTerritories.json", "utf8"));
const OUT = "src/data/ubsLocations.json";
const previous = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : [];
const byName = new Map(previous.map((p) => [p.name, p]));

// Retângulo em volta de Pelotas para não aceitar endereços de outras cidades
const VIEWBOX = "-52.65,-31.55,-52.10,-31.90";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function insideOwnTerritory(name, latitude, longitude) {
  return territories
    .filter((t) => t.match?.ubsDataName === name)
    .some((t) => geometryContainsPoint(t.geometry, [longitude, latitude]));
}

function cleanAddress(address) {
  // "Rua X, nº 344 Três Vendas" -> "Rua X, 344"; tira observações entre barras e parênteses
  return address
    .split("/")[0]
    .replace(/\(.*?\)/g, "")
    .replace(/n[ºo°]\s*/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

async function geocode(query) {
  const params = new URLSearchParams({
    q: `${query}, Pelotas, RS, Brasil`, format: "jsonv2", limit: "3",
    countrycodes: "br", viewbox: VIEWBOX, bounded: "1"
  });
  const response = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, {
    headers: { "User-Agent": "guia-acesso-pelotas/1.0 (geocodificacao das UBSs)", "Accept-Language": "pt-BR" }
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

const result = [];
let confirmed = 0, review = 0, kept = 0, missing = 0;

for (const ubs of ubsData) {
  const old = byName.get(ubs.name);
  if (old?.status === "manual") { result.push(old); kept++; continue; }

  const tries = [cleanAddress(ubs.address), ubs.cep?.split("/")[0]?.trim()].filter(Boolean);
  let best = null;
  for (const query of tries) {
    try {
      const hits = await geocode(query);
      await sleep(1100);
      for (const hit of hits) {
        const latitude = Number(hit.lat), longitude = Number(hit.lon);
        const inside = insideOwnTerritory(ubs.name, latitude, longitude);
        if (!best || (inside && best.status !== "confirmado")) {
          best = { name: ubs.name, latitude, longitude, status: inside ? "confirmado" : "revisar", geocodedAs: hit.display_name, query };
        }
        if (inside) break;
      }
      if (best?.status === "confirmado") break;
    } catch (error) {
      console.warn(`  ${ubs.name}: ${error.message}`);
      await sleep(2000);
    }
  }

  if (!best) { missing++; console.log(`SEM PONTO  ${ubs.name}`); continue; }
  if (best.status === "confirmado") confirmed++; else review++;
  console.log(`${best.status === "confirmado" ? "OK        " : "REVISAR   "} ${ubs.name}  (${best.geocodedAs.slice(0, 70)})`);
  result.push(best);
}

result.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
writeFileSync(OUT, JSON.stringify(result, null, 2) + "\n");
console.log(`\n${confirmed} confirmados, ${review} para revisar, ${kept} manuais mantidos, ${missing} sem ponto.`);
console.log(`Arquivo: ${OUT}. Para aprovar um ponto revisado, confira no mapa e troque "revisar" por "manual".`);
