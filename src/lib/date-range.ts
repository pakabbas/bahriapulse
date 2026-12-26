export type DatePreset = "today" | "3d" | "7d" | "month" | "3m" | "custom";

export const DATE_PRESETS: { key: DatePreset; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "3d", label: "3 days" },
  { key: "7d", label: "7 days" },
  { key: "month", label: "This month" },
  { key: "3m", label: "3 months" },
  { key: "custom", label: "Custom" },
];

const PKT = "Asia/Karachi";

export function pktYmd(date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: PKT,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function addDaysYmd(ymd: string, days: number): string {
  const d = new Date(ymd + "T12:00:00+05:00");
  d.setUTCDate(d.getUTCDate() + days);
  return pktYmd(d);
}

function addMonthsYmd(ymd: string, months: number): string {
  const [y, m, day] = ymd.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + months, 1));
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  const clamped = Math.min(day, last);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(clamped).padStart(2, "0")}`;
}

export function startOfPktDay(ymd: string): Date {
  return new Date(ymd + "T00:00:00+05:00");
}

export function endOfPktDay(ymd: string): Date {
  return new Date(ymd + "T23:59:59.999+05:00");
}

export function rangeForPreset(
  preset: DatePreset,
  custom?: { start: string; end: string }
): { from: Date; to: Date; startYmd: string; endYmd: string } {
  const today = pktYmd();
  if (preset === "custom" && custom?.start && custom?.end) {
    const startYmd = custom.start <= custom.end ? custom.start : custom.end;
    const endYmd = custom.start <= custom.end ? custom.end : custom.start;
    return { from: startOfPktDay(startYmd), to: endOfPktDay(endYmd), startYmd, endYmd };
  }
  if (preset === "today") {
    return { from: startOfPktDay(today), to: endOfPktDay(today), startYmd: today, endYmd: today };
  }
  if (preset === "3d") {
    const startYmd = addDaysYmd(today, -2);
    return { from: startOfPktDay(startYmd), to: endOfPktDay(today), startYmd, endYmd: today };
  }
  if (preset === "7d") {
    const startYmd = addDaysYmd(today, -6);
    return { from: startOfPktDay(startYmd), to: endOfPktDay(today), startYmd, endYmd: today };
  }
  if (preset === "3m") {
    const startYmd = addMonthsYmd(today, -3);
    return { from: startOfPktDay(startYmd), to: endOfPktDay(today), startYmd, endYmd: today };
  }
  const startYmd = today.slice(0, 8) + "01";
  return { from: startOfPktDay(startYmd), to: endOfPktDay(today), startYmd, endYmd: today };
}

export function inDateRange(iso: string | null | undefined, from: Date, to: Date): boolean {
  if (!iso) return false;
  const t = new Date(iso).getTime();
  return !isNaN(t) && t >= from.getTime() && t <= to.getTime();
}
