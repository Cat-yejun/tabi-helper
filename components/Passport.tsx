"use client";

import { useRef } from "react";
import Link from "next/link";
import { TAB_COLORS } from "@/lib/embroidery";
import { useTrip } from "@/components/TripProvider";
import { formatDay } from "@/lib/date";

const TONES = ["#EBB49C", "#9CC3CF", "#A9CBB4", "#DDA9C0"];

// 펼친 여권. 위쪽 면은 요약, 아래쪽 면은 할 일이나 목록
export default function Passport({
  top, bottom, tabs, tone = 0, no, lock = false, turnKey, onSwipe,
}: {
  top: React.ReactNode;
  bottom: React.ReactNode;
  tabs?: React.ReactNode;
  tone?: number;
  no?: number;
  lock?: boolean; // 오프라인에서 아래쪽 면의 입력을 잠근다
  turnKey?: string; // 바뀌면 종이가 넘어간다
  onSwipe?: (step: 1 | -1) => void;
}) {
  const { offline } = useTrip();
  const touch = useRef<{ x: number; y: number } | null>(null);
  return (
    <div className={`passport ${tabs ? "has-tabs" : ""}`} style={{ "--tone": TONES[tone % TONES.length] } as React.CSSProperties}>
      {tabs}
      <div
        key={turnKey}
        className={turnKey ? "sheet turning" : "sheet"}
        onTouchStart={onSwipe && ((e) => {
          touch.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
        })}
        onTouchEnd={onSwipe && ((e) => {
          const from = touch.current;
          if (!from) return;
          const dx = e.changedTouches[0].clientX - from.x;
          const dy = e.changedTouches[0].clientY - from.y;
          if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 2) onSwipe(dx < 0 ? 1 : -1);
        })}
      >
        <section className="pg pg-top">{top}</section>
        <section className="pg pg-bottom">
          <svg className="fold" aria-hidden="true">
            <g strokeDasharray="17 11" strokeLinecap="round">
              <line x1="8" x2="98%" y1="14.500" y2="14.500" stroke="#8E2A1F" strokeOpacity=".35" strokeWidth="5" />
              <line x1="8" x2="98%" y1="13" y2="13" stroke="#D24232" strokeWidth="4.200" />
              <line x1="8" x2="98%" y1="12" y2="12" stroke="#F59A8A" strokeWidth="1.100" />
            </g>
          </svg>
          {lock ? (
            <fieldset disabled={offline} className="min-w-0">{bottom}</fieldset>
          ) : (
            bottom
          )}
          {no && <span className="page-no" aria-hidden="true">{no}</span>}
        </section>
      </div>
    </div>
  );
}

export function PageTitle({ title, subtitle, right }: { title: string; subtitle?: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 pb-3">
      <div className="min-w-0">
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}

export const UNDATED = "미정";
const dayLabel = (day: string) => (day === UNDATED ? "날짜 미정" : formatDay(day));

// 오른쪽 천 색인. onPick 이 없으면 일정 화면의 그 날짜로 이동한다
export function DayTabs({ days, current, onPick }: { days: string[]; current: string | null; onPick?: (day: string) => void }) {
  return (
    <div className="idx">
      <div className="idx-list">
        {days.map((day, i) => {
          const face = (
            <span className={`idx-face idx-${TAB_COLORS[i % TAB_COLORS.length]}`}>
              <span>{day === UNDATED ? "?" : Number(day.slice(8))}</span>
            </span>
          );
          const selected = day === current;
          return onPick ? (
            <button key={day} className="idx-tab" aria-label={dayLabel(day)} aria-current={selected ? "date" : undefined} onClick={() => onPick(day)}>
              {face}
            </button>
          ) : (
            <Link key={day} className="idx-tab" href={`/itinerary?day=${day}`} aria-label={dayLabel(day)} aria-current={selected ? "date" : undefined}>
              {face}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
