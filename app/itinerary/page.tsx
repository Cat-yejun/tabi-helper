"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import AISheet from "@/components/AISheet";
import Icon from "@/components/Icon";
import NoTrip from "@/components/NoTrip";
import Passport, { DayTabs, UNDATED } from "@/components/Passport";
import Stamp from "@/components/Stamp";
import TransitConnector from "@/components/TransitConnector";
import TripPicker from "@/components/TripPicker";
import { useTokyoNow, useTrip } from "@/components/TripProvider";
import { formatDay } from "@/lib/date";
import { patchFor } from "@/lib/embroidery";
import { byTime, clock } from "@/lib/now-next";
import { supabase } from "@/lib/supabase";
import { BOOKING_LABEL, dayTitle, hoursLabel, needsHoursCheck, placeQuery, swapAlternative, transitUrl } from "@/lib/trip-items";
import { tripDays } from "@/lib/trips";
import { PLAN_CATEGORIES, type BookingStatus, type Itinerary, type ItineraryItem } from "@/lib/types";

function ItineraryInner() {
  const params = useSearchParams();
  const { trip, data, offline, selectTrip, reload, updateItem } = useTrip();
  const today = useTokyoNow().date;
  const [picked, setPicked] = useState<string | null>(params.get("day"));
  const [showAI, setShowAI] = useState(params.get("new") === "1");
  const [editing, setEditing] = useState<Partial<ItineraryItem> | null>(null);
  const [editingTrip, setEditingTrip] = useState(false);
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
  // "3명", "여기부터 4명"처럼 인원수로 끝나는 메모만 센다
  const counts = list.flatMap((x) => {
    const n = x.people_note?.match(/(\d+)명$/)?.[1];
    return n ? [{ n, time: x.time }] : [];
  });
  const changes = counts.filter((x, i) => i === 0 || x.n !== counts[i - 1].n);
  const people = changes.length > 1
    ? `처음에는 ${changes[0].n}명, ${changes.slice(1).map((x) => `${x.time ? `${x.time}부터` : "나중에"} ${x.n}명`).join(", ")}이 함께 움직여요.`
    : changes.length || data.people.length ? `${changes[0]?.n ?? data.people.length}명이 함께 움직여요.` : "";
  const dinner = list.find((x) => x.category === "식사" && (clock(x.time) || "") >= "17:00");

  async function saveItem() {
    if (!editing || !trip) return;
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
    };
    const before = items.find((x) => x.id === editing.id);
    if (before) {
      if (before.place !== payload.place || before.map_query !== payload.map_query)
        Object.assign(payload, { lat: null, lng: null, transit_cache: null, hours_checked: false });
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
    if (error) alert("삭제하지 못했어요: " + error.message);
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
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <h1 className="page-title">{day === UNDATED ? "날짜 미정" : formatDay(day)}</h1>
              <p className="mb-3 mt-1 text-[17px] font-bold leading-snug text-transit">{dayTitle(list)}</p>
              {people && <p className="text-sm">{people}</p>}
              {dinner && <p className="mt-1 text-sm">저녁은 {dinner.place}에서 먹어요.</p>}
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={patch.src} alt={patch.alt} className="patch w-[38%] max-w-[142px]" />
          </div>
        }
        bottom={
          <>
            {list.length === 0 && <p className="py-4 text-muted">이날은 아직 일정이 없어요.</p>}
            <div className="stitched">
              {list.map((it, i) => (
                <Stop key={it.id} it={it} next={list[i + 1]} today={today} onEdit={() => setEditing(it)} onRemove={() => removeItem(it)} />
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
      {editing && <ItemSheet item={editing} onChange={setEditing} onClose={() => setEditing(null)} onSave={saveItem} />}
      {editingTrip && <TripSheet trip={trip} onClose={() => setEditingTrip(false)} />}
    </>
  );
}

const STATUS_COLOR: Record<BookingStatus, string> = {
  none: "", needed: "text-torii", booked: "text-transit", walk_in: "text-amber",
};

function Stop({ it, next, today, onEdit, onRemove }: {
  it: ItineraryItem; next?: ItineraryItem; today: string; onEdit: () => void; onRemove: () => void;
}) {
  const { offline, updateItem } = useTrip();
  const [open, setOpen] = useState(false);
  const [pressed, setPressed] = useState(false);
  const unchecked = needsHoursCheck(it, today);
  const facts = [it.price_text, it.people_note, it.is_optional && "선택"].filter(Boolean).join(" · ");

  function toggleStamp() {
    if (it.visited_at && !confirm(it.category === "이동" ? "이동 완료 표시를 취소할까요?" : "도장을 취소할까요?")) return;
    setPressed(!it.visited_at && it.category !== "이동");
    updateItem(it.id, { visited_at: it.visited_at ? null : new Date().toISOString() });
  }

  return (
    <article className="py-2">
      <div className="flex items-center gap-2">
        <button className="flex min-h-[44px] min-w-0 flex-1 flex-wrap items-start gap-x-2 text-left" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span className="w-[3.1em] shrink-0 text-sm font-extrabold text-transit">{it.time || "—"}</span>
          <span className="min-w-0 flex-1 basis-32">
            <span className="block text-[16.5px] font-bold leading-snug">{it.place}</span>
            {it.note && <span className={`text-sm text-muted ${open || it.category === "이동" ? "block" : "line-clamp-2"}`}>{it.note}</span>}
            {facts && <span className="block text-sm text-muted">{facts}</span>}
            {it.booking_status !== "none" && (
              <span className={`block text-sm font-bold ${STATUS_COLOR[it.booking_status]}`}>{BOOKING_LABEL[it.booking_status]}</span>
            )}
            {unchecked && <span className="block text-sm font-bold text-amber">{hoursLabel(it)}</span>}
          </span>
        </button>
        <button
          className={it.category === "이동" ? "link w-[62px] shrink-0 justify-center text-sm" : it.visited_at ? `shrink-0 ${pressed ? "stamp-press" : ""}` : "stamp-blank shrink-0"}
          disabled={offline} onClick={toggleStamp}
          aria-label={`${it.place} ${it.category === "이동" ? (it.visited_at ? "이동 완료 취소" : "이동 완료") : (it.visited_at ? "도장 취소" : "도장 찍기")}`}
        >
          {it.category === "이동" ? (it.visited_at ? "완료 취소" : "이동 완료") : it.visited_at ? <Stamp item={it} size={70} /> : "도장"}
        </button>
      </div>

      {open && (
        <div className="space-y-2 pb-2 pt-1">
          {it.end_time && <p className="text-sm text-muted">{it.time}–{it.end_time}</p>}
          {it.address && <p className="text-sm text-muted">{it.address}</p>}
          <div className="flex flex-wrap gap-x-4">
            {!(it.category === "이동" && it.links.some((l) => l.label === "이동 경로")) && <a className="link" href={transitUrl(placeQuery(it))} target="_blank" rel="noopener noreferrer">전철 길찾기</a>}
            <Link className="link" href={`/map?toName=${encodeURIComponent(placeQuery(it))}&useMyLocation=1`}>걸어서 가기</Link>
            {it.links.map((l) => (
              <a key={l.url} className={it.category === "이동" && l.label === "이동 경로" ? "stitch order-first w-full" : "link"} href={l.url} target="_blank" rel="noopener noreferrer">{l.label}</a>
            ))}
          </div>
          <label className="flex items-center gap-3 text-sm">
            <span className="shrink-0 text-muted">예약</span>
            <select
              className="field" value={it.booking_status} disabled={offline}
              onChange={(e) => updateItem(it.id, { booking_status: e.target.value as BookingStatus })}
            >
              {Object.entries(BOOKING_LABEL).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
            </select>
          </label>
          {(unchecked || it.hours_checked) && (
            <label className="flex min-h-[44px] items-center gap-3 text-sm font-bold">
              <input
                type="checkbox" className="h-6 w-6 accent-transit" checked={it.hours_checked} disabled={offline}
                onChange={(e) => updateItem(it.id, { hours_checked: e.target.checked })}
              />
              영업시간을 확인했어요
            </label>
          )}
          {!it.visited_at && it.alternatives.map((a, i) => (
            <button key={i} className="btn-ghost w-full" disabled={offline} onClick={() => updateItem(it.id, swapAlternative(it, i))}>
              대안으로 바꾸기: {a.name}
            </button>
          ))}
          {next && <TransitConnector key={`${placeQuery(it)}>${placeQuery(next)}`} from={it} to={next} />}
          <div className="grid grid-cols-2 gap-2">
            <button className="btn-ghost" disabled={offline} onClick={onEdit}>수정</button>
            <button className="btn-ghost text-torii" disabled={offline} onClick={onRemove}>삭제</button>
          </div>
        </div>
      )}
    </article>
  );
}

function Sheet({ title, children, onClose, onSave, disabled }: {
  title: string; children: React.ReactNode; onClose: () => void; onSave: () => void | Promise<void>; disabled?: boolean;
}) {
  const [saving, setSaving] = useState(false);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40">
      <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-paper p-4" role="dialog" aria-modal="true" aria-label={title}>
        <h2 className="mb-3 text-lg font-bold">{title}</h2>
        <div className="space-y-3">{children}</div>
        <div className="sticky -bottom-4 -mx-4 mt-4 flex gap-2 bg-paper px-4 py-3">
          <button className="btn-ghost flex-1" onClick={onClose} disabled={saving}>취소</button>
          <button
            className="btn-primary flex-1" disabled={disabled || saving}
            onClick={async () => { setSaving(true); await onSave(); setSaving(false); }}
          >
            {saving ? "저장 중…" : "저장"}
          </button>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block min-w-0 text-sm"><span className="text-muted">{label}</span><span className="mt-1 block">{children}</span></label>;
}

function ItemSheet({ item, onChange, onClose, onSave }: {
  item: Partial<ItineraryItem>; onChange: (i: Partial<ItineraryItem>) => void; onClose: () => void; onSave: () => Promise<void>;
}) {
  const up = (p: Partial<ItineraryItem>) => onChange({ ...item, ...p });
  const text = (key: "place" | "map_query" | "address" | "price_text" | "people_note", placeholder = "") => (
    <input className="field" placeholder={placeholder} value={item[key] || ""} onChange={(e) => up({ [key]: e.target.value })} />
  );
  return (
    <Sheet title={item.id ? "일정 수정" : "일정 추가"} onClose={onClose} onSave={onSave} disabled={!item.place?.trim()}>
      <Field label="장소">{text("place")}</Field>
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
        <Field label="가격">{text("price_text")}</Field>
        <Field label="인원">{text("people_note", "예: 3명")}</Field>
      </div>
      <Field label="주소">{text("address")}</Field>
      <Field label="메모">
        <textarea className="field" rows={3} value={item.note || ""} onChange={(e) => up({ note: e.target.value })} />
      </Field>
      <label className="flex min-h-[44px] items-center gap-3">
        <input type="checkbox" className="h-6 w-6 accent-transit" checked={!!item.is_optional} onChange={(e) => up({ is_optional: e.target.checked })} />
        가도 되고 안 가도 되는 선택 일정
      </label>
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
