"use client";

import { useState } from "react";
import { Sheet } from "@/components/ui";
import { supabase } from "@/lib/supabase";
import type { TripPerson } from "@/lib/types";

type Draft = { id?: string; name: string };

// 함께 가는 사람의 이름. 앱에 가입하지 않은 가족도 넣을 수 있다
export default function PeopleSheet({ tripId, people, onClose, onSaved }: {
  tripId: string; people: TripPerson[]; onClose: () => void; onSaved: () => Promise<void>;
}) {
  const [list, setList] = useState<Draft[]>(people.map(({ id, name }) => ({ id, name })));
  const names = list.map((p) => p.name.trim());
  const repeated = new Set(names).size < names.length;

  async function save() {
    const gone = people.filter((p) => !list.some((x) => x.id === p.id));
    if (gone.length && !confirm(`${gone.map((p) => p.name).join(", ")} 이름을 뺄까요? 그 사람의 쇼핑 물건은 '함께' 목록으로 옮겨져요.`)) return;
    const table = () => supabase.from("trip_people");
    const next = Math.max(-1, ...people.map((p) => p.sort_order)) + 1;
    const added = list.filter((p) => !p.id).map((p, i) => ({ itinerary_id: tripId, name: p.name.trim(), sort_order: next + i }));
    const results = await Promise.all([
      ...list.filter((p) => p.id && p.name.trim() !== people.find((x) => x.id === p.id)?.name)
        .map((p) => table().update({ name: p.name.trim() }).eq("id", p.id!)),
      ...(gone.length ? [table().delete().in("id", gone.map((p) => p.id))] : []),
      ...(added.length ? [table().insert(added)] : []),
    ]);
    const failed = results.find((r) => r.error);
    if (failed) alert("이름을 저장하지 못했어요: " + failed.error!.message);
    await onSaved();
    if (!failed) onClose();
  }

  return (
    <Sheet title="함께 가는 사람" onClose={onClose} onSave={save} disabled={names.some((n) => !n) || repeated}>
      {list.map((p, i) => (
        <div key={p.id ?? `new-${i}`} className="flex items-center gap-3">
          <input
            className="field flex-1" aria-label={`${i + 1}번째 사람 이름`} value={p.name} placeholder="이름"
            onChange={(e) => setList(list.map((x, k) => (k === i ? { ...x, name: e.target.value } : x)))}
          />
          <button className="link text-torii" aria-label={`${p.name || "새 사람"} 빼기`} onClick={() => setList(list.filter((_, k) => k !== i))}>빼기</button>
        </div>
      ))}
      {repeated && <p className="text-sm text-torii">같은 이름이 두 번 있어요.</p>}
      <button className="link" onClick={() => setList([...list, { name: "" }])}>사람 추가</button>
    </Sheet>
  );
}
