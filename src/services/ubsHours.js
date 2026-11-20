// "Dentro do horário agora", a partir do horário cadastrado de cada UBS.
// Os dados não dizem os dias da semana nem feriados, então só damos o estado de
// segunda a sexta e sempre lembramos de confirmar por telefone.

const TIME = String.raw`(\d{1,2})\s*(?:h|:)\s*(\d{2})?\s*h?`;
const RANGE = new RegExp(`${TIME}\\s*(?:às|as|a|-|até)\\s*${TIME}`, "gi");

function toMinutes(hours, minutes) {
  const h = Number(hours);
  const m = Number(minutes || 0);
  if (h > 24 || m > 59) return null;
  return h * 60 + m;
}

// "13h às 17h UBAI 18h às 00h" -> [{ start: 780, end: 1020 }, { start: 1080, end: 1440, extended: true }]
export function parseHours(lines = []) {
  const ranges = [];
  for (const line of lines) {
    const ubaiAt = line.search(/ubai/i);
    for (const match of line.matchAll(RANGE)) {
      const start = toMinutes(match[1], match[2]);
      let end = toMinutes(match[3], match[4]);
      if (start === null || end === null) continue;
      if (end === 0) end = 24 * 60; // "00h" = meia-noite
      if (end <= start) continue;
      ranges.push({ start, end, extended: ubaiAt !== -1 && match.index > ubaiAt });
    }
  }
  return ranges.sort((a, b) => a.start - b.start);
}

export function formatTime(minutes) {
  const h = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  return m ? `${h}h${String(m).padStart(2, "0")}` : `${h}h`;
}

// { state: "open" | "closed" | "unknown", ... } para o momento informado (padrão: agora)
export function hoursStatus(lines, now = new Date()) {
  const day = now.getDay();
  if (day === 0 || day === 6) return { state: "unknown", reason: "weekend" };
  const ranges = parseHours(lines);
  if (!ranges.length) return { state: "unknown", reason: "unparsed" };
  const minutes = now.getHours() * 60 + now.getMinutes();
  const current = ranges.find((r) => minutes >= r.start && minutes < r.end);
  if (current) {
    // Turnos colados (ex.: até 17h e UBAI das 17h) contam como um só
    let end = current.end;
    for (const r of ranges) if (r.start <= end && r.end > end) end = r.end;
    return { state: "open", until: end, extended: current.extended };
  }
  const next = ranges.find((r) => r.start > minutes);
  return next ? { state: "closed", opensAt: next.start } : { state: "closed", opensAt: null };
}
