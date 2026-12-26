"use client";

import { useTrip } from "@/components/TripProvider";
import type { ChecklistItem } from "@/lib/types";

export default function Checklist({ items, today }: { items: ChecklistItem[]; today: string }) {
  const { offline, toggleCheck } = useTrip();
  return (
    <ul className="stitched">
      {items.map((c) => (
        <li key={c.id} className="py-1">
          <label className="flex min-h-[48px] items-center gap-3">
            <input
              type="checkbox" className="h-6 w-6 shrink-0 accent-transit"
              checked={c.done} disabled={offline} onChange={() => toggleCheck(c)}
            />
            <span className="min-w-0">
              <span className={`block font-bold ${c.done ? "text-muted line-through" : ""}`}>{c.title}</span>
              <span className="block text-sm text-muted">
                {c.note}
                {c.note && c.due_date && " · "}
                {c.due_date && (
                  <span className={!c.done && c.due_date <= today ? "font-bold text-torii" : ""}>
                    {c.due_date === today ? "오늘까지" : `${c.due_date.slice(5).replace("-", ".")}까지`}
                  </span>
                )}
              </span>
            </span>
          </label>
          {c.url && (
            <a className="link ml-9 text-sm" href={c.url} target="_blank" rel="noopener noreferrer">사이트 열기</a>
          )}
        </li>
      ))}
    </ul>
  );
}
