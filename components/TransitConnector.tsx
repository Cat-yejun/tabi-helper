"use client";

import { useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { loadGoogleMaps } from "@/lib/gmaps";
import { placeQuery } from "@/lib/trip-items";
import type { ItineraryItem } from "@/lib/types";
import { Spinner } from "@/components/ui";

// 두 일정 사이 이동: 도보 거리/시간을 보여주고, 대중교통은 구글 지도 링크로 안내
// (일본 대중교통은 구글 Directions API 미지원이라 앱 내 계산 불가)
export default function TransitConnector({ from, to }: { from: ItineraryItem; to: ItineraryItem }) {
  const cached = from.transit_cache || null;
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [info, setInfo] = useState<{ duration?: string; distance?: string } | null>(cached);

  const fromQ = placeQuery(from);
  const toQ = placeQuery(to);
  const gmapsTransit = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(fromQ)}&destination=${encodeURIComponent(toQ)}&travelmode=transit`;

  async function fetchWalking(force = false) {
    if ((info && !force) || loading) return;
    setLoading(true);
    setErr("");
    try {
      const g = await loadGoogleMaps();
      const svc = new g.maps.DirectionsService();
      const { result, status } = await new Promise<{ result: any; status: string }>((resolve) => {
        svc.route(
          { origin: fromQ, destination: toQ, travelMode: g.maps.TravelMode.WALKING },
          (res: any, st: any) => resolve({ result: res, status: String(st) })
        );
      });
      if (status === "OK" && result?.routes?.length) {
        const leg = result.routes[0].legs[0];
        const newInfo = { duration: leg.duration?.text, distance: leg.distance?.text };
        setInfo(newInfo);
        const { error: cacheErr } = await supabase
          .from("itinerary_items").update({ transit_cache: newInfo }).eq("id", from.id);
        if (cacheErr) console.error("이동방법 캐시 저장 실패:", cacheErr.message);
      } else {
        setErr(`도보 경로를 찾지 못했어요 [${status}]`);
      }
    } catch (e: any) {
      console.error(e);
      setErr("도보 경로를 불러오지 못했어요. 다시 눌러 주세요.");
    } finally {
      setLoading(false);
    }
  }

  function toggle() {
    setOpen((o) => !o);
    if (!open && !info) fetchWalking();
  }

  return (
    <div>
      <button onClick={toggle} aria-expanded={open} className="link w-full text-left text-sm">
        <span className="flex-1">{to.place}까지 이동</span>
        {info?.duration && <span className="text-xs">도보 {info.duration}</span>}
        <span className="text-sm text-transit">{open ? "접기" : "보기"}</span>
      </button>
      {open && (
        <div className="pb-2 text-sm">
          {loading && <Spinner label="도보 경로 확인 중…" />}
          {err && <p className="text-torii">{err}</p>}
          {info && (
            <div className="space-y-1.5">
              <p className="text-muted">도보 {info.duration}{info.distance ? ` · ${info.distance}` : ""}</p>
              <div className="flex flex-wrap gap-x-4">
                <Link className="link" href={`/map?fromName=${encodeURIComponent(fromQ)}&toName=${encodeURIComponent(toQ)}`}>
                  지도에서 도보 경로
                </Link>
                <a className="link" href={gmapsTransit} target="_blank" rel="noopener noreferrer">
                  구글 지도에서 대중교통 보기
                </a>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
