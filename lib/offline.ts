"use client";

import type { ChecklistItem, Expense, Itinerary, ItineraryItem } from "@/lib/types";

export type TripData = {
  items: ItineraryItem[];
  checklist: ChecklistItem[];
  people: string[];
  spend: Pick<Expense, "total" | "currency" | "purchase_date">[];
  savedAt: string;
};
export type Bundle = { trips: Itinerary[]; data: Record<string, TripData> };

const STORE = "bundles";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("tabi", 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  try {
    const db = await open();
    try {
      return await new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const req = fn(tx.objectStore(STORE));
        tx.oncomplete = () => resolve(req.result);
        tx.onerror = tx.onabort = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  } catch (e) {
    // 비공개 창처럼 저장소를 못 쓰는 환경에서는 오프라인 보기만 빠진다
    console.warn("오프라인 저장소를 쓸 수 없어요", e);
    return undefined;
  }
}

export const readBundle = (userId: string) => run<Bundle | undefined>("readonly", (s) => s.get(userId));
export const saveBundle = (userId: string, b: Bundle) => run("readwrite", (s) => s.put(b, userId));
export const clearBundles = () => run("readwrite", (s) => s.clear());
