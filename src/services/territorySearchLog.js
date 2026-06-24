const STORAGE_KEY = "guia-ubs-pelotas-search-issues";
const MAX_LOGS = 80;

export function logTerritorySearchIssue(issue) {
  if (typeof window === "undefined") {
    return;
  }

  const logs = getTerritorySearchLogs();
  const nextLog = {
    id: crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    createdAt: new Date().toISOString(),
    ...issue
  };

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify([nextLog, ...logs].slice(0, MAX_LOGS)));
}

export function getTerritorySearchLogs() {
  if (typeof window === "undefined") {
    return [];
  }

  try {
    const logs = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(logs) ? logs : [];
  } catch {
    return [];
  }
}

export function clearTerritorySearchLogs() {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.removeItem(STORAGE_KEY);
}

export function downloadTerritorySearchLogs() {
  if (typeof window === "undefined") {
    return;
  }

  const logs = getTerritorySearchLogs();
  const blob = new Blob([JSON.stringify(logs, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `logs-busca-ubs-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
}
