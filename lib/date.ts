const TOKYO = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Tokyo",
  year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

export type LocalTime = { date: string; time: string }; // "YYYY-MM-DD", "HH:MM"

// 기기 시간대와 상관없이 일본 날짜와 시각
export function toTokyo(at: Date): LocalTime {
  const p = Object.fromEntries(TOKYO.formatToParts(at).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}
export const nowInTokyo = (): LocalTime => toTokyo(new Date());
export const todayInTokyo = (): string => nowInTokyo().date;

const DAY_MS = 86_400_000;
const utc = (date: string) => Date.parse(`${date}T00:00:00Z`);

// b - a (일)
export const daysBetween = (a: string, b: string): number => Math.round((utc(b) - utc(a)) / DAY_MS);

export function dateRange(start: string, end: string): string[] {
  const n = daysBetween(start, end);
  return Array.from({ length: Math.max(0, n) + 1 }, (_, i) =>
    new Date(utc(start) + i * DAY_MS).toISOString().slice(0, 10)
  );
}

// "12월 28일 월요일"
export const formatDay = (date: string): string =>
  new Intl.DateTimeFormat("ko-KR", { timeZone: "UTC", month: "long", day: "numeric", weekday: "long" }).format(utc(date));

export const formatMonthDay = (date: string | null | undefined): string =>
  date && /^\d{4}-\d{2}-\d{2}$/.test(date)
    ? new Intl.DateTimeFormat("ko-KR", { timeZone: "UTC", month: "long", day: "numeric" }).format(utc(date))
    : "날짜 미정";
