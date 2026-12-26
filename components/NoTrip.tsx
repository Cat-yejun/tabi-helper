"use client";

import Link from "next/link";
import Passport, { PageTitle } from "@/components/Passport";
import { useTrip } from "@/components/TripProvider";
import { Spinner } from "@/components/ui";

// 여행이 없거나 아직 불러오는 중일 때의 두 면
export default function NoTrip({ title }: { title: string }) {
  const { loading, offline } = useTrip();
  return (
    <Passport
      top={<PageTitle title={title} />}
      bottom={
        loading ? (
          <Spinner label="여행을 불러오는 중…" />
        ) : offline ? (
          <p>이 휴대폰에 저장된 여행이 없어요. 인터넷에 연결한 뒤 한 번 열어 주세요.</p>
        ) : (
          <div className="space-y-3">
            <p>아직 여행이 없어요. 일정을 만들거나 파일로 가져와 주세요.</p>
            <Link className="btn-ghost w-full" href="/itinerary?new=1">AI로 일정 만들기</Link>
            <Link className="btn-ghost w-full" href="/import">일정 파일 가져오기</Link>
          </div>
        )
      }
    />
  );
}
