"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import Checklist from "@/components/Checklist";
import Cover from "@/components/Cover";
import NoTrip from "@/components/NoTrip";
import Passport, { DayTabs } from "@/components/Passport";
import ShowJapanese from "@/components/ShowJapanese";
import Stamp from "@/components/Stamp";
import { useTokyoNow, useTrip } from "@/components/TripProvider";
import { daysBetween, formatDay } from "@/lib/date";
import { patchFor } from "@/lib/embroidery";
import { formatTotal } from "@/lib/money";
import { pickNowNext, type NowNext } from "@/lib/now-next";
import { readLocal, writeLocal } from "@/lib/storage";
import { hoursLabel, needsHoursCheck, placeQuery, swapAlternative, transitUrl } from "@/lib/trip-items";
import { tripDays } from "@/lib/trips";
import type { Itinerary, ItineraryItem } from "@/lib/types";

const CITY_CODE: Record<string, string> = { 도쿄: "TOKYO", 삿포로: "SAPPORO", 오사카: "OSAKA", 교토: "KYOTO", 후쿠오카: "FUKUOKA", 오키나와: "OKINAWA" };

// 여권 아래쪽 줄처럼 보이는 장식. 항공편 시각만 쓰고 개인 정보는 넣지 않는다
function mrz(trip: Itinerary): string {
  const leg = (f?: { date?: string; time?: string; airport?: string }) =>
    f?.date ? `${f.date.slice(2).replaceAll("-", "")}<${f.airport || ""}${(f.time || "").replace(":", "")}` : "";
  const line = (s: string) => s.padEnd(44, "<");
  const legs = [leg(trip.flights?.arrive), leg(trip.flights?.depart)].filter(Boolean).join("<<");
  return `${line(`P<TABI<<${CITY_CODE[trip.city || ""] || "JAPAN"}<TRIP`)}\n${line(legs || (trip.start_date || "").slice(2).replaceAll("-", ""))}`;
}

const COVER_KEY = "tabi:cover";
const FOLD_KEY = "tabi:fold";

export default function TodayPage() {
  const { trip, data } = useTrip();
  const now = useTokyoNow();
  const [coverSeen, setCoverSeen] = useState(true);
  const [folded, setFolded] = useState(false);
  const foldValue = `${trip?.id}:${now.date}`;

  useEffect(() => { setCoverSeen(readLocal(COVER_KEY) === "1"); }, []);
  useEffect(() => { setFolded(readLocal(FOLD_KEY) === foldValue); }, [foldValue]);

  if (!trip) return <NoTrip title="오늘" />;

  const last = trip.end_date || trip.start_date;
  const inTrip = !!trip.start_date && trip.start_date <= now.date && now.date <= last!;
  const days = tripDays(trip, data.items);
  const dayIndex = Math.max(0, days.indexOf(now.date));
  const patch = patchFor(dayIndex, trip.city);
  const pick = pickNowNext(data.items, trip.start_date, now, folded);
  const optional = data.items.filter((x) => x.day_date === now.date && x.is_optional && !x.visited_at);
  const untilStart = trip.start_date ? daysBetween(now.date, trip.start_date) : 0;

  function fold(on: boolean) {
    setFolded(on);
    writeLocal(FOLD_KEY, on ? foldValue : null);
  }

  return (
    <>
      {!coverSeen && !inTrip && (
        <Cover trip={trip} people={data.people.length} onOpen={() => { setCoverSeen(true); writeLocal(COVER_KEY, "1"); }} />
      )}
      <Passport
        tone={dayIndex}
        no={2}
        tabs={days.length > 0 && <DayTabs days={days} current={now.date} />}
        top={
          <>
            <h1 className="cap">여행자 정보</h1>
            <div className="mt-3 flex items-center gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={patch.src} alt={patch.alt} className="patch w-[34%] max-w-[122px]" />
              <dl className="facts min-w-0 flex-1">
                <div className="wide"><dt>여행</dt><dd>{trip.title}</dd></div>
                {trip.lodging?.name && <div className="wide"><dt>숙소</dt><dd>{trip.lodging.name}</dd></div>}
                <div><dt>오늘</dt><dd>{untilStart > 0 ? `D-${untilStart}` : inTrip ? `${1 - untilStart}일째` : "다녀옴"}</dd></div>
                <div><dt>쓴 돈</dt><dd>{formatTotal(data.spend.filter((e) => e.purchase_date === now.date))}</dd></div>
              </dl>
            </div>
            <div className="mrz" aria-hidden="true">{mrz(trip)}</div>
          </>
        }
        bottom={
          <>
            {pick.kind === "before" ? (
              <Before untilStart={untilStart} today={now.date} startDate={trip.start_date!} />
            ) : pick.kind === "after" ? (
              <>
                <p className="cap">지금 갈 곳</p>
                <h2 className="mt-3 text-[27px] font-extrabold leading-tight">남은 일정이 없어요</h2>
                <Link className="stitch mt-5" href="/stamps"><span>도장 모음 보기</span></Link>
              </>
            ) : (
              <Now pick={pick} today={now.date} />
            )}
            {inTrip && optional.length > 0 && (
              <button className="link mt-3" onClick={() => fold(!folded)}>
                {folded ? `접어 둔 일정 ${optional.length}개 다시 보기` : "오늘은 여기까지 (선택 일정 접기)"}
              </button>
            )}
          </>
        }
      />
    </>
  );
}

