"use client";

import { useCallback, useEffect, useState } from "react";
import NoTrip from "@/components/NoTrip";
import Passport, { PageTitle } from "@/components/Passport";
import { useTrip } from "@/components/TripProvider";
import { supabase } from "@/lib/supabase";

const CODE_MIN = 8; // get_shared_trip 이 받는 최소 길이
type Member = { user_id: string; role: string; username: string };

export default function FamilyPage() {
  const { trip, userId, offline, reload } = useTrip();
  const [members, setMembers] = useState<Member[]>([]);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [copied, setCopied] = useState(false);
  const tripId = trip?.id;

  const load = useCallback(async () => {
    if (!tripId) return;
    const { data: rows, error } = await supabase.from("trip_members").select("user_id, role").eq("itinerary_id", tripId);
    if (error) return setMsg("가족 목록을 불러오지 못했어요: " + error.message);
    const { data: profiles } = await supabase.from("profiles").select("id, username").in("id", rows.map((r) => r.user_id));
    const names = new Map((profiles || []).map((p) => [p.id, p.username as string]));
    setMembers(rows.map((r) => ({ ...r, username: names.get(r.user_id) || "(이름 없음)" })));
  }, [tripId]);
  useEffect(() => { setMembers([]); setMsg(""); if (!offline) load(); }, [load, offline]);

  if (!trip) return <NoTrip title="가족" />;
  const owner = trip.user_id === userId;
  const code = trip.share_code && trip.share_code.length >= CODE_MIN ? trip.share_code : null;
  const url = code && `${window.location.origin}/shared/${code}`;

  async function add() {
    const wanted = name.trim();
    if (!wanted) return;
    setBusy(true);
    // 아이디의 _ 와 % 가 아무 글자로 해석되지 않게 한다
    const { data: profile } = await supabase
      .from("profiles").select("id, username").ilike("username", wanted.replace(/[\\%_]/g, "\\$&")).maybeSingle();
    if (!profile) setMsg("그런 아이디를 가진 사용자가 없어요. 먼저 가입했는지 확인해 주세요.");
    else {
      const { error } = await supabase.from("trip_members").insert({ itinerary_id: trip!.id, user_id: profile.id, role: "member" });
      if (error) setMsg(error.code === "23505" ? "이미 함께하는 가족이에요." : "가족을 여행에 추가하지 못했어요: " + error.message);
      else {
        setName("");
        setMsg(`${profile.username} 님을 추가했어요.`);
        await load();
      }
    }
    setBusy(false);
  }

  async function remove(m: Member) {
    if (!confirm(`${m.username} 님을 이 여행에서 뺄까요?`)) return;
    const { error } = await supabase.from("trip_members").delete().eq("itinerary_id", trip!.id).eq("user_id", m.user_id);
    if (error) setMsg("가족을 여행에서 빼지 못했어요: " + error.message);
    await load();
  }

  async function makeLink() {
    setBusy(true);
    const { error } = await supabase
      .from("itineraries").update({ share_code: crypto.randomUUID().replaceAll("-", "").slice(0, 20) }).eq("id", trip!.id);
    if (error) setMsg("링크를 만들지 못했어요: " + error.message);
    await reload();
    setBusy(false);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url!);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setMsg("복사하지 못했어요. 주소를 길게 눌러 복사해 주세요.");
    }
  }

  return (
    <Passport
      tone={1}
      lock
      top={<PageTitle title="가족" subtitle={`함께하는 가족은 '${trip.title}' 일정과 가계부를 보고 고칠 수 있어요.`} />}
      bottom={
        <>
          {owner ? (
            <div className="flex flex-wrap items-end gap-2">
              <label className="min-w-0 flex-1 basis-40 text-sm">
                <span className="text-muted">추가할 가족의 아이디</span>
                <input className="field mt-1" autoCapitalize="none" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} />
              </label>
              <button className="btn-primary" onClick={add} disabled={busy || !name.trim()}>추가</button>
            </div>
          ) : (
            <p className="text-sm text-muted">가족 추가는 여행을 만든 사람만 할 수 있어요.</p>
          )}
          {msg && <p role="status" className="notice mt-3">{msg}</p>}

          <ul className="stitched mt-3">
            {members.map((m) => (
              <li key={m.user_id} className="flex min-h-[54px] items-center gap-3 py-1">
                <span className="min-w-0 flex-1 font-bold">{m.username}</span>
                {m.role === "owner" ? <span className="text-sm text-muted">만든 사람</span>
                  : owner && <button className="link text-torii" onClick={() => remove(m)}>빼기</button>}
              </li>
            ))}
          </ul>

          <h2 className="mt-6 font-bold">보기 전용 링크</h2>
          <p className="mb-2 text-sm text-muted">링크를 받은 사람은 로그인하지 않고 일정을 볼 수 있어요. 고칠 수는 없어요.</p>
          {url ? (
            <div className="flex flex-wrap gap-2">
              <input className="field flex-1 basis-40" readOnly value={url} aria-label="보기 전용 링크" onFocus={(e) => e.target.select()} />
              <button className="btn-ghost" onClick={copy}>{copied ? "복사했어요" : "복사"}</button>
            </div>
          ) : (
            <button className="btn-ghost w-full" onClick={makeLink} disabled={busy}>링크 만들기</button>
          )}
        </>
      }
    />
  );
}
