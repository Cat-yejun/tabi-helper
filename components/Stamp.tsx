import { stampLabel } from "@/lib/trip-items";
import { toTokyo } from "@/lib/date";
import type { ItineraryItem } from "@/lib/types";

const INKS = ["#BE3527", "#2B4C8C", "#1C7A72", "#6B4A8C"];
const SHAPES = [
  <><circle cx="50" cy="50" r="45" /><circle cx="50" cy="50" r="38" strokeWidth="1.300" /></>,
  <><rect x="5" y="19" width="90" height="62" rx="6" /><rect x="10.500" y="24.500" width="79" height="51" rx="3" strokeWidth="1.300" /></>,
  <><ellipse cx="50" cy="50" rx="46" ry="33" /><ellipse cx="50" cy="50" rx="40" ry="27" strokeWidth="1.300" /></>,
  <><path d="M27 10H73L96 50 73 90H27L4 50z" /><path d="M31 17H69L88 50 69 83H31L12 50z" strokeWidth="1.300" /></>,
];

// 일정 ID 로 모양, 잉크, 기울기를 정해 같은 곳은 늘 같은 도장이 나온다
function hash(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  h ^= h >>> 15;
  return Math.imul(h, 2246822507) >>> 0;
}

export default function Stamp({ item, size = 70 }: { item: Pick<ItineraryItem, "id" | "place" | "map_query" | "visited_at">; size?: number }) {
  const h = hash(item.id);
  const label = stampLabel(item);
  const width = [...label].reduce((w, c) => w + (/[\x20-\x7e]/.test(c) ? 0.6 : 1), 0);
  const date = item.visited_at ? toTokyo(new Date(item.visited_at)).date.slice(5).replace("-", ".") : "";
  return (
    <svg
      viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={`${item.place} 방문 도장`}
      className="stamp" style={{ color: INKS[(h >>> 4) % 4], transform: `rotate(${((h >>> 8) % 29) - 14}deg)` }}
    >
      <g filter="url(#ink)">
        <g fill="none" stroke="currentColor" strokeWidth="3">{SHAPES[h % 4]}</g>
        <text x="50" y="50" fontSize={Math.min(21, 68 / width)}>{label}</text>
        <text x="50" y="66" fontSize="11.500">{date}</text>
      </g>
    </svg>
  );
}

// 도장의 번진 잉크. 화면에 한 번만 둔다
export function InkFilter() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden="true">
      <filter id="ink" x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="3" seed="7" result="n" />
        <feDisplacementMap in="SourceGraphic" in2="n" scale="1.200" result="d" />
        <feColorMatrix in="n" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -3.200 3.050" result="m" />
        <feComposite in="d" in2="m" operator="in" />
      </filter>
    </svg>
  );
}
