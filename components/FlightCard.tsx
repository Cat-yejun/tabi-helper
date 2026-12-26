import Icon from "@/components/Icon";
import { formatMonthDay } from "@/lib/date";
import type { Itinerary } from "@/lib/types";

const AIRPORTS: Record<string, string> = {
  NRT: "나리타", HND: "하네다", KIX: "간사이", CTS: "신치토세", FUK: "후쿠오카", OKA: "나하", ICN: "인천", GMP: "김포",
};

// 도착편과 출발편, 그 사이에 묵는 곳
export default function FlightCard({ trip }: { trip: Itinerary }) {
  const { arrive, depart } = trip.flights ?? {};
  if (!arrive?.time || !depart?.time) return null;
  const legs = [{ ...arrive, verb: "도착" }, { ...depart, verb: "출발" }].map((f) => (
    <div key={f.verb} className={f.verb === "출발" ? "text-right" : ""}>
      <p className="text-[22px] font-bold leading-tight">{f.time}</p>
      <p className="mt-0.5 text-xs text-muted">{formatMonthDay(f.date)}</p>
      <p className="text-xs text-muted">{AIRPORTS[f.airport || ""] ?? f.airport} {f.verb}</p>
    </div>
  ));
  return (
    <div className="grid grid-cols-[auto_1fr_auto] items-center gap-2 rounded-xl border border-line bg-card px-3.5 py-3">
      {legs[0]}
      <div className="flex flex-col items-center text-center">
        <Icon name="plane" size={34} />
        {trip.lodging?.name && <p className="mt-0.5 text-xs text-muted">{trip.lodging.name}</p>}
      </div>
      {legs[1]}
    </div>
  );
}
