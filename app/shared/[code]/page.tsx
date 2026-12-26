"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { Itinerary, ItineraryItem } from "@/lib/types";
import { Header, Spinner, CategoryChip } from "@/components/ui";
import { formatDay } from "@/lib/date";

type SharedTrip = Pick<Itinerary, "title" | "start_date" | "end_date">;
type SharedItem = Pick<ItineraryItem, "id" | "day_date" | "time" | "place" | "address" | "category" | "note">;

export default function SharedItineraryPage({ params }: { params: { code: string } }) {
  const [trip, setTrip] = useState<SharedTrip | null>(null);
  const [items, setItems] = useState<SharedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.rpc("get_shared_trip", { p_code: params.code });
      if (!data) { setNotFound(true); setLoading(false); return; }
      setTrip(data.trip);
      setItems(data.items);
      setLoading(false);
    })();
  }, [params.code]);

  const byDay: Record<string, SharedItem[]> = {};
  for (const it of items) (byDay[it.day_date || "미정"] ||= []).push(it);
  const days = Object.keys(byDay).sort();

  if (loading) {
    return <div className="flex min-h-dvh items-center justify-center bg-paper"><Spinner label="일정 불러오는 중…" /></div>;
  }
  if (notFound) {
    return (
      <div className="tool-page flex min-h-dvh flex-col justify-center px-6">
        <p className="mt-3 font-medium text-ink">일정을 찾을 수 없어요</p>
        <p className="mt-1 text-sm text-muted">링크가 만료되었거나 공유가 해제되었을 수 있어요.</p>
      </div>
    );
  }

  return (
    <div className="passport"><div className="sheet pb-10">
      <Header title={trip?.title || "공유된 일정"} subtitle="공유된 일정은 수정할 수 없어요." />
      <div className="space-y-4 p-4">
        {days.map((day) => (
          <section key={day}>
            <h2 className="mb-2 px-1 font-bold text-ink">
              {day === "미정" ? "날짜 미정" : formatDay(day)} <span className="text-sm font-normal text-muted">{byDay[day].length}곳</span>
            </h2>
            <div className="card p-4">
              {byDay[day].map((it) => (
                <div key={it.id} className="flex gap-3 pb-4 last:pb-0">
                  <span className="w-[3.1em] shrink-0 pt-0.5 text-sm font-extrabold text-transit">{it.time || "미정"}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-ink">{it.place} <CategoryChip value={it.category} /></p>
                    {it.address && <p className="text-xs text-muted">{it.address}</p>}
                    {it.note && <p className="mt-0.5 text-sm text-muted">{it.note}</p>}
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div></div>
  );
}
