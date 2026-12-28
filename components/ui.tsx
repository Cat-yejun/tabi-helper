"use client";

import { useState } from "react";
import Fold from "@/components/Fold";

// 아래에서 올라오는 입력 창
export function Sheet({ title, children, onClose, onSave, disabled }: {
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

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block min-w-0 text-sm"><span className="text-muted">{label}</span><span className="mt-1 block">{children}</span></label>;
}

// 지도, 번역, 비서처럼 한 면을 넓게 쓰는 종이의 제목
export function Header({
  title,
  subtitle,
  right,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
}) {
  return (
    <header className="page-header">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="page-title">
            {title}
          </h1>
          {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
        </div>
        {right}
      </div>
      <Fold />
    </header>
  );
}

export function Spinner({ label }: { label: string }) {
  return (
    <div className="text-sm text-muted" role="status">
      {label}
    </div>
  );
}

export function Lightbox({ src, onClose }: { src: string; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-4" onClick={onClose}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" className="max-h-full max-w-full rounded-lg object-contain" />
      <button className="absolute right-4 top-4 min-h-[44px] bg-navy px-4 py-2 text-sm text-white">
        닫기
      </button>
    </div>
  );
}

export function CategoryChip({ value }: { value?: string | null }) {
  if (!value) return null;
  return <span className="text-sm text-muted">{value}</span>;
}
