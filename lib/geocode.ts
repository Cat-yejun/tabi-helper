"use client";

type Place = { lat: number; lng: number };
const GAP_MS = 1100; // OpenStreetMap 검색은 1초에 한 번만 쓸 수 있다
const missing = new Set<string>(); // 못 찾은 곳은 앱을 다시 열 때까지 묻지 않는다
let turn: Promise<unknown> = Promise.resolve();

// 장소 이름으로 좌표를 찾는다. 없거나 연결이 안 되면 null
export function findPlace(query: string): Promise<Place | null> {
  if (missing.has(query)) return Promise.resolve(null);
  const result = turn.then(() => search(query)).catch(() => null);
  turn = result.then(() => new Promise((resolve) => setTimeout(resolve, GAP_MS)));
  return result;
}

async function search(query: string): Promise<Place | null> {
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=jp&q=${encodeURIComponent(query)}`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const [hit] = (await res.json()) as { lat: string; lon: string }[];
  if (hit) return { lat: Number(hit.lat), lng: Number(hit.lon) };
  missing.add(query);
  return null;
}
