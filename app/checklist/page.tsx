"use client";

import Checklist from "@/components/Checklist";
import NoTrip from "@/components/NoTrip";
import Passport, { PageTitle } from "@/components/Passport";
import { useTokyoNow, useTrip } from "@/components/TripProvider";

export default function ChecklistPage() {
  const { trip, data } = useTrip();
  const today = useTokyoNow().date;
  if (!trip) return <NoTrip title="준비 목록" />;
  const done = data.checklist.filter((c) => c.done).length;
  return (
    <Passport
      tone={2}
      top={<PageTitle title="준비 목록" subtitle={`${data.checklist.length}개 중 ${done}개를 마쳤어요`} />}
      bottom={
        data.checklist.length ? <Checklist items={data.checklist} today={today} /> : <p>이 여행에는 준비 목록이 없어요.</p>
      }
    />
  );
}
