"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { readBundle, saveBundle, type Bundle, type TripData } from "@/lib/offline";
import { readLocal, writeLocal } from "@/lib/storage";
import { chooseTrip } from "@/lib/trips";
import { nowInTokyo, todayInTokyo, toTokyo } from "@/lib/date";
import type { ChecklistItem, Itinerary, ItineraryItem } from "@/lib/types";

const TRIP_KEY = "tabi:trip";
const TIMEOUT_MS = 10_000;
const REFRESH_MS = 30_000;
const EMPTY: TripData = { items: [], checklist: [], people: [], spend: [], savedAt: "" };

type Ctx = {
  userId: string;
  trips: Itinerary[];
  trip: Itinerary | null;
  data: TripData;
  loading: boolean;
  offline: boolean;
  problem: string;
  selectTrip: (id: string) => void;
  reload: () => Promise<void>;
  updateItem: (id: string, patch: Partial<ItineraryItem>) => Promise<void>;
  toggleCheck: (item: ChecklistItem) => Promise<void>;
};
const TripContext = createContext<Ctx | null>(null);

export function useTrip(): Ctx {
  const ctx = useContext(TripContext);
  if (!ctx) throw new Error("TripProvider 안에서만 쓸 수 있습니다");
  return ctx;
}

// 일본 시각. 화면을 켜 둔 동안에도, 다시 켰을 때도 맞게 갱신한다
export function useTokyoNow() {
  const [now, setNow] = useState(nowInTokyo);
  useEffect(() => {
    const tick = () => setNow(nowInTokyo());
    const id = setInterval(tick, 15_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
  return now;
}

class NetworkError extends Error {}

// 연결은 됐지만 응답이 없는 와이파이에서도 오래 기다리지 않는다
async function query<T>(q: PromiseLike<{ data: T | null; error: { message: string; code?: string } | null }>): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new NetworkError("시간 초과")), TIMEOUT_MS);
  });
  try {
    const { data, error } = await Promise.race([q, timeout]);
    if (error) throw error.code ? new Error(error.message) : new NetworkError(error.message);
    return data as T;
  } finally {
    clearTimeout(timer!);
  }
}

async function fetchTrip(id: string): Promise<TripData> {
  const [items, checklist, people, spend] = await Promise.all([
    query<ItineraryItem[]>(supabase.from("itinerary_items").select("*").eq("itinerary_id", id).order("day_date").order("sort_order")),
    query<ChecklistItem[]>(supabase.from("trip_checklist").select("*").eq("itinerary_id", id).order("sort_order")),
    query<{ name: string }[]>(supabase.from("trip_people").select("name").eq("itinerary_id", id).order("sort_order")),
    query<TripData["spend"]>(supabase.from("expenses").select("total, currency, purchase_date").eq("itinerary_id", id)),
  ]);
  return { items, checklist, people: people.map((p) => p.name), spend, savedAt: new Date().toISOString() };
}

