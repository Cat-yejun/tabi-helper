import type { LocalTime } from "./date";
import { clock, pickNowNext } from "./now-next.ts";
import type { ItineraryItem } from "./types";

export type Phase = "past" | "now" | "next" | "later";
export type Pin = { lat: number; lng: number; numbers: number[]; items: ItineraryItem[]; phase: Phase };

// 지도에 번호를 붙일 곳. 이동은 도착지가 다음 일정과 겹치므로 하루의 처음과 끝만 넣는다
export const routeStops = (list: ItineraryItem[]): ItineraryItem[] =>
  list.filter((x, i) => x.category !== "이동" || i === 0 || i === list.length - 1);

// 시간순으로 정리한 하루(list)의 일정마다 지난 일정, 지금, 다음을 정한다
export function phasesOf(
  list: ItineraryItem[], day: string, startDate: string | null, now: LocalTime, folded: boolean
): Map<string, Phase> {
  const all = (phase: Phase) => new Map(list.map((x) => [x.id, x.visited_at ? "past" : phase] as const));
  if (day !== now.date) return all(day < now.date ? "past" : "later");
  const pick = pickNowNext(list, startDate, now, folded);
  if (pick.kind === "before") return all("later");
  if (pick.kind === "tomorrow" || pick.kind === "after") return all("past");

  const nowIds = pick.kind === "now" ? pick.items.map((x) => x.id) : [];
  const nextIds = pick.kind === "now" ? (pick.following ? [pick.following.id] : []) : pick.items.map((x) => x.id);
  const from = list.findIndex((x) => x.id === pick.item.id);
  return new Map(list.map((x, i) => [
    x.id,
    nowIds.includes(x.id) ? "now" : nextIds.includes(x.id) ? "next" : i < from || x.visited_at ? "past" : "later",
  ] as const));
}

// 번호 붙은 곳을 같은 장소끼리 묶는다. 호텔처럼 여러 번 들르면 번호가 여러 개다
export function routePins(list: ItineraryItem[], phases: Map<string, Phase>): { pins: Pin[]; path: Pin[] } {
  const stops = routeStops(list);
  const pins = new Map<string, Pin>();
  const path: Pin[] = [];
  // 다음 일정이 이동이면 지도에서는 그다음에 닿는 곳이 '다음'이다
  const heading = list.findIndex((x) => phases.get(x.id) === "next" || (phases.get(x.id) === "now" && !stops.includes(x)));
  const nextId = heading < 0 ? null : stops.find((x) => list.indexOf(x) >= heading && !x.visited_at && phases.get(x.id) !== "now")?.id;

  stops.forEach((x, i) => {
    if (x.lat == null || x.lng == null) return;
    const phase = x.id === nextId ? "next" : phases.get(x.id)!;
    const key = `${x.lat.toFixed(4)},${x.lng.toFixed(4)}`;
    const pin = pins.get(key) ?? { lat: x.lat, lng: x.lng, numbers: [], items: [], phase: "past" };
    pin.numbers.push(i + 1);
    pin.items.push(x);
    const order: Phase[] = ["past", "later", "next", "now"];
    if (order.indexOf(phase) > order.indexOf(pin.phase)) pin.phase = phase;
    pins.set(key, pin);
    path.push({ ...pin, numbers: [i + 1], items: [x], phase });
  });
  return { pins: [...pins.values()], path };
}

// 지금 일정이 끝나기까지, 또는 다음 일정이 시작하기까지 남은 시간
export function timeLeft(list: ItineraryItem[], phases: Map<string, Phase>, now: LocalTime): string {
  const current = list.find((x) => phases.get(x.id) === "now");
  const next = list.find((x) => phases.get(x.id) === "next");
  const end = clock(current?.end_time);
  const target = end && end > now.time ? end : clock(next?.time);
  if (!target || target <= now.time) return "";
  const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  const left = minutes(target) - minutes(now.time);
  return left < 60 ? `${left}분` : `${Math.floor(left / 60)}시간${left % 60 ? ` ${left % 60}분` : ""}`;
}
