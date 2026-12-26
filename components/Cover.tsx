"use client";

import { useState } from "react";
import { EMBLEM } from "@/lib/embroidery";
import type { Itinerary } from "@/lib/types";

export function CoverSeam() {
  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
      <g fill="none" strokeLinecap="round" strokeDasharray="13 9">
        {([[19, "#0D1829", 0.55, 6], [17, "#E3AE48", 1, 5], [15.6, "#FBE3A0", 0.8, 1.3]] as const).map(([y, color, opacity, width]) => (
          <rect
            key={y} x="17" y={y} rx="20" stroke={color} strokeOpacity={opacity} strokeWidth={width}
            style={{ width: "calc(100% - 34px)", height: "calc(100% - 36px)" }}
          />
        ))}
      </g>
    </svg>
  );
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
      <p className="cover-en">TABI PASS</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={EMBLEM} alt="" className="my-9 w-[226px] max-w-[60%]" />
      <p className="text-3xl font-extrabold text-white">{trip.city || trip.title}</p>
      <p className="mb-8 mt-1 font-medium">
        {start}{end && end !== start ? ` – ${end}` : ""}{people > 0 && ` · 가족 ${people}명`}
      </p>
      <button
        className="stitch max-w-[290px]"
        onClick={() => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? onOpen() : setOpening(true))}
      >
        <span>펼치기</span>
      </button>
    </div>
  );
}
