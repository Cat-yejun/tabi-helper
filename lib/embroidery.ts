// 자수 그림 경로는 여기에만 둔다. 같은 이름의 파일로 바꾸면 전체에 반영된다.
const at = (name: string) => `/embroidery/${name}.webp`;

export const EMBLEM = at("cover-emblem");

const PATCHES = {
  record: { src: at("patch-record"), alt: "레코드 자수 패치" },
  tower: { src: at("patch-tower"), alt: "도쿄타워 자수 패치" },
  coffee: { src: at("patch-coffee"), alt: "커피 자수 패치" },
  station: { src: at("patch-station"), alt: "붉은 벽돌 역 자수 패치" },
};
const TOKYO = [PATCHES.record, PATCHES.tower, PATCHES.coffee, PATCHES.station];
const ANYWHERE = [PATCHES.station, PATCHES.coffee, PATCHES.record];

export function patchFor(dayIndex: number, city?: string | null) {
  const set = /도쿄|東京|tokyo/i.test(city || "") ? TOKYO : ANYWHERE;
  return set[Math.max(0, dayIndex) % set.length];
}

// 천 책갈피 색 (globals.css 의 .idx-*). 다섯째 날부터 반복한다
export const TAB_COLORS = ["red", "gold", "teal", "navy"] as const;
