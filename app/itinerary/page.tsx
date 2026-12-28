"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import AISheet from "@/components/AISheet";
import Icon from "@/components/Icon";
import NoTrip from "@/components/NoTrip";
import Passport, { DayTabs, UNDATED } from "@/components/Passport";
import PlacePhoto from "@/components/PlacePhoto";
import RouteMap from "@/components/RouteMap";
import StampSpot from "@/components/StampSpot";
import TripPicker from "@/components/TripPicker";
import { useTokyoNow, useTrip } from "@/components/TripProvider";
import { formatDay } from "@/lib/date";
import { patchFor } from "@/lib/embroidery";
import { byTime, clock } from "@/lib/now-next";
import { dataUrlToFile, fileToResizedDataUrl } from "@/lib/image";
import { supabase, uploadPhoto } from "@/lib/supabase";
import { Field, Lightbox, Sheet } from "@/components/ui";
import { BOOKING_LABEL, dayTitle, mapUrl, needsHoursCheck, placeQuery, swapAlternative, takesBooking, transitUrl } from "@/lib/trip-items";
import { phasesOf, routeStops, timeLeft, type Phase } from "@/lib/route";
import { FOLD_KEY, readLocal } from "@/lib/storage";
import { tripDays } from "@/lib/trips";
import { PLAN_CATEGORIES, type BookingStatus, type Itinerary, type ItineraryItem } from "@/lib/types";

