"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import type * as MapLibre from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import { useTrip } from "@/components/TripProvider";
import { findPlace } from "@/lib/geocode";
import { routePins, routeStops, type Phase, type Pin } from "@/lib/route";
import { placeQuery } from "@/lib/trip-items";
import type { ItineraryItem } from "@/lib/types";

const STYLE = "https://tiles.openfreemap.org/styles/bright"; // 키가 필요 없는 OpenStreetMap 지도
const FAR_KM = 30; // 공항처럼 먼 곳까지 담으면 시내가 너무 작아진다
const TAG: Partial<Record<Phase, string>> = { now: "지금", next: "다음" };

// 하루 동선 지도. 좌표가 없는 곳은 이름으로 찾아 일정에 저장해 둔다
export default function RouteMap({ list, phases }: { list: ItineraryItem[]; phases: Map<string, Phase> }) {
  const { offline, updateItem } = useTrip();
  const stops = routeStops(list);
  const lost = stops.filter((x) => x.lat == null);
  const lostKey = lost.map((x) => `${x.id}:${placeQuery(x)}`).join("\n");

  useEffect(() => {
    if (offline || !lostKey) return;
    let alive = true;
    (async () => {
      for (const x of lost) {
        const found = await findPlace(placeQuery(x));
        if (!alive) return;
        if (found) return void updateItem(x.id, found); // 저장하면 목록이 바뀌어 다음 곳부터 이어진다
      }
    })();
    return () => { alive = false; };
  }, [lostKey, offline]); // eslint-disable-line react-hooks/exhaustive-deps

  const { pins, path } = routePins(list, phases);
  if (!pins.length) return null;
  return (
    <div className="mb-6">
      <MapView pins={pins} path={path} />
      {lost.length > 0 && (
        <p className="mt-2 text-[14px] text-muted">
          지도에 없는 곳: {lost.map((x) => x.place).join(", ")}. 고치기에서 일본어 이름을 확인해 주세요.
        </p>
      )}
    </div>
  );
}

function MapView({ pins, path }: { pins: Pin[]; path: Pin[] }) {
  const box = useRef<HTMLDivElement>(null);
  const lib = useRef<typeof MapLibre | null>(null);
  const [map, setMap] = useState<MapLibre.Map | null>(null);
  const [styled, setStyled] = useState(false);
  const markers = useRef<MapLibre.Marker[]>([]);
  const me = useRef<MapLibre.Marker | null>(null);
  const [failed, setFailed] = useState(false);
  const [big, setBig] = useState(false);
  const [locating, setLocating] = useState(false);
  const spots = pins.map((p) => `${p.lat},${p.lng}`).join(" ");
  const look = path.map((p) => `${p.numbers}${p.phase}${p.items[0].time}${p.items[0].place}`).join("\n");

  // 지도 부품은 커서 이 화면을 열 때만 가져온다
  useEffect(() => {
    let alive = true;
    let made: MapLibre.Map | null = null;
    import("maplibre-gl").then((m) => {
      if (!alive || !box.current) return;
      lib.current = m;
      made = new m.Map({
        container: box.current, style: STYLE, bounds: frame(pins), fitBoundsOptions: FIT,
        dragRotate: false, pitchWithRotate: false, touchPitch: false, attributionControl: { compact: true },
        // 작은 지도에서는 한 손가락이 화면을 넘기고 두 손가락이 지도를 움직인다
        cooperativeGestures: true,
        locale: {
          "CooperativeGesturesHandler.MobileHelpText": "두 손가락으로 지도를 움직여 주세요",
          "CooperativeGesturesHandler.WindowsHelpText": "Ctrl을 누르고 굴리면 지도가 커져요",
          "CooperativeGesturesHandler.MacHelpText": "⌘를 누르고 굴리면 지도가 커져요",
          "NavigationControl.ZoomIn": "확대", "NavigationControl.ZoomOut": "축소",
        },
      });
      made.touchZoomRotate.disableRotation();
      made.addControl(new m.NavigationControl({ showCompass: false }), "top-right");
      made.on("zoom", () => spread(made!, markers.current));
      made.on("load", () => {
        showKorean(made!);
        setStyled(true);
        // 출처는 처음에 보여준 뒤 접는다. 펼친 채로 두면 작은 지도에서 핀을 가린다
        box.current?.querySelector<HTMLElement>(".maplibregl-compact-show .maplibregl-ctrl-attrib-button")?.click();
      });
      setMap(made);
    }).catch((e) => { console.warn("지도를 열지 못했어요", e); setFailed(true); });
    return () => { alive = false; made?.remove(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!map) return;
    map.resize();
    if (big) map.cooperativeGestures.disable();
    else map.cooperativeGestures.enable();
    map.fitBounds(frame(pins), { ...FIT, animate: false });
  }, [map, big, spots]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!map || !lib.current) return;
    const { Marker, Popup } = lib.current;
    markers.current = pins.map((p) => {
      const tag = TAG[p.phase];
      const el = Object.assign(document.createElement("button"), { type: "button", className: `pin pin-${p.phase}`, textContent: p.numbers.join(", ") });
      if (tag) el.append(Object.assign(document.createElement("b"), { textContent: tag }));
      const names = document.createElement("div");
      for (const x of p.items) names.append(Object.assign(document.createElement("p"), { textContent: `${x.time || ""} ${x.place}`.trim() }));
      const marker = new Marker({ element: el }).setLngLat([p.lng, p.lat])
        .setPopup(new Popup({ closeButton: false, offset: 22, maxWidth: "240px" }).setDOMContent(names)).addTo(map);
      el.setAttribute("aria-label", `${p.numbers.join(", ")}번 ${p.items[0].place}${tag ? `, ${tag}` : ""}`);
      el.style.zIndex = { now: "4", next: "3", later: "2", past: "1" }[p.phase];
      return marker;
    });
    spread(map, markers.current);
    return () => { markers.current.forEach((m) => m.remove()); markers.current = []; };
  }, [map, spots, look]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!map || !styled) return;
    const data: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features: path.slice(1).map((to, i) => ({
        type: "Feature",
        properties: { past: to.phase === "past" || to.phase === "now" }, // 지금 있는 곳까지는 지나온 길
        geometry: { type: "LineString", coordinates: [[path[i].lng, path[i].lat], [to.lng, to.lat]] },
      })),
    };
    const source = map.getSource<MapLibre.GeoJSONSource>("route");
    if (source) return void source.setData(data);
    map.addSource("route", { type: "geojson", data });
    map.addLayer({
      id: "route", type: "line", source: "route", layout: { "line-cap": "round" },
      paint: {
        "line-color": ["case", ["get", "past"], "#7B808D", "#0B6B71"],
        "line-width": ["case", ["get", "past"], 3, 5],
        "line-opacity": ["case", ["get", "past"], 0.6, 0.85],
      },
    });
  }, [map, styled, spots, look]); // eslint-disable-line react-hooks/exhaustive-deps

  function locate() {
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        if (!map || !lib.current) return;
        const at: [number, number] = [coords.longitude, coords.latitude];
        const el = Object.assign(document.createElement("div"), { className: "pin-me" });
        me.current?.remove();
        me.current = new lib.current.Marker({ element: el }).setLngLat(at).addTo(map);
        el.setAttribute("aria-label", "내 위치");
        map.jumpTo({ center: at, zoom: Math.max(map.getZoom(), 14) });
      },
      () => { setLocating(false); alert("현재 위치를 알 수 없어요. 휴대폰 설정에서 위치 사용을 허용해 주세요."); },
      { enableHighAccuracy: true, timeout: 15_000 }
    );
  }

  if (failed) return <p className="notice">지도를 불러오지 못했어요. 인터넷에 연결되면 다시 열어 주세요.</p>;
  return (
    // 지도를 밀 때 날짜가 넘어가지 않게 터치를 여기서 멈춘다
    <div onTouchStart={(e) => e.stopPropagation()} onTouchEnd={(e) => e.stopPropagation()}>
      <div className={big ? "fixed inset-0 z-50 flex flex-col bg-paper" : ""}>
        <div className={`isolate w-full overflow-hidden bg-[#EFEBE2] ${big ? "min-h-0 flex-1" : "h-[320px] rounded-xl"}`} role="region" aria-label="하루 동선 지도">
          <div ref={box} className="h-full w-full" />
        </div>
        <div className={`flex gap-2 ${big ? "p-3 pb-[calc(12px+var(--safe))]" : "mt-2"}`}>
          <button className="btn-ghost flex-1 px-2" onClick={locate} disabled={locating}>{locating ? "찾는 중…" : "내 위치"}</button>
          <button className="btn-ghost flex-1 px-2" onClick={() => setBig(!big)}>{big ? "닫기" : "크게 보기"}</button>
        </div>
      </div>
    </div>
  );
}

