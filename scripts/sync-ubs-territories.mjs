import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { generateUbsTerritoriesPayload } from "./lib/ubs-territories-generator.mjs";

const CURRENT_PATH = path.resolve("src/data/ubsTerritories.json");
const REPORT_DIR = path.resolve("docs/territory-sync");
const REPORT_PATH = path.join(REPORT_DIR, `sync-${new Date().toISOString().slice(0, 10)}.md`);

const currentPayload = JSON.parse(await readFile(CURRENT_PATH, "utf8"));
const nextPayload = await generateUbsTerritoriesPayload();
const diff = diffTerritories(currentPayload, nextPayload);
const report = buildReport(currentPayload, nextPayload, diff);

await mkdir(REPORT_DIR, { recursive: true });
await writeFile(REPORT_PATH, report, "utf8");

console.log(`Relatório gerado: ${path.relative(process.cwd(), REPORT_PATH)}`);
console.log(`Novos territórios: ${diff.added.length}`);
console.log(`Territórios removidos: ${diff.removed.length}`);
console.log(`Territórios alterados: ${diff.changed.length}`);
console.log(`Mudanças críticas: ${diff.critical.length}`);

if (diff.critical.length) {
  console.log("Atenção: há mudanças críticas. Revise o relatório antes de publicar.");
}

function diffTerritories(currentPayload, nextPayload) {
  const currentById = new Map(currentPayload.territories.map((territory) => [territory.id, territory]));
  const nextById = new Map(nextPayload.territories.map((territory) => [territory.id, territory]));
  const added = [];
  const removed = [];
  const changed = [];
  const critical = [];

  for (const territory of nextPayload.territories) {
    const previous = currentById.get(territory.id);

    if (!previous) {
      added.push(summarizeTerritory(territory));
      critical.push(`Novo território: ${territory.sourceName}`);
      continue;
    }

    const changes = compareTerritory(previous, territory);

    if (changes.length) {
      changed.push({
        id: territory.id,
        sourceName: territory.sourceName,
        changes
      });

      if (changes.some((change) => change.critical)) {
        critical.push(`Alteração crítica em ${territory.sourceName}`);
      }
    }
  }

  for (const territory of currentPayload.territories) {
    if (!nextById.has(territory.id)) {
      removed.push(summarizeTerritory(territory));
      critical.push(`Território removido: ${territory.sourceName}`);
    }
  }

  return { added, removed, changed, critical };
}

function compareTerritory(previous, next) {
  const changes = [];
  const previousSignature = geometrySignature(previous.geometry);
  const nextSignature = geometrySignature(next.geometry);

  addChange(changes, "Nome no mapa", previous.sourceName, next.sourceName, true);
  addChange(changes, "Distrito", previous.district, next.district, true);
  addChange(changes, "Status", previous.status, next.status, true);
  addChange(changes, "UBS vinculada", previous.match?.ubsDataName || "", next.match?.ubsDataName || "", true);
  addChange(changes, "Confiança do vínculo", previous.match?.confidence || "", next.match?.confidence || "", false);
  addChange(changes, "Tipo de geometria", previous.geometry?.type, next.geometry?.type, true);
  addChange(changes, "Assinatura da geometria", previousSignature, nextSignature, true);

  return changes;
}

function addChange(changes, field, before, after, critical) {
  if (before === after) {
    return;
  }

  changes.push({ field, before, after, critical });
}

function geometrySignature(geometry) {
  const coordinates = flattenCoordinates(geometry.coordinates);
  const bounds = coordinates.reduce(
    (acc, [longitude, latitude]) => ({
      minLongitude: Math.min(acc.minLongitude, longitude),
      maxLongitude: Math.max(acc.maxLongitude, longitude),
      minLatitude: Math.min(acc.minLatitude, latitude),
      maxLatitude: Math.max(acc.maxLatitude, latitude)
    }),
    {
      minLongitude: Infinity,
      maxLongitude: -Infinity,
      minLatitude: Infinity,
      maxLatitude: -Infinity
    }
  );
  const roundedBounds = Object.fromEntries(Object.entries(bounds).map(([key, value]) => [key, Number(value.toFixed(6))]));

  return JSON.stringify({
    points: coordinates.length,
    bounds: roundedBounds,
    checksum: checksum(JSON.stringify(geometry.coordinates))
  });
}

function flattenCoordinates(value) {
  if (!Array.isArray(value)) {
    return [];
  }

  if (typeof value[0] === "number" && typeof value[1] === "number") {
    return [value];
  }

  return value.flatMap(flattenCoordinates);
}

function checksum(value) {
  let hash = 0;

  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }

  return hash.toString(16).padStart(8, "0");
}

function summarizeTerritory(territory) {
  return {
    id: territory.id,
    sourceName: territory.sourceName,
    district: territory.district,
    status: territory.status,
    ubsDataName: territory.match?.ubsDataName || ""
  };
}

function buildReport(currentPayload, nextPayload, diff) {
  return `# Sincronização dos Territórios UBS

Gerado em: ${new Date().toISOString()}

## Resumo

| Item | Atual | Mapa baixado agora |
| --- | ---: | ---: |
| Territórios | ${currentPayload.summary.territories} | ${nextPayload.summary.territories} |
| Ativos | ${currentPayload.summary.active} | ${nextPayload.summary.active} |
| Revisão | ${currentPayload.summary.review} | ${nextPayload.summary.review} |
| Limbo | ${currentPayload.summary.limbo} | ${nextPayload.summary.limbo} |

## Diferenças

- Novos territórios: ${diff.added.length}
- Territórios removidos: ${diff.removed.length}
- Territórios alterados: ${diff.changed.length}
- Mudanças críticas: ${diff.critical.length}

${renderCritical(diff.critical)}

${renderTerritoryList("Novos territórios", diff.added)}

${renderTerritoryList("Territórios removidos", diff.removed)}

${renderChangedTerritories(diff.changed)}

## Próximos passos

1. Revisar este relatório.
2. Se as mudanças forem esperadas, rodar \`npm.cmd run build:territories\`.
3. Rodar \`npm.cmd run validate:ubs-addresses\`.
4. Rodar \`npm.cmd run build\`.
5. Publicar somente após validação.
`;
}

function renderCritical(items) {
  if (!items.length) {
    return "## Mudanças críticas\n\nNenhuma mudança crítica detectada.\n";
  }

  return `## Mudanças críticas\n\n${items.map((item) => `- ${item}`).join("\n")}\n`;
}

function renderTerritoryList(title, items) {
  if (!items.length) {
    return `## ${title}\n\nNenhum.\n`;
  }

  return `## ${title}\n\n| ID | Nome | Distrito | Status | UBS vinculada |\n| --- | --- | --- | --- | --- |\n${items
    .map((item) => `| ${item.id} | ${item.sourceName} | ${item.district} | ${item.status} | ${item.ubsDataName} |`)
    .join("\n")}\n`;
}

function renderChangedTerritories(items) {
  if (!items.length) {
    return "## Territórios alterados\n\nNenhum.\n";
  }

  return `## Territórios alterados\n\n${items
    .map(
      (item) => `### ${item.sourceName}

| Campo | Antes | Depois | Crítico |
| --- | --- | --- | --- |
${item.changes
  .map((change) => `| ${change.field} | ${escapeCell(change.before)} | ${escapeCell(change.after)} | ${change.critical ? "Sim" : "Não"} |`)
  .join("\n")}
`
    )
    .join("\n")}`;
}

function escapeCell(value) {
  return String(value ?? "").replace(/\|/g, "\\|");
}
