"use client";

import { useEffect } from "react";

// 배포마다 주소가 달라져 새 화면 파일을 다시 저장한다
export default function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register(`/sw.js?v=${process.env.NEXT_PUBLIC_BUILD_ID}`)
      .then(() => navigator.serviceWorker.ready)
      .then((reg) => {
        // 이번에 쓴 글꼴 조각은 서비스 워커가 켜지기 전에 받아 저장되지 않았으므로 함께 알려준다
        const fonts = performance.getEntriesByType("resource").map((r) => r.name).filter((u) => u.includes("/_next/static/media/"));
        reg.active?.postMessage(fonts);
      })
      .catch((e) => console.warn("오프라인 준비 실패", e));
  }, []);
  return null;
}
