// Registro de problemas da busca de UBS por endereço, só neste navegador.
// Serve para a equipe entender onde a busca falha, SEM guardar o endereço:
// num computador compartilhado (ex.: o da UBS), a próxima pessoa não deve
// conseguir ver o que a anterior digitou.

const STORAGE_KEY = "guia-ubs-pelotas-search-issues";
const MAX_LOGS = 80;
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // apaga sozinho depois de 7 dias

// Únicos campos que podem ser gravados. Tudo o que pode identificar o endereço
// (texto digitado, endereço encontrado no mapa, UBS resultante, candidatos) fica de fora.
const ALLOWED_FIELDS = ["reason", "inputType", "confidence", "status", "territory", "error"];

function sanitize(issue) {
  const clean = {};
  for (const field of ALLOWED_FIELDS) {
    const value = issue?.[field];
    if (typeof value === "string" && value) clean[field] = value.slice(0, 160);
  }
  return clean;
}

function storage() {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

function readRaw() {
  try {
    const logs = JSON.parse(storage()?.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(logs) ? logs : [];
  } catch {
    return [];
  }
}

function write(logs) {
  try {
    if (logs.length) storage()?.setItem(STORAGE_KEY, JSON.stringify(logs));
    else storage()?.removeItem(STORAGE_KEY);
  } catch {
    // Armazenamento bloqueado: a busca continua funcionando, só não registra.
  }
}

// Remove registros vencidos e limpa registros antigos que ainda tenham o endereço.
function prune(logs, now = Date.now()) {
  return logs
    .filter((log) => {
      const time = Date.parse(log?.createdAt);
      return Number.isFinite(time) && now - time < MAX_AGE_MS;
    })
    .map((log) => ({ id: log.id, createdAt: log.createdAt, ...sanitize(log) }))
    .slice(0, MAX_LOGS);
}

export function logTerritorySearchIssue(issue, now = Date.now()) {
  if (!storage()) return;
  const nextLog = {
    id: globalThis.crypto?.randomUUID?.() || `${now}-${Math.random().toString(16).slice(2)}`,
    createdAt: new Date(now).toISOString(),
    ...sanitize(issue)
  };
  write(prune([nextLog, ...readRaw()], now));
}

export function getTerritorySearchLogs(now = Date.now()) {
  const logs = prune(readRaw(), now);
  write(logs);
  return logs;
}

export function clearTerritorySearchLogs() {
  write([]);
}

export function downloadTerritorySearchLogs() {
  if (typeof window === "undefined") return;
  const logs = getTerritorySearchLogs();
  const blob = new Blob([JSON.stringify(logs, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `logs-busca-ubs-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

// Ao abrir o site, já limpa o que estiver vencido ou com endereço de versões anteriores.
if (storage()) getTerritorySearchLogs();