const FIT = { padding: { top: 62, bottom: 40, left: 46, right: 52 }, maxZoom: 15 };

// 하루의 가운데에서 가까운 곳만 화면에 맞춘다
function frame(pins: Pin[]): [number, number, number, number] {
  const middle = (xs: number[]) => xs.sort((a, b) => a - b)[Math.floor(xs.length / 2)];
  const lat = middle(pins.map((p) => p.lat)), lng = middle(pins.map((p) => p.lng));
  const near = pins.filter((p) => Math.hypot(p.lat - lat, (p.lng - lng) * Math.cos((lat * Math.PI) / 180)) * 111 <= FAR_KM);
  const lats = near.map((p) => p.lat), lngs = near.map((p) => p.lng);
  return [Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)];
}

// 가까운 핀이 서로 가리지 않게 화면에서만 조금씩 밀어낸다. 크게 보면 제자리로 돌아온다
function spread(map: MapLibre.Map, markers: MapLibre.Marker[]) {
  const home = markers.map((m) => map.project(m.getLngLat()));
  const at = home.map((p) => ({ x: p.x, y: p.y }));
  const size = markers.map((m) => m.getElement().offsetWidth / 2);
  for (let round = 0; round < 40; round++) {
    let moved = false;
    for (let i = 0; i < at.length; i++) for (let j = i + 1; j < at.length; j++) {
      const need = size[i] + size[j] + 3;
      const dx = at[j].x - at[i].x || 0.1 * (j - i), dy = at[j].y - at[i].y;
      const gap = Math.hypot(dx, dy);
      if (gap >= need) continue;
      const push = (need - gap) / 2 / gap;
      at[i].x -= dx * push; at[i].y -= dy * push;
      at[j].x += dx * push; at[j].y += dy * push;
      moved = true;
    }
    if (!moved) break;
  }
  markers.forEach((m, i) => m.setOffset([at[i].x - home[i].x, at[i].y - home[i].y]));
}

// 지명을 한국어로. 한국어 이름이 없으면 영문, 그것도 없으면 현지 이름
function showKorean(map: MapLibre.Map) {
  for (const layer of map.getStyle().layers) {
    if (layer.type !== "symbol" || !JSON.stringify(layer.layout?.["text-field"] ?? "").includes("name")) continue;
    map.setLayoutProperty(layer.id, "text-field", ["coalesce", ["get", "name:ko"], ["get", "name:latin"], ["get", "name"]]);
  }
}
