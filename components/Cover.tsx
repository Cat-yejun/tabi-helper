"use client";

import { useState } from "react";
import { EMBLEM } from "@/lib/embroidery";
import type { Itinerary } from "@/lib/types";

export function CoverSeam() {
  return <div className="cover-seam" aria-hidden="true" />;
}

// 앱을 처음 열 때 나오는 표지. 펼치기를 누르면 위로 펼쳐진다
export default function Cover({ trip, people, onOpen }: { trip: Itinerary; people: number; onOpen: () => void }) {
  const [opening, setOpening] = useState(false);
  const start = trip.start_date?.replaceAll("-", ".");
  const end = trip.end_date?.slice(trip.end_date.slice(0, 4) === trip.start_date?.slice(0, 4) ? 5 : 0).replaceAll("-", ".");
  return (
    <div className={`cover ${opening ? "cover-opening" : ""}`} onAnimationEnd={onOpen}>
      <CoverSeam />
      <h1 className="cover-title">여행권</h1>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <div className="cover-art"><img src={EMBLEM} alt="" className="w-[240px] max-w-full" /></div>
      <p className="text-3xl font-extrabold text-white">{trip.city || trip.title}</p>
      <p className="mb-8 mt-1 font-medium">
        {start}{end && end !== start ? ` – ${end}` : ""}{people > 0 && ` · 가족 ${people}명`}
      </p>
      <button
        className="stitch"
        onClick={() => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? onOpen() : setOpening(true))}
      >
        <span>여행 일정 열기</span>
      </button>
    </div>
  );
}
