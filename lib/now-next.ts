import type { ItineraryItem } from "./types";
import type { LocalTime } from "./date";

export type NowNext =
  | { kind: "before" } // 여행 시작 전
  | { kind: "now" | "next"; item: ItineraryItem; items: ItineraryItem[]; following: ItineraryItem | null }
  | { kind: "tomorrow"; item: ItineraryItem } // 오늘은 끝, 다음 날 첫 일정
  | { kind: "after" }; // 남은 일정 없음

// "9:30" 도 비교할 수 있게 "09:30" 으로. 시각이 아니면 null
export function clock(time: string | null | undefined): string | null {
  const m = time?.trim().match(/^(\d{1,2}):(\d{2})/);
  return m ? `${m[1].padStart(2, "0")}:${m[2]}` : null;
}

// 시간순. 시간이 없는 일정은 맨 뒤
export function byTime(a: ItineraryItem, b: ItineraryItem): number {
  return (
    (clock(a.time) ?? "99").localeCompare(clock(b.time) ?? "99") || (a.sort_order ?? 0) - (b.sort_order ?? 0)
  );
}

// 지금 화면에 보여줄 일정을 고르고 같은 시작 시각의 일정은 함께 묶는다.
// foldOptional: 오늘 남은 선택 일정은 건너뛴다 ("오늘은 여기까지")
export function pickNowNext(
  items: ItineraryItem[],
  startDate: string | null,
  now: LocalTime,
  foldOptional = false
): NowNext {
  if (startDate && now.date < startDate) return { kind: "before" };

  const today = items
    .filter((x) => x.day_date === now.date && !(foldOptional && x.is_optional && !x.visited_at))
    .sort(byTime);

  // 시작 시각이 지난 마지막 일정이 현재 칸이다 (도장 여부와 무관)
  let current = -1;
  today.forEach((x, i) => {
    const start = clock(x.time);
    if (start && start <= now.time) current = i;
  });

  const groupAt = (i: number) => today.filter((x) =>
    !x.visited_at && (clock(today[i].time) ? clock(x.time) === clock(today[i].time) : x.id === today[i].id)
  );
  const pick = (kind: "now" | "next", i: number): NowNext => {
    const group = groupAt(i);
    return { kind, item: group[0], items: group,
      following: today.slice(i + 1).find((x) => !x.visited_at && !group.includes(x)) ?? null };
  };

  if (current >= 0 && groupAt(current).length > 0) {
    // 하루의 마지막 일정은 끝 시각이 지나면 끝난 것으로 본다. 끝이 시작보다 이르면 자정을 넘긴 일정
    const start = clock(today[current].time)!;
    const end = clock(today[current].end_time);
    const over = current === today.length - 1 && end !== null && end > start && end <= now.time;
    if (!over) return pick("now", current);
  }
  const next = today.findIndex((x, i) => i > current && !x.visited_at);
  if (next >= 0) return pick("next", next);

  const later = items
    .filter((x) => x.day_date && x.day_date > now.date && !x.visited_at)
    .sort((a, b) => a.day_date!.localeCompare(b.day_date!) || byTime(a, b))[0];
  return later ? { kind: "tomorrow", item: later } : { kind: "after" };
}