function ItineraryInner() {
  const params = useSearchParams();
  const { trip, data, offline, selectTrip, reload, updateItem } = useTrip();
  const now = useTokyoNow();
  const today = now.date;
  const [picked, setPicked] = useState<string | null>(params.get("day"));
  const [showAI, setShowAI] = useState(params.get("new") === "1");
  const [editing, setEditing] = useState<Partial<ItineraryItem> | null>(null);
  const [editingTrip, setEditingTrip] = useState(false);
  const [zoomed, setZoomed] = useState<string | null>(null);
  const { items } = data;

  // 날짜별로 시간순 정리. 날짜가 없는 일정이 있으면 맨 뒤에 "미정" 면을 둔다
  const byDay = useMemo(() => {
    const map: Record<string, ItineraryItem[]> = {};
    for (const it of items) (map[it.day_date || UNDATED] ||= []).push(it);
    for (const list of Object.values(map)) list.sort(byTime);
    return map;
  }, [items]);

  const aiSheet = showAI && (
    <AISheet onClose={() => setShowAI(false)} onDone={(id) => { setShowAI(false); setPicked(null); selectTrip(id); }} />
  );
  if (!trip) return <><NoTrip title="일정" />{aiSheet}</>;

  const days = tripDays(trip, items);
  if (byDay[UNDATED] || !days.length) days.push(UNDATED);
  const day = picked && days.includes(picked) ? picked : days.includes(today) ? today : days[0];
  const index = days.indexOf(day);
  const list = byDay[day] || [];
  const patch = patchFor(index, trip.city);
  const theme = trip.day_themes?.[day];
  const phases = phasesOf(list, day, trip.start_date, now, readLocal(FOLD_KEY) === `${trip.id}:${today}`);
  const numbers = new Map(routeStops(list).map((x, i) => [x.id, i + 1]));
  const left = timeLeft(list, phases, now);
  const focus = list.find((x) => phases.get(x.id) === "now") ?? list.find((x) => phases.get(x.id) === "next");
  // "3명", "여기부터 4명"처럼 인원수로 끝나는 메모만 센다
  const counts = list.flatMap((x) => {
    const n = x.people_note?.match(/(\d+)명$/)?.[1];
    return n ? [{ n, time: x.time }] : [];
  });
  const changes = counts.filter((x, i) => i === 0 || x.n !== counts[i - 1].n);
  const people = changes.length > 1
    ? `처음에는 ${changes[0].n}명, ${changes.slice(1).map((x) => `${x.time ? `${x.time}부터` : "나중에"} ${x.n}명`).join(", ")}이 함께 움직여요.`
    : "";

  async function saveItem() {
    if (!editing || !trip) return;
    let photo_url = editing.photo_url || null;
    if (photo_url?.startsWith("data:")) {
      try {
        // places 폴더의 사진만 서비스 워커가 저장해 오프라인에서도 보여준다
        photo_url = await uploadPhoto(dataUrlToFile(photo_url, "place.jpg"), "places");
      } catch (e: any) {
        return alert("사진을 올리지 못했어요: " + e.message);
      }
      setEditing({ ...editing, photo_url }); // 일정 저장이 실패해도 다시 올리지 않는다
    }
    const booking = takesBooking(editing);
    // 화면에서 고친 값만 저장한다. 대안, 링크, 도장처럼 여기서 다루지 않는 값은 건드리지 않는다
    const payload: Partial<ItineraryItem> = {
      day_date: editing.day_date || null,
      time: editing.time || null,
      end_time: editing.end_time || null,
      place: editing.place || "",
      address: editing.address || null,
      category: editing.category || "관광",
      note: editing.note || null,
      map_query: editing.map_query || null,
      price_text: editing.price_text || null,
      people_note: editing.people_note || null,
      is_optional: !!editing.is_optional,
      booking_status: editing.booking_status || "none",
      booking_time: (booking && editing.booking_time) || null,
      booking_note: (booking && editing.booking_note?.trim()) || null,
      hours_checked: !!editing.hours_checked,
      photo_url,
    };
    const before = items.find((x) => x.id === editing.id);
    if (before) {
      if (before.place !== payload.place || before.map_query !== payload.map_query)
        Object.assign(payload, { lat: null, lng: null, hours_checked: !before.hours_checked && payload.hours_checked });
      await updateItem(before.id, payload);
    } else {
      const { error } = await supabase.from("itinerary_items").insert({ ...payload, itinerary_id: trip.id, sort_order: items.length });
      if (error) return alert("저장하지 못했어요: " + error.message);
      await reload();
    }
    setEditing(null);
    setPicked(payload.day_date || UNDATED);
  }

  async function removeItem(it: ItineraryItem) {
    if (!confirm(`'${it.place}' 일정을 삭제할까요?`)) return;
    const { error } = await supabase.from("itinerary_items").delete().eq("id", it.id);
    if (error) return alert("삭제하지 못했어요: " + error.message);
    setEditing(null);
    await reload();
  }

  async function removeTrip(t: Itinerary) {
    if (!confirm(`'${t.title}' 전체 일정을 삭제할까요?`)) return;
    const { data: gone, error } = await supabase.from("itineraries").delete().eq("id", t.id).select("id");
    if (error || !gone?.length) alert(error ? "삭제하지 못했어요: " + error.message : "여행을 만든 사람만 삭제할 수 있어요");
    await reload();
  }

  return (
    <>
      <Passport
        tone={index}
        no={2 + index * 2}
        turnKey={day}
        onSwipe={(step) => days[index + step] && setPicked(days[index + step])}
        tabs={<DayTabs days={days} current={day} onPick={setPicked} />}
        top={
          <>
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <h1 className="page-title">{theme?.title || dayTitle(list)}</h1>
                <p className="mt-1 font-medium text-transit">{day === UNDATED ? "날짜 미정" : formatDay(day)}</p>
                {theme?.subtitle && <p className="mt-2 text-sm text-muted">{theme.subtitle}</p>}
                {people && <p className="mt-1 text-sm text-muted">{people}</p>}
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={patch.src} alt={patch.alt} className="patch w-[28%] max-w-[104px]" />
            </div>
            {theme?.route && <p className="mt-3 rounded-lg bg-transit/[0.08] px-3 py-2 text-[14px] leading-relaxed text-transit">{theme.route}</p>}
            {focus && (
              <button
                className="mt-3 w-full rounded-lg bg-torii/[0.08] px-3 py-2 text-left"
                onClick={() => document.getElementById(`stop-${focus.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" })}
              >
                <span className="font-bold text-torii">{phases.get(focus.id) === "now" ? "지금" : "다음"} {focus.time} {focus.place}</span>
                {left && <span className="block text-[14px] text-muted">{phases.get(focus.id) === "now" ? `${left} 남았어요` : `${left} 뒤에 시작해요`}</span>}
              </button>
            )}
          </>
        }
        bottom={
          <>
            {list.length === 0 && <p className="text-muted">이날은 아직 일정이 없어요.</p>}
            <RouteMap list={list} phases={phases} />
            <div>
              {list.map((it, i) => (
                <Stop
                  key={it.id} it={it} last={i === list.length - 1} phase={phases.get(it.id)!} number={numbers.get(it.id)} left={left}
                  onZoom={setZoomed} onEdit={() => setEditing(it)}
                />
              ))}
            </div>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button
                className="btn-ghost" disabled={offline}
                onClick={() => setEditing({ day_date: day === UNDATED ? trip.start_date : day, category: "관광" })}
              >
                일정 추가
              </button>
              <Link className="btn-ghost" href="/family"><Icon name="people" />공유</Link>
            </div>
            <details className="mt-5">
              <summary className="link w-full cursor-pointer">여행 관리</summary>
              <div className="space-y-2 pt-2">
                <TripPicker />
                <div className="grid grid-cols-2 gap-2">
                  <button className="btn-ghost" disabled={offline} onClick={() => setShowAI(true)}>AI 일정 만들기</button>
                  <button className="btn-ghost" disabled={offline} onClick={() => setEditingTrip(true)}>여행 정보 수정</button>
                  <Link className="btn-ghost" href="/journal">여행 기록</Link>
                  <button className="btn-ghost text-torii" disabled={offline} onClick={() => removeTrip(trip)}>여행 삭제</button>
                </div>
              </div>
            </details>
          </>
        }
      />
      {aiSheet}
      {editing && (
        <ItemSheet
          item={editing} today={today} onChange={setEditing} onClose={() => setEditing(null)} onSave={saveItem}
          onRemove={() => removeItem(items.find((x) => x.id === editing.id)!)}
        />
      )}
      {editingTrip && <TripSheet trip={trip} onClose={() => setEditingTrip(false)} />}
      {zoomed && <Lightbox src={zoomed} onClose={() => setZoomed(null)} />}
    </>
  );
}

const STATUS_COLOR: Record<BookingStatus, string> = {
  none: "", needed: "text-torii", booked: "text-transit", walk_in: "text-amber",
};

// 시간, 동그라미, 다음 일정까지 이어지는 세로선. 가볼 곳의 동그라미는 도장 자리다
function Stop({ it, last, phase, number, left, onZoom, onEdit }: {
  it: ItineraryItem; last: boolean; phase: Phase; number?: number; left: string; onZoom: (url: string) => void; onEdit: () => void;
}) {
  const { offline, updateItem } = useTrip();
  const move = it.category === "이동";
  const route = move && it.links.some((l) => l.label === "이동 경로");
  // 하루 인원은 위에 적혀 있으니 "부모님", "여기부터 4명"처럼 달라지는 것만 쓴다
  const facts = [it.end_time && `${it.end_time}까지`, it.price_text, !/^\d+명$/.test(it.people_note || "") && it.people_note, it.is_optional && "선택 일정"].filter(Boolean);

  function toggleVisited() {
    if (it.visited_at && !confirm(move ? "이동 완료 표시를 취소할까요?" : "도장을 취소할까요?")) return;
    updateItem(it.id, { visited_at: it.visited_at ? null : new Date().toISOString() });
  }

  return (
    <article id={`stop-${it.id}`} className="flex gap-3" aria-current={phase === "now" ? "step" : undefined}>
      <div className="flex w-12 shrink-0 flex-col items-center gap-1.5">
        <span className={`text-[13px] leading-6 ${phase === "now" ? "font-bold text-torii" : "font-medium text-muted"}`}>{it.time || "미정"}</span>
        {move
          ? <span className={`h-3 w-3 shrink-0 rounded-full border-2 border-transit ${it.visited_at ? "bg-transit" : "bg-paper"}`} />
          : <StampSpot item={it} size={48} disabled={offline} onToggle={toggleVisited} />}
        {!last && <span className="w-px flex-1 bg-[#C9BA95]" />}
      </div>

      <div className="min-w-0 flex-1 pb-6">
      <div className={phase === "now" ? "-mx-2 -mt-2 flow-root rounded-xl bg-torii/[0.05] p-2 pb-3 ring-2 ring-torii" : "flow-root"}>
        {it.photo_url && (
          <button className="float-right mb-1 ml-3" aria-label={`${it.place} 사진 크게 보기`} onClick={() => onZoom(it.photo_url!)}>
            <PlacePhoto src={it.photo_url} className={`h-[64px] w-[80px] ${it.visited_at ? "opacity-60" : ""}`} />
          </button>
        )}
        <h2 className={`text-base leading-6 ${move ? "font-medium" : "font-bold"} ${phase === "past" ? "text-muted" : ""}`}>
          {number && <span className={`pin-no pin-${phase}`}>{number}</span>}
          {it.place}
        </h2>
        {phase === "now" && <p className="text-[14px] font-bold text-torii">지금{left && `, ${left} 남음`}</p>}
        {phase === "next" && <p className="text-[14px] font-bold text-amber">다음 일정</p>}
        {it.note && <p className="mt-0.5 text-[14px] leading-relaxed text-muted">{it.note}</p>}
        {it.address && <p className="text-[14px] text-muted">{it.address}</p>}
        {(facts.length > 0 || it.booking_status !== "none") && (
          <p className="mt-0.5 flex flex-wrap gap-x-3 text-[14px] font-medium">
            {facts.map((x) => <span key={String(x)}>{x}</span>)}
            {it.booking_status !== "none" && (
              <span className={STATUS_COLOR[it.booking_status]}>{BOOKING_LABEL[it.booking_status]} {takesBooking(it) && it.booking_time}</span>
            )}
          </p>
        )}
        {takesBooking(it) && it.booking_note && <p className="text-[14px]">{it.booking_note}</p>}
        <div className="mt-2 flex flex-wrap gap-x-1.5 gap-y-2">
          {!route && <a className="mini" href={mapUrl(placeQuery(it))} target="_blank" rel="noopener noreferrer">지도</a>}
          {!move && <a className="mini" href={transitUrl(placeQuery(it))} target="_blank" rel="noopener noreferrer">전철 길찾기</a>}
          {it.links.map((l) => (
            <a key={l.url} className="mini" href={l.url} target="_blank" rel="noopener noreferrer">{l.label}</a>
          ))}
          {move && (
            <button className={`mini ${it.visited_at ? "" : "mini-done"}`} disabled={offline} onClick={toggleVisited}>
              {it.visited_at ? "완료 취소" : "이동 완료"}
            </button>
          )}
          {!it.visited_at && it.alternatives.map((a, i) => (
            <button key={i} className="mini" disabled={offline} onClick={() => updateItem(it.id, swapAlternative(it, i))}>대신 {a.name}</button>
          ))}
          <button className="min-h-[36px] px-2 text-[13px] text-muted underline underline-offset-4 disabled:opacity-40" aria-label={`${it.place} 고치기`} disabled={offline} onClick={onEdit}>
            고치기
          </button>
        </div>
      </div>
      </div>
    </article>
  );
}

function ItemSheet({ item, today, onChange, onClose, onSave, onRemove }: {
  item: Partial<ItineraryItem>; today: string; onChange: (i: Partial<ItineraryItem>) => void;
  onClose: () => void; onSave: () => Promise<void>; onRemove: () => void;
}) {
  const up = (p: Partial<ItineraryItem>) => onChange({ ...item, ...p });
  async function pickPhoto(file?: File) {
    if (!file) return;
    try {
      up({ photo_url: await fileToResizedDataUrl(file, 1200) });
    } catch {
      alert("이 사진은 열 수 없어요. 다른 사진을 골라 주세요.");
    }
  }
  const text = (key: "place" | "map_query" | "address" | "price_text" | "people_note" | "booking_note", placeholder = "") => (
    <input className="field" placeholder={placeholder} value={item[key] || ""} onChange={(e) => up({ [key]: e.target.value })} />
  );
  return (
    <Sheet title={item.id ? "일정 수정" : "일정 추가"} onClose={onClose} onSave={onSave} disabled={!item.place?.trim()}>
      <Field label="장소">{text("place")}</Field>
      <div className="flex items-center gap-3">
        {item.photo_url && <PlacePhoto key={item.photo_url} src={item.photo_url} className="h-[84px] w-[106px]" />}
        <label className="btn-ghost flex-1 cursor-pointer focus-within:outline focus-within:outline-2">
          {item.photo_url ? "사진 바꾸기" : "사진 넣기"}
          <input type="file" accept="image/*" className="sr-only" onChange={(e) => { pickPhoto(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        {item.photo_url && <button className="link text-torii" aria-label="사진 빼기" onClick={() => up({ photo_url: null })}>빼기</button>}
      </div>
      <Field label="일본어 이름 (길찾기와 보여주기에 써요)">{text("map_query", "예: 東京駅")}</Field>
      <Field label="날짜">
        <input type="date" className="field" value={item.day_date || ""} onChange={(e) => up({ day_date: e.target.value })} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="시작"><input type="time" className="field" value={clock(item.time) || ""} onChange={(e) => up({ time: e.target.value })} /></Field>
        <Field label="끝"><input type="time" className="field" value={clock(item.end_time) || ""} onChange={(e) => up({ end_time: e.target.value })} /></Field>
        <Field label="분류">
          <select className="field" value={item.category || "관광"} onChange={(e) => up({ category: e.target.value })}>
            {PLAN_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="예약">
          <select className="field" value={item.booking_status || "none"} onChange={(e) => up({ booking_status: e.target.value as BookingStatus })}>
            {Object.entries(BOOKING_LABEL).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </select>
        </Field>
        {takesBooking(item) && (
          <>
            <Field label="예약 시간"><input type="time" className="field" value={clock(item.booking_time ?? null) || ""} onChange={(e) => up({ booking_time: e.target.value })} /></Field>
            <Field label="예약 이름이나 번호">{text("booking_note")}</Field>
          </>
        )}
        <Field label="가격">{text("price_text")}</Field>
        <Field label="인원">{text("people_note", "예: 3명")}</Field>
      </div>
      <Field label="주소">{text("address")}</Field>
      <Field label="메모">
        <textarea className="field" rows={3} value={item.note || ""} onChange={(e) => up({ note: e.target.value })} />
      </Field>
      <label className="flex min-h-[44px] items-center gap-3">
        <input type="checkbox" className="box" checked={!!item.is_optional} onChange={(e) => up({ is_optional: e.target.checked })} />
        가도 되고 안 가도 되는 선택 일정
      </label>
      {item.id && (item.hours_checked || needsHoursCheck(item as ItineraryItem, today)) && (
        <label className="flex min-h-[44px] items-center gap-3">
          <input type="checkbox" className="box" checked={!!item.hours_checked} onChange={(e) => up({ hours_checked: e.target.checked })} />
          영업시간을 확인했어요
        </label>
      )}
      {item.id && <button className="link text-torii" onClick={onRemove}>이 일정 삭제</button>}
    </Sheet>
  );
}

function TripSheet({ trip, onClose }: { trip: Itinerary; onClose: () => void }) {
  const { reload } = useTrip();
  const [t, setT] = useState({
    title: trip.title, city: trip.city || "", start: trip.start_date || "", end: trip.end_date || "",
    lodging: trip.lodging?.name || "", lodgingQuery: trip.lodging?.map_query || "",
  });
  const input = (key: keyof typeof t, type = "text") => (
    <input type={type} className="field" value={t[key]} onChange={(e) => setT({ ...t, [key]: e.target.value })} />
  );
  const reversed = !!t.start && !!t.end && t.end < t.start;
  async function save() {
    const { error } = await supabase.from("itineraries").update({
      title: t.title.trim(), city: t.city.trim() || null, start_date: t.start || null, end_date: t.end || null,
      lodging: t.lodging.trim() ? { ...trip.lodging, name: t.lodging.trim(), map_query: t.lodgingQuery.trim() || t.lodging.trim() } : null,
    }).eq("id", trip.id);
    if (error) return alert("저장하지 못했어요: " + error.message);
    await reload();
    onClose();
  }
  return (
    <Sheet title="여행 정보 수정" onClose={onClose} onSave={save} disabled={!t.title.trim() || reversed}>
      <Field label="여행 이름">{input("title")}</Field>
      <Field label="도시">{input("city")}</Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="시작일">{input("start", "date")}</Field>
        <Field label="종료일">{input("end", "date")}</Field>
      </div>
      {reversed && <p className="text-sm text-torii">종료일이 시작일보다 빨라요.</p>}
      <Field label="숙소">{input("lodging")}</Field>
      <Field label="숙소 일본어 이름">{input("lodgingQuery")}</Field>
    </Sheet>
  );
}

export default function ItineraryPage() {
  return (
    <Suspense fallback={null}>
      <ItineraryInner />
    </Suspense>
  );
}
