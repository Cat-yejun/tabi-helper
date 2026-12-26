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
import { daysBetween, formatDay, formatMonthDay } from "@/lib/date";
import { patchFor } from "@/lib/embroidery";
import { formatTotal } from "@/lib/money";
import { pickNowNext, type NowNext } from "@/lib/now-next";
import { readLocal, writeLocal } from "@/lib/storage";
import { hoursLabel, needsHoursCheck, placeQuery, swapAlternative, transitUrl } from "@/lib/trip-items";
import { tripDays } from "@/lib/trips";
import type { Itinerary, ItineraryItem } from "@/lib/types";

const CITY_CODE: Record<string, string> = { 도쿄: "TOKYO", 삿포로: "SAPPORO", 오사카: "OSAKA", 교토: "KYOTO", 후쿠오카: "FUKUOKA", 오키나와: "OKINAWA" };

// 여권 아래쪽 판독 줄 모양. 항공편 날짜, 공항, 시각만 쓰고 개인 정보는 넣지 않는다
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
  const spentToday = data.spend.filter((e) => e.purchase_date === now.date);
  const status = inTrip
    ? `${1 - untilStart}일째, ${spentToday.length ? `오늘 ${formatTotal(spentToday)} 썼어요` : "오늘 지출 없음"}`
    : untilStart > 0 ? `${formatMonthDay(trip.start_date)}부터 ${daysBetween(trip.start_date!, last!) + 1}일 동안`
    : `모두 ${formatTotal(data.spend)} 썼어요`;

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
            <div className="flex items-center gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={patch.src} alt={patch.alt} className="patch w-[32%] max-w-[118px]" />
              <div className="min-w-0 flex-1">
                <p className="text-xl font-extrabold leading-snug">{trip.title}</p>
                {trip.lodging?.name && <p className="mt-1.5 text-sm">{trip.lodging.name}</p>}
                <p className="mt-0.5 text-sm">{status}</p>
              </div>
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
                <h1 className="page-title">남은 일정이 없어요</h1>
                <Link className="stitch mt-5" href="/stamps"><span>도장 모음 보기</span></Link>
              </>
            ) : (
              (pick.kind === "tomorrow" ? [pick.item] : pick.items).map((item, i, all) => (
                <Now key={item.id} primary={i === 0} last={i === all.length - 1} pick={{ ...pick, item }} today={now.date} />
              ))
            )}
            {inTrip && optional.length > 0 && (
              <button className="link mt-3" onClick={() => fold(!folded)}>
                {folded ? `건너뛴 선택 일정 ${optional.length}개 다시 보기` : `남은 선택 일정 ${optional.length}개 건너뛰기`}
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
      <h1 className="page-title">{untilStart === 1 ? "내일 떠나요" : `출발까지 ${untilStart}일 남았어요`}</h1>
      <p className="text-muted">{formatDay(startDate)}</p>
      <Link className="stitch mt-4" href="/itinerary"><span>일정 펼쳐 보기</span></Link>
      {data.checklist.length > 0 && (
        <>
          <h3 className="mt-7 text-lg font-bold">남은 준비 {left.length}개</h3>
          {left.length ? <Checklist items={left} today={today} /> : <p className="mt-2">준비를 모두 마쳤어요.</p>}
        </>
      )}
    </>
  );
}

// 같은 시각에 갈 곳이 여럿이면 primary 만 큰 제목, last 만 다음 일정을 보여준다
function Now({ pick, today, primary, last }: { pick: Extract<NowNext, { item: ItineraryItem }>; today: string; primary: boolean; last: boolean }) {
  const { offline, updateItem } = useTrip();
  const [showing, setShowing] = useState(false);
  const [stamped, setStamped] = useState<ItineraryItem | null>(null);
  const { item } = pick;
  const following = pick.kind === "tomorrow" ? null : pick.following;
  const query = placeQuery(item);
  const route = item.category === "이동" ? item.links.find((link) => link.label === "이동 경로") : undefined;
  const Heading = primary ? "h1" : "h2";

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
    if (item.category !== "이동") setStamped({ ...item, visited_at });
    updateItem(item.id, { visited_at });
  }

  return (
    <section className="current-stop">
      <Heading className="text-[27px] font-extrabold leading-tight">{item.place}</Heading>
      <p className="mb-2 mt-1 font-extrabold text-torii">{when}</p>
      {query !== item.place && <p lang="ja" className="text-muted">{query}</p>}
      {item.note && <p className="text-muted">{item.note}</p>}
      {(item.price_text || item.people_note) && (
        <p className="text-muted">{[item.price_text, item.people_note].filter(Boolean).join(" · ")}</p>
      )}
      {item.booking_status === "needed" && <p className="font-bold text-torii">아직 예약 전이에요</p>}

      <a className="stitch mt-4" href={route?.url || transitUrl(query)} target="_blank" rel="noopener noreferrer"><span>{route ? "이동 경로 열기" : "전철 길찾기"}</span></a>
      <div className="mt-3 flex flex-wrap gap-2">
        <button className="btn-ghost flex-1 basis-32 px-2" onClick={() => setShowing(true)}>일본어로 보여주기</button>
        {pick.kind !== "tomorrow" && (
          <button className={item.category === "이동" ? "link flex-1 basis-32 justify-center" : "btn-ghost flex-1 basis-32 px-2"} onClick={stamp} disabled={offline}>{item.category === "이동" ? "이동 완료" : "도장 찍기"}</button>
        )}
        {!item.visited_at && item.alternatives.map((a, i) => (
          <button key={i} className="btn-ghost basis-full" disabled={offline} onClick={() => updateItem(item.id, swapAlternative(item, i))}>
            대안으로 바꾸기: {a.name}
          </button>
        ))}
      </div>

      {needsHoursCheck(item, today) && <p className="notice mt-4">{hoursLabel(item)}이에요. 가기 전에 영업시간을 확인해 주세요.</p>}
      {last && following && <p className="memo mt-5">다음은 {following.time ? `${following.time} ` : ""}{following.place}</p>}

      {showing && <ShowJapanese query={query} onClose={() => setShowing(false)} />}
      {stamped && createPortal(
        <div className="pointer-events-none fixed inset-0 z-50 grid place-items-center" role="status">
          <div className="stamp-press rounded-full bg-paper/80 p-4"><Stamp item={stamped} size={220} /></div>
        </div>,
        document.body
      )}
    </section>
  );
}
