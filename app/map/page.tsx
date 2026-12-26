"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { loadGoogleMaps } from "@/lib/gmaps";
import { cleanPlaceName, transitUrl } from "@/lib/trip-items";
import { useTrip } from "@/components/TripProvider";
import Icon from "@/components/Icon";
import { Header, Spinner } from "@/components/ui";

type Mode = "TRANSIT" | "WALKING" | "DRIVING";
const modeLabel: Record<Mode, string> = { TRANSIT: "대중교통", WALKING: "도보", DRIVING: "자동차" };
const TOKYO_STATION = { lat: 35.681236, lng: 139.767125 };
const vehicleKo: Record<string, string> = {
  SUBWAY: "지하철", HEAVY_RAIL: "열차", COMMUTER_TRAIN: "전철", BUS: "버스",
  TRAM: "트램", RAIL: "철도", HIGH_SPEED_TRAIN: "신칸센",
};

type Step = {
  mode: string;
  text: string;
  distance?: string;
  duration?: string;
  transit?: {
    line?: string; vehicle?: string; from?: string; to?: string;
    numStops?: number; departure?: string; arrival?: string; headsign?: string;
  } | null;
};

function MapInner() {
  const params = useSearchParams();
  const { trip } = useTrip();
  const lodging = trip?.lodging?.map_query || trip?.lodging?.name || trip?.city;
  const mapRef = useRef<HTMLDivElement>(null);
  const mapObj = useRef<any>(null);
  const renderer = useRef<any>(null);
  const [ready, setReady] = useState(false);
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");
  const [mode, setMode] = useState<Mode>("WALKING");
  const [steps, setSteps] = useState<Step[]>([]);
  const [summary, setSummary] = useState<{ duration?: string; distance?: string; fare?: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  // 현재 위치를 Promise 로 가져오기
  function getCurrentPos(): Promise<string> {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) return reject(new Error("위치 사용 불가"));
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve(`${pos.coords.latitude},${pos.coords.longitude}`),
        () => reject(new Error("현재 위치를 가져오지 못했습니다")),
        { enableHighAccuracy: true }
      );
    });
  }

  // 지도 초기화 + 쿼리 파라미터(일정 연계) 처리
  useEffect(() => {
    // 좌표(to/from) 또는 장소이름(toName/fromName) 중 들어온 값을 사용. 이름이 더 정확.
    const toRaw = params.get("toName") || params.get("to") || "";
    const fromRaw = params.get("fromName") || params.get("from") || "";
    // 이름 파라미터는 정제, 좌표는 그대로
    const to = params.get("toName") ? cleanPlaceName(toRaw) : toRaw;
    const from = params.get("fromName") ? cleanPlaceName(fromRaw) : fromRaw;
    const useMine = params.get("useMyLocation") === "1"; // 현재 위치 출발

    if (to) setDestination(to);
    if (from) setOrigin(from);

    loadGoogleMaps()
      .then(async (g) => {
        mapObj.current = new g.maps.Map(mapRef.current!, {
          center: TOKYO_STATION,
          zoom: 12,
          disableDefaultUI: true,
          zoomControl: true,
        });
        renderer.current = new g.maps.DirectionsRenderer({ map: mapObj.current });
        setReady(true);

        // 일정에서 넘어온 경우 자동으로 길찾기 실행
        if (to) {
          let originVal = from || "";
          if (useMine && !from) {
            try {
              originVal = await getCurrentPos();
              setOrigin(originVal);
            } catch { /* 실패 시 사용자가 직접 입력 */ }
          }
          runRoute(originVal, to, "WALKING");
        }
      })
      .catch((e) => setErr(e.message));
  }, []); // eslint-disable-line

  // 경로를 찾기 전에는 숙소를 가운데에 둔다. 숙소를 못 찾으면 도쿄역 그대로
  const routed = useRef(false);
  useEffect(() => {
    if (!ready || !lodging) return;
    new google.maps.Geocoder().geocode({ address: lodging, region: "jp" }, (results, status) => {
      if (status === "OK" && results?.[0] && !routed.current) mapObj.current.setCenter(results[0].geometry.location);
    });
  }, [ready, lodging]);

  async function useMyLocation() {
    try {
      setOrigin(await getCurrentPos());
    } catch (e: any) {
      setErr(e.message);
    }
  }

  function route() {
    runRoute(origin, destination, mode);
  }

  // 실제 경로 계산 (명시적 값을 받아 자동/수동 모두 처리)
  async function runRoute(originVal: string, destVal: string, modeVal: Mode) {
    setErr("");
    if (!destVal.trim()) return setErr("도착할 장소 이름을 적어 주세요.");
    setMode(modeVal);

    // 일본 대중교통은 구글이 외부 API(Directions)로 제공하지 않음 → 구글 지도 앱으로 안내
    if (modeVal === "TRANSIT") {
      setSteps([]);
      setSummary(null);
      setErr("전철 경로는 아래 ‘구글 지도에서 대중교통 보기’로 확인해 주세요.");
      return;
    }

    setLoading(true);
    try {
      const g = await loadGoogleMaps();
      const svc = new g.maps.DirectionsService();
      const origin = originVal.trim() || mapObj.current.getCenter();
      const req: any = {
        origin,
        destination: destVal.trim(),
        travelMode: g.maps.TravelMode[modeVal],
        provideRouteAlternatives: true,
      };

      // 콜백 방식으로 status 를 정확히 읽음 (Promise 거부에 의존하지 않음)
      const { result, status } = await new Promise<{ result: any; status: string }>((resolve) => {
        svc.route(req, (res: any, st: any) => resolve({ result: res, status: String(st) }));
      });

      if (status !== "OK" || !result?.routes?.length) {
        const messages: Record<string, string> = {
          ZERO_RESULTS: "이 두 지점 사이의 경로를 찾지 못했어요.",
          OVER_QUERY_LIMIT: "API 호출 한도를 초과했어요. Google Cloud 콘솔에서 일일 할당량/결제 상태를 확인해주세요.",
          REQUEST_DENIED: "API 설정 문제예요. 결제 계정 연결과 키의 API 제한사항을 확인해주세요.",
          INVALID_REQUEST: "출발지/도착지 형식을 확인해주세요. (출발지가 비어있을 수 있어요)",
          NOT_FOUND: "장소를 찾지 못했어요. 역 이름이나 주소를 함께 적어 주세요.",
        };
        setErr((messages[status] || "경로를 찾지 못했어요.") + ` [${status}]`);
        setSteps([]);
        setSummary(null);
        return;
      }

      routed.current = true;
      renderer.current.setDirections(result);
      const leg = result.routes[0].legs[0];
      setSummary({
        duration: leg.duration?.text,
        distance: leg.distance?.text,
        fare: (result.routes[0] as any).fare?.text,
      });
      setSteps(
        (leg.steps || []).map((s: any) => ({
          mode: s.travel_mode,
          text: (s.instructions || "").replace(/<[^>]+>/g, ""),
          distance: s.distance?.text,
          duration: s.duration?.text,
          transit: s.transit
            ? {
                line: s.transit.line?.short_name || s.transit.line?.name,
                vehicle: s.transit.line?.vehicle?.type,
                from: s.transit.departure_stop?.name,
                to: s.transit.arrival_stop?.name,
                numStops: s.transit.num_stops,
                departure: s.transit.departure_time?.text,
                arrival: s.transit.arrival_time?.text,
                headsign: s.transit.headsign,
              }
            : null,
        }))
      );
    } catch (e: any) {
      console.error("Directions error:", e);
      setErr("도보 경로를 불러오지 못했어요. 출발지와 도착지를 확인한 뒤 다시 눌러 주세요.");
      setSteps([]);
      setSummary(null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="tool-page">
      <Header title="길찾기" />

      <div ref={mapRef} className="h-56 w-full bg-line" />

      <div className="min-h-[60dvh] space-y-3 bg-paper p-4">
        {!ready && !err && <Spinner label="지도 불러오는 중…" />}
        {err && <p className="rounded-xl bg-torii/10 p-3 text-sm text-torii">{err}</p>}

        <div className="card space-y-2 p-3">
          <div className="flex items-center gap-2">
            <span className="w-12 shrink-0 text-xs text-muted">출발</span>
            <input className="field" placeholder="출발지 (비우면 현재 지도 중심)" value={origin} onChange={(e) => setOrigin(e.target.value)} />
            <button className="btn-ghost shrink-0 px-3 text-xs" onClick={useMyLocation} aria-label="현재 위치에서 출발"><Icon name="pin" /></button>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-12 shrink-0 text-xs text-muted">도착</span>
            <input className="field" placeholder="도착지 (예: 東京駅)" value={destination} onChange={(e) => setDestination(e.target.value)} />
          </div>
        </div>

        <div className="flex gap-2">
          {(["TRANSIT", "WALKING", "DRIVING"] as Mode[]).map((m) => (
            <button
              key={m}
              onClick={() => {
                setMode(m);
                if (destination.trim()) runRoute(origin, destination, m);
              }}
              className={`chip flex-1 justify-center py-2 ${
                mode === m ? "bg-transit text-white" : "bg-white text-muted border border-line"
              }`}
            >
              {modeLabel[m]}
            </button>
          ))}
        </div>

        {mode === "TRANSIT" ? (
          <div className="space-y-2">
            <div className="rounded-xl bg-amber/10 p-3 text-sm text-ink">
              일본 대중교통(전철·버스)은 구글 지도 앱에서 가장 정확하게 볼 수 있어요. 아래 버튼을 누르면 출발·도착이 채워진 채로 열려요.
            </div>
            {destination.trim() && (
              <a
                className="btn-primary block w-full text-center"
                href={origin.trim() ? `${transitUrl(destination.trim())}&origin=${encodeURIComponent(origin.trim())}` : transitUrl(destination.trim())}
                target="_blank"
                rel="noopener noreferrer"
              >
                구글 지도에서 대중교통 보기
              </a>
            )}
          </div>
        ) : (
          <>
            <button className="btn-primary w-full" onClick={route} disabled={loading || !ready}>
              {loading ? "경로 찾는 중…" : "길찾기"}
            </button>
            {destination.trim() && (
              <a
                className="btn-ghost block w-full text-center text-sm"
                href={`https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(origin.trim() || "")}&destination=${encodeURIComponent(destination.trim())}&travelmode=${mode.toLowerCase()}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                구글 지도 앱에서 열기
              </a>
            )}
          </>
        )}

        {summary && (
          <div className="card flex items-center justify-around p-3 text-center">
            <div>
              <p className="text-xs text-muted">소요</p>
              <p className="font-bold text-ink">{summary.duration}</p>
            </div>
            <div>
              <p className="text-xs text-muted">거리</p>
              <p className="font-bold text-ink">{summary.distance}</p>
            </div>
            {summary.fare && (
              <div>
                <p className="text-xs text-muted">요금</p>
                <p className="font-bold text-ink">{summary.fare}</p>
              </div>
            )}
          </div>
        )}

        {steps.map((s, i) => (
          <div key={i} className="card p-3">
            {s.transit ? (
              <div>
                <div className="flex items-center gap-2">
                  <span className="chip bg-transit/10 text-transit">
                    {vehicleKo[s.transit.vehicle || ""] || "대중교통"}
                  </span>
                  <span className="font-medium text-ink">{s.transit.line}</span>
                  {s.transit.headsign && <span className="text-xs text-muted">{s.transit.headsign} 방면</span>}
                </div>
                <p className="mt-1 text-sm text-ink">
                  <b>{s.transit.from}</b> 승차 후 <b>{s.transit.to}</b> 하차
                  {s.transit.numStops ? ` (${s.transit.numStops}정거장)` : ""}
                </p>
                <p className="text-xs text-muted">
                  {s.transit.departure} 출발 · {s.transit.arrival} 도착 · {s.duration}
                </p>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <span className="shrink-0 text-xs font-bold text-transit">{s.mode === "WALKING" ? "도보" : "차"}</span>
                <div className="flex-1">
                  <p className="text-sm text-ink">{s.text}</p>
                  <p className="text-xs text-muted">{s.distance} · {s.duration}</p>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function MapPage() {
  return (
    <Suspense fallback={null}>
      <MapInner />
    </Suspense>
  );
}
