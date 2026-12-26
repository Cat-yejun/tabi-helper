"use client";

import { useEffect, useRef, useState } from "react";
import { supabase, uploadPhoto } from "@/lib/supabase";
import { fileToResizedDataUrl, dataUrlToFile } from "@/lib/image";
import type { Itinerary, ItineraryItem, Expense, JournalEntry } from "@/lib/types";
import { apiPost } from "@/lib/api";
import { formatMoney, formatTotal } from "@/lib/money";
import { formatMonthDay } from "@/lib/date";
import { Spinner } from "@/components/ui";
import Icon from "@/components/Icon";
import NoTrip from "@/components/NoTrip";
import Passport, { PageTitle } from "@/components/Passport";
import { useTrip } from "@/components/TripProvider";

type Mode = "menu" | "photo" | "diary";

export default function JournalPage() {
  const { trip, offline } = useTrip();
  const [mode, setMode] = useState<Mode>("menu");
  if (!trip) return <NoTrip title="여행 기록" />;
  return (
    <Passport
      lock
      top={<PageTitle title="여행 기록" subtitle={trip.title} />}
      bottom={
        offline ? (
          <p className="notice">여행 기록은 인터넷에 연결되면 볼 수 있어요.</p>
        ) : mode === "photo" ? (
          <PhotoTimeline key={trip.id} trip={trip} onBack={() => setMode("menu")} />
        ) : mode === "diary" ? (
          <AIDiary key={trip.id} trip={trip} onBack={() => setMode("menu")} />
        ) : (
          <div className="stitched">
            <button className="flex w-full items-center gap-4 py-4 text-left" onClick={() => setMode("photo")}>
              <Icon name="photo" size={40} />
              <span>
                <span className="block font-bold">날짜별 사진</span>
                <span className="block text-sm text-muted">일정에 있는 장소를 불러와 사진과 메모를 붙여요.</span>
              </span>
            </button>
            <button className="flex w-full items-center gap-4 py-4 text-left" onClick={() => setMode("diary")}>
              <Icon name="pencil" size={40} />
              <span>
                <span className="block font-bold">일기 초안</span>
                <span className="block text-sm text-muted">다녀온 순서와 영수증을 읽고 AI가 하루치씩 써요.</span>
              </span>
            </button>
          </div>
        )
      }
    />
  );
}

