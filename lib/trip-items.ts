import type { Alternative, ItineraryItem } from "./types";

export const BOOKING_LABEL = {
  none: "예약 없음",
  needed: "예약 전",
  booked: "예약 완료",
  walk_in: "현장 대기",
} as const;

// "A역 → B역 (JR 이동)" 처럼 적힌 이동 일정은 도착지만 남긴다
export function cleanPlaceName(name: string): string {
  return (name.split(/→|->/).pop() || name).replace(/\([^)]*\)/g, "").trim();
}

// 지도 검색어. 주소는 AI가 장소와 다르게 채우는 경우가 많아 쓰지 않는다
export const placeQuery = (x: Pick<ItineraryItem, "map_query" | "place">): string =>
  x.map_query?.trim() || cleanPlaceName(x.place);

// 출발지를 비우면 구글 지도가 현재 위치에서 시작한다
export const transitUrl = (destination: string): string =>
  `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}&travelmode=transit`;

export const mapUrl = (place: string): string =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;

// 영업시간을 확인해야 하는 식당·카페인지 (호텔 조식 제외)
export function needsHoursCheck(x: ItineraryItem, today: string): boolean {
  if (x.hours_checked || x.visited_at || !x.day_date || x.day_date < today) return false;
  const text = `${x.place} ${x.map_query || ""}`;
  if (/조식/.test(text)) return false;
  return x.category === "식사" || /카페|커피|다방|찻집|재즈|喫茶|カフェ|cafe|coffee|jazz/i.test(text);
}

export function hoursLabel(x: ItineraryItem): string {
  const md = x.day_date?.slice(5) || "";
  return md >= "12-25" || (md && md <= "01-05") ? "연말 영업 확인 전" : "영업시간 확인 전";
}

// index 번째 대안과 원래 장소를 맞바꾼 변경분. 같은 index 로 한 번 더 부르면 원래대로 돌아온다.
// 예약 상태도 장소를 따라간다: 원래 식당의 "예약 완료"가 대안에 남으면 안 된다.
export function swapAlternative(x: ItineraryItem, index: number): Partial<ItineraryItem> {
  const alt = x.alternatives[index];
  const original: Alternative = {
    name: x.place, map_query: x.map_query, price_text: x.price_text, note: x.note,
    links: x.links, booking_status: x.booking_status, booking_time: x.booking_time, booking_note: x.booking_note,
    address: x.address, lat: x.lat, lng: x.lng, photo_url: x.photo_url,
  };
  return {
    place: alt.name,
    map_query: alt.map_query ?? null,
    price_text: alt.price_text ?? null,
    note: alt.note ?? null,
    links: alt.links ?? [],
    booking_status: alt.booking_status ?? "none",
    booking_time: alt.booking_time ?? null,
    booking_note: alt.booking_note ?? null,
    address: alt.address ?? null,
    lat: alt.lat ?? null,
    lng: alt.lng ?? null,
    photo_url: alt.photo_url ?? null,
    alternatives: x.alternatives.map((a, i) => (i === index ? original : a)),
    hours_checked: false,
  };
}

// 예약이 필요한 상태에서만 예약 시간과 번호를 적는다
export const takesBooking = (x: Pick<Partial<ItineraryItem>, "booking_status">): boolean =>
  x.booking_status === "needed" || x.booking_status === "booked";

// 하루를 대표하는 제목: 그날의 주요 볼거리 두 곳
export function dayTitle(items: ItineraryItem[]): string {
  const main = items.filter((x) => !x.is_optional && x.category !== "이동" && x.category !== "숙박");
  const sights = main.filter((x) => x.category === "관광");
  const names = (sights.length ? sights : main).slice(0, 2)
    .map((x) => cleanPlaceName(x.place).split(/[와과]\s|에서\s|,/)[0].trim());
  return names.join(", ") || items[0]?.place || "아직 비어 있어요";
}

// 도장에 새길 지명: 검색어 앞쪽의 한자, 없으면 첫 낱말
export function stampLabel(x: Pick<ItineraryItem, "map_query" | "place">): string {
  const q = placeQuery(x);
  return q.match(/^\p{Script=Han}{2,4}/u)?.[0] || q.split(/\s/)[0].slice(0, 7);
}
