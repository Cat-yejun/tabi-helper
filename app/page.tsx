"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import Checklist from "@/components/Checklist";
import Cover from "@/components/Cover";
import FlightCard from "@/components/FlightCard";
import NoTrip from "@/components/NoTrip";
import Passport, { DayTabs } from "@/components/Passport";
import PlacePhoto from "@/components/PlacePhoto";
import ShowJapanese from "@/components/ShowJapanese";
import Stamp from "@/components/Stamp";
import StampSpot from "@/components/StampSpot";
import { useTokyoNow, useTrip } from "@/components/TripProvider";
import { daysBetween, formatDay, formatMonthDay } from "@/lib/date";
import { patchFor } from "@/lib/embroidery";
import { formatTotal } from "@/lib/money";
import { pickNowNext, type NowNext } from "@/lib/now-next";
import { readLocal, writeLocal } from "@/lib/storage";
import { BOOKING_LABEL, hoursLabel, needsHoursCheck, placeQuery, swapAlternative, takesBooking, transitUrl } from "@/lib/trip-items";
import { tripDays } from "@/lib/trips";
import type { Itinerary, ItineraryItem } from "@/lib/types";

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
          <div className="flex items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={patch.src} alt={patch.alt} className={`patch ${inTrip ? "w-[72px]" : "w-[32%] max-w-[118px]"}`} />
            <div className="min-w-0 flex-1">
              <p className="text-xl font-extrabold leading-snug">{trip.title}</p>
              {!inTrip && trip.lodging?.name && <p className="mt-1.5 text-sm">{trip.lodging.name}</p>}
              <p className="mt-0.5 text-sm">{status}</p>
            </div>
          </div>
        }
        bottom={
          <>
            {pick.kind === "before" ? (
              <Before untilStart={untilStart} today={now.date} trip={trip} />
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
            {inTrip && folded && optional.length > 0 && (
              <button className="link mt-3" onClick={() => fold(false)}>건너뛴 선택 일정 {optional.length}개 다시 보기</button>
            )}
            {inTrip && !folded && (pick.kind === "now" || pick.kind === "next") && (pick.items.every((x) => x.is_optional) || pick.following?.is_optional) && (
              <button className="link mt-3" onClick={() => fold(true)}>오늘 남은 선택 일정 건너뛰기</button>
            )}
            {pick.kind !== "before" && <div className="mt-auto pt-8"><FlightCard trip={trip} /></div>}
          </>
        }
      />
    </>
  );
}

function Before({ untilStart, today, trip }: { untilStart: number; today: string; trip: Itinerary }) {
  const { data } = useTrip();
  const left = data.checklist.filter((c) => !c.done);
  return (
    <>
      <h1 className="page-title">{untilStart === 1 ? "내일 떠나요" : `출발까지 ${untilStart}일 남았어요`}</h1>
      <p className="mb-4 text-muted">{formatDay(trip.start_date!)}</p>
      <FlightCard trip={trip} />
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
  const move = item.category === "이동";
  const route = move ? item.links.find((link) => link.label === "이동 경로") : undefined;
  const Heading = primary ? "h1" : "h2";
  // 인원수는 일정 화면에 있으니 "부모님"처럼 누가 가는지만 보여준다
  const who = item.people_note && !/\d+명$/.test(item.people_note) ? item.people_note : null;

  useEffect(() => {
    if (!stamped) return;
    const id = setTimeout(() => setStamped(null), 1100);
    return () => clearTimeout(id);
  }, [stamped]);

  const time = item.time ? (item.end_time ? `${item.time}부터 ${item.end_time}까지` : `${item.time}부터`) : "";
  const when =
    pick.kind === "now" ? `지금, ${item.end_time ? `${item.end_time}까지` : time}`
    : pick.kind === "next" ? (item.time ? (item.category === "이동" ? `${item.time}에 출발` : `${item.time}까지 도착`) : "시간 나는 대로")
    : `${daysBetween(today, item.day_date!) === 1 ? "내일" : formatDay(item.day_date!)} ${time}`;

  function finish() {
    const visited_at = new Date().toISOString();
    if (!move) setStamped({ ...item, visited_at });
    updateItem(item.id, { visited_at });
  }

  return (
    <section className="current-stop">
      <div className="mb-3 flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <Heading className="text-[25px] font-extrabold leading-tight">{item.place}</Heading>
          <p className="mt-1 font-extrabold text-torii">{when}</p>
        </div>
        {item.photo_url && <PlacePhoto src={item.photo_url} className="h-[84px] w-[106px]" />}
      </div>
      {item.note && <p>{item.note}</p>}
      {(item.price_text || who) && (
        <p className="mt-1 flex flex-wrap gap-x-4 text-muted">
          {item.price_text && <span>{item.price_text}</span>}
          {who && <span>{who}</span>}
        </p>
      )}
      {(takesBooking(item) || needsHoursCheck(item, today)) && (
        <p className="mt-1 flex flex-wrap gap-x-4 font-bold">
          {takesBooking(item) && (
            <span className={item.booking_status === "needed" ? "text-torii" : "text-transit"}>{BOOKING_LABEL[item.booking_status]} {item.booking_time}</span>
          )}
          {needsHoursCheck(item, today) && <span className="text-amber">{hoursLabel(item)}</span>}
        </p>
      )}

      {takesBooking(item) && item.booking_note && <p className="mt-1">{item.booking_note}</p>}

      <a className="stitch mt-4" href={route?.url || transitUrl(query)} target="_blank" rel="noopener noreferrer"><span>{route ? "이동 경로 열기" : "전철 길찾기"}</span></a>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        {pick.kind !== "tomorrow" && (move
          ? <button className="btn-done flex-1 basis-32 px-2" onClick={finish} disabled={offline}>이동 완료</button>
          : <StampSpot item={item} size={76} disabled={offline} onToggle={finish} />
        )}
        <button className="btn-ghost flex-1 basis-32 px-2" onClick={() => setShowing(true)}>일본어로 보여주기</button>
        {!item.visited_at && item.alternatives.map((a, i) => (
          <button key={i} className="btn-ghost basis-full" disabled={offline} onClick={() => updateItem(item.id, swapAlternative(item, i))}>
            대신 {a.name} 가기
          </button>
        ))}
      </div>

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
