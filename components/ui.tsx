"use client";

// 지도와 번역도 여권의 종이 안에 같은 제목 계층을 쓴다.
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
    <header className="page-header px-5 pb-5 pt-6 text-ink">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="page-title">
            {title}
          </h1>
          {subtitle && <p className="mt-2 text-sm text-muted">{subtitle}</p>}
        </div>
        {right}
      </div>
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
