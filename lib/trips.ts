import { dateRange } from "@/lib/date";
import type { Itinerary, ItineraryItem } from "@/lib/types";

// 여행 기간과 일정에 나오는 날짜. 날짜 없는 일정은 빼고 돌려준다
export function tripDays(trip: Itinerary, items: ItineraryItem[]): string[] {
  const range = trip.start_date ? dateRange(trip.start_date, trip.end_date || trip.start_date) : [];
  return [...new Set([...range, ...items.flatMap((x) => x.day_date || [])])].sort();
}

// 현재 여행: 기억한 선택 > 오늘이 포함된 여행 > 가장 가까운 예정 여행 > 가장 최근 여행
export function chooseTrip(trips: Itinerary[], rememberedId: string | null, today: string): Itinerary | null {
  const remembered = trips.find((t) => t.id === rememberedId);
  if (remembered) return remembered;
  const dated = trips
    .filter((t) => t.start_date)
    .sort((a, b) => a.start_date!.localeCompare(b.start_date!));
  return (
    dated.find((t) => t.start_date! <= today && today <= (t.end_date || t.start_date!)) ||
    dated.find((t) => t.start_date! > today) ||
    dated[dated.length - 1] ||
    trips[0] ||
    null
  );
}
