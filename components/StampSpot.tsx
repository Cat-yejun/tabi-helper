"use client";

import { useState } from "react";
import Stamp from "@/components/Stamp";
import type { ItineraryItem } from "@/lib/types";

// 도장 자리. 비어 있으면 동그라미를 눌러 찍고, 찍힌 뒤에는 도장을 눌러 취소한다
export default function StampSpot({ item, size, disabled, onToggle }: {
  item: ItineraryItem; size: number; disabled: boolean; onToggle: () => void;
}) {
  const [pressed, setPressed] = useState(false);
  return (
    <button
      className={item.visited_at ? `shrink-0 ${pressed ? "stamp-press" : ""}` : "stamp-blank shrink-0"}
      style={{ width: size, height: size }}
      disabled={disabled}
      aria-label={`${item.place} ${item.visited_at ? "도장 취소" : "도장 찍기"}`}
      onClick={() => { setPressed(!item.visited_at); onToggle(); }}
    >
      {item.visited_at ? <Stamp item={item} size={size} /> : "도장"}
    </button>
  );
}