export default function TripProvider({ userId, children }: { userId: string; children: React.ReactNode }) {
  const [bundle, setBundle] = useState<Bundle | null>(null);
  const [tripId, setTripId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(() => typeof navigator !== "undefined" && !navigator.onLine);
  const [problem, setProblem] = useState("");
  const seq = useRef(0);
  const loadedAt = useRef(0);

  const load = useCallback(async () => {
    const mine = ++seq.current;
    loadedAt.current = Date.now();
    try {
      if (!navigator.onLine) throw new NetworkError("오프라인");
      const trips = await query<Itinerary[]>(
        supabase.from("itineraries").select("*").order("created_at", { ascending: false })
      );
      const trip = chooseTrip(trips, readLocal(TRIP_KEY), todayInTokyo());
      const data = trip && (await fetchTrip(trip.id));
      if (mine !== seq.current) return;
      setBundle((b) => {
        const kept = Object.fromEntries(Object.entries(b?.data || {}).filter(([id]) => trips.some((t) => t.id === id)));
        return { trips, data: trip && data ? { ...kept, [trip.id]: data } : kept };
      });
      setTripId(trip?.id ?? null);
      setOffline(false);
      setProblem("");
    } catch (e: any) {
      if (mine !== seq.current) return;
      if (e instanceof NetworkError) setOffline(true);
      else setProblem(e.message);
    }
    setLoading(false);
  }, []);

  // 저장해 둔 내용을 먼저 보여주고, 이어서 최신 내용을 불러온다
  useEffect(() => {
    let alive = true;
    readBundle(userId).then((saved) => {
      if (!alive) return;
      if (saved) {
        setBundle(saved);
        const trip = chooseTrip(saved.trips, readLocal(TRIP_KEY), todayInTokyo());
        setTripId(trip?.id ?? null);
        if (trip && saved.data[trip.id]) setLoading(false);
      }
      load();
    });
    const refresh = () => {
      if (document.visibilityState === "visible" && Date.now() - loadedAt.current > REFRESH_MS) load();
    };
    const online = () => load();
    const lost = () => setOffline(true);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", online);
    window.addEventListener("offline", lost);
    return () => {
      alive = false;
      seq.current++;
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", online);
      window.removeEventListener("offline", lost);
    };
  }, [userId, load]);

  useEffect(() => {
    if (bundle) saveBundle(userId, bundle);
  }, [userId, bundle]);

  // 아직 열지 않은 날짜의 장소 사진도 오프라인에서 보이도록 서비스 워커에 맡긴다
  const photos = useMemo(
    () => [...new Set(Object.values(bundle?.data ?? {}).flatMap((d) => d.items.flatMap((x) => (x.photo_url ? [x.photo_url] : []))))].join("\n"),
    [bundle]
  );
  useEffect(() => {
    if (photos) navigator.serviceWorker?.ready.then((r) => r.active?.postMessage(photos.split("\n")));
  }, [photos]);

  const selectTrip = useCallback((id: string) => {
    writeLocal(TRIP_KEY, id);
    setTripId(id);
    load();
  }, [load]);

  const patchData = useCallback((change: (d: TripData) => TripData) => {
    setBundle((b) => (b && tripId && b.data[tripId] ? { ...b, data: { ...b.data, [tripId]: change(b.data[tripId]) } } : b));
  }, [tripId]);

  // 화면을 먼저 바꾸고 저장한다. 저장하지 못하면 알리고 서버 내용으로 되돌린다
  const save = useCallback(async (q: PromiseLike<{ error: { message: string } | null }>) => {
    const { error } = await q;
    if (error) {
      alert("일정 변경을 저장하지 못했어요: " + error.message);
      await load();
    }
  }, [load]);

  const updateItem = useCallback((id: string, patch: Partial<ItineraryItem>) => {
    patchData((d) => ({ ...d, items: d.items.map((x) => (x.id === id ? { ...x, ...patch } : x)) }));
    return save(supabase.from("itinerary_items").update(patch).eq("id", id).select("id").single());
  }, [patchData, save]);

  const toggleCheck = useCallback((item: ChecklistItem) => {
    const done = !item.done;
    patchData((d) => ({ ...d, checklist: d.checklist.map((x) => (x.id === item.id ? { ...x, done } : x)) }));
    return save(supabase.from("trip_checklist").update({ done }).eq("id", item.id).select("id").single());
  }, [patchData, save]);

  const value = useMemo<Ctx>(() => ({
    userId,
    trips: bundle?.trips ?? [],
    trip: bundle?.trips.find((t) => t.id === tripId) ?? null,
    data: (tripId && bundle?.data[tripId]) || EMPTY,
    loading: loading || (!!tripId && !offline && !problem && !bundle?.data[tripId]),
    offline, problem, selectTrip, reload: load, updateItem, toggleCheck,
  }), [userId, bundle, tripId, loading, offline, problem, selectTrip, load, updateItem, toggleCheck]);

  return <TripContext.Provider value={value}>{children}</TripContext.Provider>;
}

export function OfflineBanner() {
  const { offline, problem, data } = useTrip();
  if (problem) return <p role="alert" className="banner">일정을 불러오지 못했어요: {problem}</p>;
  if (!offline) return null;
  const at = data.savedAt ? toTokyo(new Date(data.savedAt)) : null;
  const when = at && (at.date === todayInTokyo() ? at.time : `${at.date.slice(5).replace("-", ".")} ${at.time}`);
  return (
    <p role="status" className="banner">
      <b>인터넷 연결이 없어요.</b> {when ? `${when}에 저장한 내용이에요. ` : ""}연결되면 고칠 수 있어요.
    </p>
  );
}