/* ============== 날짜별 사진 (자유 추가/삭제, 저장됨) ============== */
function PhotoTimeline({ trip, onBack }: { trip: Itinerary; onBack: () => void }) {
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const fileRefs = useRef<Record<string, HTMLInputElement | null>>({});

  async function load() {
    const { data } = await supabase
      .from("journal_entries")
      .select("*")
      .eq("itinerary_id", trip.id)
      .order("entry_date")
      .order("entry_time")
      .order("sort_order");
    setEntries((data as JournalEntry[]) || []);
    setLoading(false);
  }
  useEffect(() => { load(); }, [trip.id]); // eslint-disable-line

  // 일정에서 장소 가져와 빈 기록으로 초기 생성 (처음 1회 도우미)
  async function seedFromItinerary() {
    const { data } = await supabase
      .from("itinerary_items").select("*").eq("itinerary_id", trip.id).order("day_date").order("sort_order");
    const items = (data as ItineraryItem[]) || [];
    if (!items.length) { alert("일정에 장소가 없어요."); return; }
    const rows = items.map((it, i) => ({
      itinerary_id: trip.id, entry_date: it.day_date, entry_time: it.time,
      place: it.place, caption: "", sort_order: i,
    }));
    const { data: ins } = await supabase.from("journal_entries").insert(rows).select();
    if (ins) setEntries((ins as JournalEntry[]));
  }

  async function addBlank() {
    const { data } = await supabase
      .from("journal_entries")
      .insert({ itinerary_id: trip.id, entry_date: trip.start_date, caption: "", sort_order: entries.length })
      .select().single();
    if (data) setEntries((arr) => [...arr, data as JournalEntry]);
  }

  async function patch(id: string, f: Partial<JournalEntry>) {
    setEntries((arr) => arr.map((x) => (x.id === id ? { ...x, ...f } : x)));
    await supabase.from("journal_entries").update(f).eq("id", id);
  }

  async function remove(id: string) {
    setEntries((arr) => arr.filter((x) => x.id !== id));
    await supabase.from("journal_entries").delete().eq("id", id);
  }

  async function uploadFor(e: JournalEntry, file: File) {
    setBusyId(e.id);
    try {
      const dataUrl = await fileToResizedDataUrl(file, 1280);
      const url = await uploadPhoto(dataUrlToFile(dataUrl, "journal.jpg"), "journal");
      let caption = e.caption || "";
      if (!caption) {
        try {
          caption = (await apiPost<{ caption: string }>("/api/place-caption", { image: dataUrl, place: e.place })).caption || "";
        } catch { /* 설명을 못 써도 사진은 저장한다 */ }
      }
      await patch(e.id, { photo_url: url, caption });
    } catch (err: any) {
      alert("기록에 사진을 올리지 못했어요: " + err.message);
    } finally {
      setBusyId(null);
    }
  }

  async function saveImage() {
    const el = document.getElementById("journal-capture");
    if (!el) return;
    try {
      const html2canvas = (await import("html2canvas")).default;
      const canvas = await html2canvas(el, { backgroundColor: "#FCF8EE", scale: 2, useCORS: true });
      const link = document.createElement("a");
      link.download = `${trip.title}_여행기록.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    } catch {
      alert("이미지 저장에 실패했어요. 스크린샷으로 대신 저장해 주세요.");
    }
  }

  if (loading) return <Spinner label="기록 불러오는 중…" />;

  const withContent = entries.filter((e) => e.photo_url || e.caption);

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <button className="text-left text-sm font-bold text-transit" onClick={onBack}>뒤로</button>
        <h2 className="font-bold">날짜별 사진</h2>
        <span className="w-8" />
      </div>

      {entries.length === 0 ? (
        <div className="card p-6 text-center text-sm text-muted">
          <p className="mb-4">아직 사진 기록이 없어요. 일정의 장소를 가져오거나 빈 기록을 추가해 주세요.</p>
          <button className="btn-primary mb-2 w-full" onClick={seedFromItinerary}>일정 장소로 시작하기</button>
          <button className="btn-ghost w-full" onClick={addBlank}>빈 기록 추가</button>
        </div>
      ) : (
        <>
          <div className="space-y-3">
            {entries.map((e) => (
              <div key={e.id} className="card p-3">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <input
                    className="field w-auto flex-1 py-1"
                    type="date"
                    value={e.entry_date || ""}
                    onChange={(ev) => patch(e.id, { entry_date: ev.target.value })}
                  />
                  <input
                    className="field w-auto flex-1 py-1"
                    type="time"
                    value={e.entry_time || ""}
                    onChange={(ev) => patch(e.id, { entry_time: ev.target.value })}
                  />
                  <button className="ml-auto text-xs text-torii" onClick={() => remove(e.id)}>삭제</button>
                </div>
                <input
                  className="field mb-2 text-sm font-medium"
                  placeholder="장소 이름"
                  value={e.place || ""}
                  onChange={(ev) => patch(e.id, { place: ev.target.value })}
                />
                <input
                  ref={(el) => { fileRefs.current[e.id] = el; }}
                  type="file" accept="image/*" className="hidden"
                  onChange={(ev) => { const f = ev.target.files?.[0]; ev.target.value = ""; if (f) uploadFor(e, f); }}
                />
                {e.photo_url ? (
                  <button onClick={() => fileRefs.current[e.id]?.click()} className="block w-full">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={e.photo_url} alt="" className="w-full rounded-lg object-cover" />
                  </button>
                ) : (
                  <button
                    className="flex h-24 w-full items-center justify-center rounded-lg border-2 border-dashed border-line text-sm text-muted"
                    onClick={() => fileRefs.current[e.id]?.click()}
                    disabled={busyId === e.id}
                  >
                    {busyId === e.id ? "올리는 중…" : "사진 추가"}
                  </button>
                )}
                <textarea
                  className="field mt-2 min-h-[3rem] resize-none text-sm"
                  placeholder={busyId === e.id ? "AI가 캡션 작성 중…" : "이곳에서의 기록 (사진 올리면 AI가 초안을 써줘요)"}
                  value={e.caption || ""}
                  onChange={(ev) => setEntries((arr) => arr.map((x) => (x.id === e.id ? { ...x, caption: ev.target.value } : x)))}
                  onBlur={(ev) => patch(e.id, { caption: ev.target.value })}
                />
              </div>
            ))}
          </div>

          <div className="mt-3 flex gap-2">
            <button className="btn-ghost flex-1 text-sm" onClick={addBlank}>빈 기록 추가</button>
          </div>

          {withContent.length > 0 && (
            <>
              <p className="mt-5 mb-2 text-sm font-medium text-ink">내보내기 미리보기</p>
              <div id="journal-capture" className="rounded-2xl bg-paper p-4">
                <div className="mb-4">
                  <h1 className="text-lg font-extrabold text-ink">{trip.title}</h1>
                  {trip.start_date && <p className="text-xs text-muted">{formatMonthDay(trip.start_date)}부터 {formatMonthDay(trip.end_date || trip.start_date)}까지</p>}
                </div>
                <div className="space-y-4">
                  {withContent.map((e) => (
                    <div key={e.id} className="relative border-l-2 border-torii/30 pl-4">
                      <span className="absolute -left-[7px] top-1 h-3 w-3 rounded-full bg-torii" />
                      <p className="text-xs font-medium text-torii">
                        {formatMonthDay(e.entry_date)}{e.entry_time ? ` ${e.entry_time}` : ""}
                      </p>
                      {e.place && <p className="text-sm font-bold text-ink">{e.place}</p>}
                      {e.photo_url && (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img src={e.photo_url} alt="" className="my-1.5 w-full rounded-xl object-cover" crossOrigin="anonymous" />
                      )}
                      {e.caption && <p className="text-sm leading-relaxed text-ink/80">{e.caption}</p>}
                    </div>
                  ))}
                </div>
              </div>
              <button className="btn-primary mt-3 w-full" onClick={saveImage}>이미지로 저장</button>
            </>
          )}
        </>
      )}
    </div>
  );
}

/* ============== 일기 초안 ============== */
function AIDiary({ trip, onBack }: { trip: Itinerary; onBack: () => void }) {
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [entries, setEntries] = useState<{ date: string; title: string; diary: string }[] | null>(null);
  const [expenses, setExpenses] = useState<Expense[]>([]);

  async function generate() {
    setLoading(true);
    setErr("");
    try {
      const { data: itemData } = await supabase
        .from("itinerary_items").select("*").eq("itinerary_id", trip.id).order("day_date").order("sort_order");
      const items = (itemData as ItineraryItem[]) || [];
      const { data: exp } = await supabase
        .from("expenses").select("*")
        .or(`itinerary_id.eq.${trip.id}${trip.start_date && trip.end_date ? `,and(itinerary_id.is.null,purchase_date.gte.${trip.start_date},purchase_date.lte.${trip.end_date})` : ""}`);
      const exps = (exp as Expense[]) || [];
      setExpenses(exps);

      const dayMap: Record<string, { time: string | null; kind: string; text: string }[]> = {};
      for (const it of items) {
        const d = it.day_date || trip.start_date || "미정";
        (dayMap[d] ||= []).push({ time: it.time || null, kind: it.category || "일정", text: `${it.place}${it.note ? ` — ${it.note}` : ""}` });
      }
      for (const e of exps) {
        const d = e.purchase_date || trip.start_date || "미정";
        const itemsTxt = (e.items || []).slice(0, 3).map((i) => i.name).join(", ");
        (dayMap[d] ||= []).push({ time: e.purchase_time || null, kind: "지출", text: `${e.store || "가게"}에서 ${itemsTxt || e.category || "지출"} (${formatMoney(e.total || 0, e.currency)})` });
      }
      const days = Object.keys(dayMap).sort().map((date) => ({
        date, entries: dayMap[date].sort((a, b) => (a.time || "99").localeCompare(b.time || "99")),
      }));
      if (!days.length) { setErr("기록할 일정이 없어요."); setLoading(false); return; }

      const result = await apiPost<{ entries: { date: string; title: string; diary: string }[] }>("/api/diary", { title: trip.title, days });
      setEntries(result.entries);
    } catch (e: any) {
      setErr("일정과 지출로 일기를 만들지 못했어요: " + e.message);
    } finally {
      setLoading(false);
    }
  }

  async function saveImage() {
    const el = document.getElementById("diary-capture");
    if (!el) return;
    try {
      const html2canvas = (await import("html2canvas")).default;
      const canvas = await html2canvas(el, { backgroundColor: "#FCF8EE", scale: 2 });
      const link = document.createElement("a");
      link.download = `${trip.title}_여행일기.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    } catch {
      alert("이미지 저장에 실패했어요. 스크린샷으로 대신 저장해 주세요.");
    }
  }


  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <button className="text-left text-sm font-bold text-transit" onClick={onBack}>뒤로</button>
        <h2 className="font-bold">일기 초안</h2>
        <span className="w-8" />
      </div>

      {!entries ? (
        <div className="card p-6 text-center">
          <p className="mb-4 mt-2 text-sm text-muted">일정의 장소와 영수증 시간을 바탕으로 날짜별 일기를 만들어요.</p>
          {err && <p className="mb-2 text-sm text-torii">{err}</p>}
          <button className="btn-primary w-full" onClick={generate} disabled={loading}>
            {loading ? "일기 쓰는 중…" : "여행 일기 만들기"}
          </button>
        </div>
      ) : (
        <>
          <div id="diary-capture" className="rounded-2xl bg-paper p-4">
            <div className="mb-4">
              <h1 className="text-xl font-extrabold text-ink">{trip.title}</h1>
              {trip.start_date && <p className="text-xs text-muted">{formatMonthDay(trip.start_date)}부터 {formatMonthDay(trip.end_date || trip.start_date)}까지</p>}
              {expenses.length > 0 && <p className="mt-1 text-xs text-torii">총 지출 {formatTotal(expenses)}</p>}
            </div>
            <div className="space-y-4">
              {entries.map((d, i) => (
                <div key={i} className="relative border-l-2 border-torii/30 pl-4">
                  <span className="absolute -left-[7px] top-1 h-3 w-3 rounded-full bg-torii" />
                  <p className="text-sm font-medium text-torii">{formatMonthDay(d.date)}</p>
                  <p className="font-bold text-ink">{d.title}</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-ink/80">{d.diary}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-3 space-y-2">
            <button className="btn-primary w-full" onClick={saveImage}>이미지로 저장</button>
            <button className="btn-ghost w-full text-sm" onClick={generate} disabled={loading}>{loading ? "다시 쓰는 중…" : "다시 만들기"}</button>
          </div>
        </>
      )}
    </div>
  );
}
