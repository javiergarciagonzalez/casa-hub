export function formatKitchenTime(date: Date): string {
  return date.toLocaleTimeString("es-ES", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function formatKitchenSeconds(date: Date): string {
  return date.toLocaleTimeString("es-ES", {
    second: "2-digit",
  }).padStart(2, "0");
}

export function formatKitchenDate(date: Date): string {
  const formatted = date.toLocaleDateString("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function formatShortWeekday(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(y, m - 1, d);
  const short = date.toLocaleDateString("es-ES", { weekday: "short" });
  return short.charAt(0).toUpperCase() + short.slice(1).replace(".", "");
}

export function getTodayIsoDate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getDaysDifference(targetIsoDate: string, fromDate: Date = new Date()): number {
  const todayStr = getTodayIsoDate(fromDate);
  const [ty, tm, td] = todayStr.split("-").map(Number);
  const [y, m, d] = targetIsoDate.split("-").map(Number);
  if (!ty || !tm || !td || !y || !m || !d) return 999;
  const todayMs = new Date(ty, tm - 1, td).getTime();
  const targetMs = new Date(y, m - 1, d).getTime();
  return Math.round((targetMs - todayMs) / (1000 * 60 * 60 * 24));
}