function Before({ untilStart, today, startDate }: { untilStart: number; today: string; startDate: string }) {
  const { data } = useTrip();
  const left = data.checklist.filter((c) => !c.done);
  return (
    <>
      <p className="cap">출발까지</p>
      <h2 className="mt-2 text-[27px] font-extrabold leading-tight">{untilStart === 1 ? "내일 떠나요" : `${untilStart}일 남았어요`}</h2>
      <p className="text-muted">{formatDay(startDate)}</p>
      <Link className="stitch mt-4" href="/itinerary"><span>일정 펼쳐 보기</span></Link>
      {data.checklist.length > 0 && (
        <>
          <h3 className="cap mt-6">남은 준비 {left.length}개</h3>
          {left.length ? <Checklist items={left} today={today} /> : <p className="mt-2">준비를 모두 마쳤어요.</p>}
        </>
      )}
    </>
  );
}

function Now({ pick, today }: { pick: Extract<NowNext, { item: ItineraryItem }>; today: string }) {
  const { offline, updateItem } = useTrip();
  const [showing, setShowing] = useState(false);
  const [stamped, setStamped] = useState<ItineraryItem | null>(null);
  const { item } = pick;
  const following = pick.kind === "tomorrow" ? null : pick.following;
  const query = placeQuery(item);

  useEffect(() => {
    if (!stamped) return;
    const id = setTimeout(() => setStamped(null), 1100);
    return () => clearTimeout(id);
  }, [stamped]);

  const time = item.time ? `${item.time}${item.end_time ? `–${item.end_time}` : ""}` : "";
  const when =
    pick.kind === "now" ? `지금 · ${time}`
    : pick.kind === "next" ? (item.time ? (item.category === "이동" ? `다음 · ${time}` : `${item.time}까지 도착`) : "시간 나는 대로")
    : `${daysBetween(today, item.day_date!) === 1 ? "내일" : formatDay(item.day_date!)} ${time}`;

  function stamp() {
    const visited_at = new Date().toISOString();
    setStamped({ ...item, visited_at });
    updateItem(item.id, { visited_at });
  }

  return (
    <>
      <p className="cap">{pick.kind === "tomorrow" ? "오늘 일정은 끝났어요" : pick.kind === "now" ? "지금 갈 곳" : "다음 갈 곳"}</p>
      <p className="mt-3 font-extrabold text-torii">{when}</p>
      <h2 className="mb-1 mt-0.5 text-[27px] font-extrabold leading-tight">{item.place}</h2>
      {query !== item.place && <p lang="ja" className="text-muted">{query}</p>}
      {item.note && <p className="text-muted">{item.note}</p>}
      {(item.price_text || item.people_note) && (
        <p className="text-muted">{[item.price_text, item.people_note].filter(Boolean).join(" · ")}</p>
      )}
      {item.booking_status === "needed" && <p className="font-bold text-torii">아직 예약 전이에요</p>}

      <a className="stitch mt-4" href={transitUrl(query)} target="_blank" rel="noopener noreferrer"><span>전철 길찾기</span></a>
      <div className="mt-3 flex flex-wrap gap-2">
        <button className="btn-ghost flex-1 basis-32 px-2" onClick={() => setShowing(true)}>일본어로 보여주기</button>
        {pick.kind !== "tomorrow" && (
          <button className="btn-ghost flex-1 basis-32 px-2" onClick={stamp} disabled={offline}>도장 찍기</button>
        )}
        {!item.visited_at && item.alternatives.map((a, i) => (
          <button key={i} className="btn-ghost basis-full" disabled={offline} onClick={() => updateItem(item.id, swapAlternative(item, i))}>
            대안으로 바꾸기: {a.name}
          </button>
        ))}
      </div>

      {needsHoursCheck(item, today) && <p className="notice mt-4">{hoursLabel(item)}이에요. 가기 전에 영업시간을 확인해 주세요.</p>}
      {following && <p className="memo mt-5">다음은 {following.time ? `${following.time} ` : ""}{following.place}</p>}

      {showing && <ShowJapanese query={query} onClose={() => setShowing(false)} />}
      {stamped && createPortal(
        <div className="pointer-events-none fixed inset-0 z-50 grid place-items-center" role="status">
          <div className="stamp-press rounded-full bg-paper/80 p-4"><Stamp item={stamped} size={220} /></div>
        </div>,
        document.body
      )}
    </>
  );
}
