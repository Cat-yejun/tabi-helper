"use client";

import { useTrip } from "@/components/TripProvider";
import type { ChecklistItem } from "@/lib/types";

export default function Checklist({ items, today }: { items: ChecklistItem[]; today: string }) {
  const { offline, toggleCheck } = useTrip();
  return (
    <ul className="divide-y divide-line">
      {items.map((c) => (
        <li key={c.id} className="flex items-center gap-3 py-2">
          <label className="flex min-h-[48px] min-w-0 flex-1 items-center gap-3">
            <input
              type="checkbox" className="h-6 w-6 shrink-0 accent-transit"
              checked={c.done} disabled={offline} onChange={() => toggleCheck(c)}
            />
            <span className="min-w-0">
              <span className={`block font-bold ${c.done ? "text-muted line-through" : ""}`}>{c.title}</span>
              <span className="flex flex-wrap gap-x-3 text-sm text-muted">
                {c.note && <span>{c.note}</span>}
                {c.due_date && (
                  <span className={!c.done && c.due_date <= today ? "font-bold text-torii" : ""}>
                    {c.due_date === today ? "오늘까지" : `${c.due_date.slice(5).replace("-", ".")}까지`}
                  </span>
                )}
              </span>
            </span>
          </label>
          {c.url && (
            <a className="link shrink-0 text-sm" href={c.url} aria-label={`${c.title} 사이트 열기`} target="_blank" rel="noopener noreferrer">사이트</a>
          )}
        </li>
      ))}
    </ul>
  );
}
