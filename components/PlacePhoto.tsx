"use client";

// 일정에 붙는 장소 사진. crossOrigin 이 있어야 서비스 워커가 저장해 오프라인에서도 보여준다
export default function PlacePhoto({ src, className }: { src: string; className: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src} alt="" crossOrigin="anonymous" loading="lazy"
      className={`shrink-0 rounded-lg object-cover ${className}`}
      onError={(e) => { e.currentTarget.style.display = "none"; }}
    />
  );
}
