"use client";

import NoTrip from "@/components/NoTrip";
import Passport, { DayTabs, PageTitle } from "@/components/Passport";
import Stamp from "@/components/Stamp";
import { useTrip } from "@/components/TripProvider";
import { tripDays } from "@/lib/trips";
import type { ItineraryItem } from "@/lib/types";

const ON_TOP = 4;

function Stamps({ items }: { items: ItineraryItem[] }) {
  return (
    <div className="flex flex-wrap items-center justify-around gap-x-2 gap-y-4 py-2">
      {items.map((x, i) => <Stamp key={x.id} item={x} size={112 + ((i * 7) % 3) * 8} />)}
    </div>
  );
}

export default function StampsPage() {
  const { trip, data } = useTrip();
  if (!trip) return <NoTrip title="도장 모음" />;
  const visited = data.items.filter((x) => x.visited_at).sort((a, b) => a.visited_at!.localeCompare(b.visited_at!));
  return (
    <Passport
      tone={3}
      no={7}
      tabs={<DayTabs days={tripDays(trip, data.items)} current={null} />}
      top={
        <>
          <p className="cap">다녀온 곳</p>
          <PageTitle title={`도장 ${visited.length}개`} />
          <Stamps items={visited.slice(0, ON_TOP)} />
        </>
      }
      bottom={
        visited.length > ON_TOP ? (
          <Stamps items={visited.slice(ON_TOP)} />
        ) : (
          <p className="memo pt-2">{visited.length ? "다음 도장은 어디서 찍을까요" : "첫 도장을 기다리고 있어요"}</p>
        )
      }
    />
  );
}
