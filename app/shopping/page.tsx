"use client";
import ItemArt from "@/components/ItemArt";

import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { type ShoppingItem, type TripPerson, SHOPPING_CATEGORIES } from "@/lib/types";
import { readLocal, writeLocal } from "@/lib/storage";
import PeopleSheet from "@/components/PeopleSheet";
import { Spinner } from "@/components/ui";
import NoTrip from "@/components/NoTrip";
import Passport, { PageTitle } from "@/components/Passport";
import { useTrip } from "@/components/TripProvider";

const PERSON_KEY = "tabi:shopper"; // 이 휴대폰에서 마지막으로 본 목록

export default function ShoppingPage() {
  const { trip, offline, reload } = useTrip();
  const tripId = trip?.id;
  const [all, setItems] = useState<ShoppingItem[]>([]);
  const [people, setPeople] = useState<TripPerson[]>([]);
  const [picked, setPicked] = useState<string | null>(() => readLocal(PERSON_KEY));
  const [editingPeople, setEditingPeople] = useState(false);
  const [unassigned, setUnassigned] = useState<ShoppingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [cat, setCat] = useState<string>("기타");
  const [activeCat, setActiveCat] = useState<string | null>(null);
  const [editing, setEditing] = useState<ShoppingItem | null>(null);

  const load = useCallback(async () => {
    if (!tripId) return;
    const [shopping, family] = await Promise.all([
      supabase
        .from("shopping_items")
        .select("*")
        .or(`itinerary_id.eq.${tripId},itinerary_id.is.null`)
        .order("checked")
        .order("sort_order")
        .order("created_at"),
      supabase.from("trip_people").select("id, name, sort_order").eq("itinerary_id", tripId).order("sort_order"),
    ]);
    const error = shopping.error || family.error;
    if (error) alert("쇼핑 목록을 불러오지 못했어요: " + error.message);
    const rows = (shopping.data as ShoppingItem[]) || [];
    setPeople((family.data as TripPerson[]) || []);
    setItems(rows.filter((x) => x.itinerary_id));
    setUnassigned(rows.filter((x) => !x.itinerary_id));
    setLoading(false);
  }, [tripId]);
  useEffect(() => {
    setItems([]);
    if (offline) setLoading(false);
    else load();
  }, [load, offline]);

  const person = people.find((p) => p.id === picked) ?? null; // 없으면 함께 사는 목록
  const personId = person?.id ?? null;
  const items = useMemo(() => all.filter((x) => (x.person_id ?? null) === personId), [all, personId]);

  function pickPerson(id: string | null) {
    setPicked(id);
    setActiveCat(null);
    writeLocal(PERSON_KEY, id);
  }

  async function moveHere(ids: string[]) {
    const { error } = await supabase.from("shopping_items").update({ itinerary_id: tripId, person_id: personId }).in("id", ids);
    if (error) alert("물건을 이 여행으로 옮기지 못했어요: " + error.message);
    await load();
  }

  async function add() {
    const n = name.trim();
    if (!n) return;
    setName("");
    const { data, error } = await supabase
      .from("shopping_items")
      .insert({ name: n, category: cat, qty: 1, price: 0, sort_order: items.length, itinerary_id: tripId, person_id: personId })
      .select()
      .single();
    if (error) {
      setName(n);
      return alert("쇼핑 목록에 물건을 추가하지 못했어요: " + error.message);
    }
    setItems((arr) => [...arr, data as ShoppingItem]);
  }

  async function toggle(it: ShoppingItem) {
    const checked = !it.checked;
    setItems((arr) => arr.map((x) => (x.id === it.id ? { ...x, checked } : x)));
    await supabase.from("shopping_items").update({ checked }).eq("id", it.id);
  }

  async function patch(id: string, fields: Partial<ShoppingItem>) {
    setItems((arr) => arr.map((x) => (x.id === id ? { ...x, ...fields } : x)));
    await supabase.from("shopping_items").update(fields).eq("id", id);
  }

  async function remove(id: string) {
    setItems((arr) => arr.filter((x) => x.id !== id));
    await supabase.from("shopping_items").delete().eq("id", id);
  }

  async function clearChecked() {
    const ids = items.filter((x) => x.checked).map((x) => x.id);
    if (!ids.length) return;
    if (!confirm(`${person ? person.name : "함께"} 목록에서 구매 완료한 물건 ${ids.length}개를 지울까요?`)) return;
    setItems((arr) => arr.filter((x) => !ids.includes(x.id)));
    await supabase.from("shopping_items").delete().in("id", ids);
  }

  // 종류 필터 적용
  const filtered = useMemo(
    () => (activeCat ? items.filter((x) => x.category === activeCat) : items),
    [items, activeCat]
  );
  const remaining = filtered.filter((x) => !x.checked);
  const done = filtered.filter((x) => x.checked);

  // 총합: 구매 완료(체크) 항목의 가격×개수 합 = 지금까지 쓴 돈
  const spent = useMemo(
    () => items.filter((x) => x.checked).reduce((s, x) => s + (x.price || 0) * (x.qty || 1), 0),
    [items]
  );
  // 예상 총액(전체 항목)
  const estimated = useMemo(
    () => items.reduce((s, x) => s + (x.price || 0) * (x.qty || 1), 0),
    [items]
  );

  if (!trip) return <NoTrip title="쇼핑" />;

  return (
    <>
      <Passport
        lock
        tone={2}
        top={
          <>
      <PageTitle
        title="쇼핑"
        subtitle={items.length ? `${items.length}개 중 ${items.filter((x) => x.checked).length}개를 샀어요` : trip.title}
        right={items.some((x) => x.checked) && !offline ? <button className="link text-sm text-torii" onClick={clearChecked}>완료 비우기</button> : undefined}
      />
        {items.length > 0 && (
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-xs text-muted">지금까지 쓴 돈 (구매 완료)</p>
              <p className="text-2xl font-extrabold text-torii">¥{Math.round(spent).toLocaleString()}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-muted">예상 총액 (전체)</p>
              <p className="text-lg font-bold text-ink">¥{Math.round(estimated).toLocaleString()}</p>
            </div>
          </div>
        )}
          </>
        }
        bottom={
      <div className="space-y-4">
        {offline && <p className="notice">쇼핑 목록은 인터넷에 연결되면 볼 수 있어요.</p>}
        {!offline && (
          <div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="누구의 목록">
              {[null, ...people].map((p) => {
                const left = all.filter((x) => (x.person_id ?? null) === (p?.id ?? null) && !x.checked).length;
                return (
                  <button key={p?.id ?? "all"} className="choice" aria-pressed={personId === (p?.id ?? null)} onClick={() => pickPerson(p?.id ?? null)}>
                    {p?.name ?? "함께"} {left > 0 && left}
                  </button>
                );
              })}
            </div>
            <button className="link text-sm" onClick={() => setEditingPeople(true)}>이름 고치기, 사람 추가</button>
          </div>
        )}
        {unassigned.length > 0 && (
          <details>
            <summary className="link w-full cursor-pointer text-torii">여행 미지정 {unassigned.length}개</summary>
            <ul className="stitched text-sm">
              {unassigned.map((x) => (
                <li key={x.id} className="flex items-center justify-between gap-2 py-1">
                  <span className={x.checked ? "text-muted line-through" : ""}>{x.name}</span>
                  <button className="link shrink-0" onClick={() => moveHere([x.id])}>이 여행으로</button>
                </li>
              ))}
            </ul>
            <button className="btn-ghost mt-2 w-full" onClick={() => moveHere(unassigned.map((x) => x.id))}>모두 이 여행으로</button>
          </details>
        )}

        {/* 입력 */}
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <input
              className="field flex-1"
              placeholder={person ? `${person.name} 목록에 넣을 물건` : "함께 살 물건"}
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && add()}
            />
            <button className="btn-primary shrink-0 px-4" onClick={add} disabled={!name.trim()}>추가</button>
          </div>
          {name.trim() && (
            <div className="flex flex-wrap gap-1.5">
              {SHOPPING_CATEGORIES.map((c) => (
                <button
                  key={c}
                  className="choice" aria-pressed={cat === c}
                  onClick={() => setCat(c)}
                >
                  {c}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 종류 필터 */}
        {items.length > 0 && (
          <div className="flex flex-wrap gap-x-3">
            <button
              className="filter" aria-pressed={activeCat === null}
              onClick={() => setActiveCat(null)}
            >
              전체
            </button>
            {SHOPPING_CATEGORIES.map((c) => {
              const sum = items.filter((x) => x.category === c).reduce((s, x) => s + (x.price || 0) * (x.qty || 1), 0);
              const count = items.filter((x) => x.category === c).length;
              if (count === 0) return null;
              return (
                <button
                  key={c}
                  className="filter" aria-pressed={activeCat === c}
                  onClick={() => setActiveCat(activeCat === c ? null : c)}
                >
                  {c} ¥{Math.round(sum).toLocaleString()}
                </button>
              );
            })}
          </div>
        )}

        {loading ? (
          <Spinner label="살 물건을 불러오는 중…" />
        ) : items.length === 0 ? !offline && (
          <div className="card p-8 text-center text-sm text-muted">
            <ItemArt name="shopping" />
            {person ? `${person.name} 목록이` : "함께 살 목록이"} 비어 있어요. 물건 이름을 적고 추가해 주세요.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-2">
              {remaining.map((it) => (
                <Row key={it.id} it={it} onToggle={toggle} onPatch={patch} onRemove={remove} onEdit={() => setEditing(it)} />
              ))}
            </div>
            {done.length > 0 && (
              <div>
                <p className="mb-2 px-1 text-xs font-medium text-muted">구매 완료 ({done.length})</p>
                <div className="space-y-2">
                  {done.map((it) => (
                    <Row key={it.id} it={it} onToggle={toggle} onPatch={patch} onRemove={remove} onEdit={() => setEditing(it)} />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
        }
      />

      {editing && (
        <EditSheet item={editing} people={people} onClose={() => setEditing(null)} onSave={async (f) => { await patch(editing.id, f); setEditing(null); }} />
      )}
      {editingPeople && (
        <PeopleSheet
          tripId={trip.id} people={people} onClose={() => setEditingPeople(false)}
          onSaved={async () => { await Promise.all([load(), reload()]); }}
        />
      )}
    </>
  );
}

function Row({
  it, onToggle, onPatch, onRemove, onEdit,
}: {
  it: ShoppingItem;
  onToggle: (it: ShoppingItem) => void;
  onPatch: (id: string, f: Partial<ShoppingItem>) => void;
  onRemove: (id: string) => void;
  onEdit: () => void;
}) {
  const lineTotal = (it.price || 0) * (it.qty || 1);
  return (
    <div className="card p-3">
      <div className="flex items-center gap-3">
        <button
          onClick={() => onToggle(it)}
          aria-label={`${it.name} ${it.checked ? "구매 취소" : "구매 완료"}`}
          aria-pressed={it.checked}
          className="flex h-11 w-11 shrink-0 items-center justify-center"
        >
          <span className={`box ${it.checked ? "box-on" : ""}`} />
        </button>
        <button className="min-w-0 flex-1 text-left" onClick={onEdit}>
          <span className={`text-sm ${it.checked ? "text-muted line-through" : "text-ink"}`}>{it.name}</span>
          <span className="ml-2 text-xs text-muted">{it.category}</span>
        </button>
        <span className="shrink-0 text-sm font-bold text-ink">
          {lineTotal > 0 ? `¥${Math.round(lineTotal).toLocaleString()}` : "—"}
        </span>
      </div>
      {/* 가격/개수 인라인 입력 */}
      <div className="mt-2 flex flex-wrap items-center gap-2 pl-1 text-sm">
        <span className="text-muted">단가</span>
        <div className="flex items-center rounded-lg border border-line bg-white px-2">
          <span className="text-muted">¥</span>
          <input
            type="number"
            inputMode="numeric"
            className="w-16 bg-transparent py-1 text-right outline-none"
            value={it.price || ""}
            placeholder="0"
            onChange={(e) => onPatch(it.id, { price: Number(e.target.value) || 0 })}
          />
        </div>
        <span className="text-muted">개수</span>
        <div className="flex flex-wrap items-center gap-2">
          <button className="link text-sm" aria-label={`${it.name} 개수 줄이기`} onClick={() => onPatch(it.id, { qty: Math.max(1, (it.qty || 1) - 1) })}>줄이기</button>
          <span className="text-lg font-bold">{it.qty || 1}</span>
          <button className="link text-sm" aria-label={`${it.name} 개수 늘리기`} onClick={() => onPatch(it.id, { qty: (it.qty || 1) + 1 })}>늘리기</button>
        </div>
        <button className="ml-auto text-torii" onClick={() => onRemove(it.id)}>삭제</button>
      </div>
    </div>
  );
}

function EditSheet({
  item, people, onClose, onSave,
}: {
  item: ShoppingItem;
  people: TripPerson[];
  onClose: () => void;
  onSave: (f: Partial<ShoppingItem>) => void;
}) {
  const [name, setName] = useState(item.name);
  const [category, setCategory] = useState(item.category);
  const [note, setNote] = useState(item.note || "");
  const [owner, setOwner] = useState(item.person_id || "");

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40" onClick={onClose}>
      <div className="w-full max-w-md rounded-t-3xl bg-paper p-4" onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line" />
        <h2 className="mb-3 text-lg font-bold">항목 수정</h2>
        <label className="mb-2 block text-sm">
          <span className="text-muted">이름</span>
          <input className="field mt-1" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <div className="mb-2">
          <span className="text-sm text-muted">종류</span>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {SHOPPING_CATEGORIES.map((c) => (
              <button
                key={c}
                className="choice" aria-pressed={category === c}
                onClick={() => setCategory(c)}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
        <label className="mb-2 block text-sm">
          <span className="text-muted">누구의 목록</span>
          <select className="field mt-1" value={owner} onChange={(e) => setOwner(e.target.value)}>
            <option value="">함께</option>
            {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <label className="block text-sm">
          <span className="text-muted">메모</span>
          <input className="field mt-1" value={note} onChange={(e) => setNote(e.target.value)} placeholder="예: 면세 가능, 3층" />
        </label>
        <button className="btn-primary mt-4 w-full" onClick={() => onSave({ name: name.trim() || item.name, category, note: note || null, person_id: owner || null })}>
          저장
        </button>
        <button className="btn-ghost mt-2 w-full" onClick={onClose}>닫기</button>
      </div>
    </div>
  );
}
