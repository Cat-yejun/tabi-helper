"use client";

import { useEffect } from "react";

// 배포마다 주소가 달라져 새 화면 파일을 다시 저장한다
export default function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register(`/sw.js?v=${process.env.NEXT_PUBLIC_BUILD_ID}`)
      .then(() => navigator.serviceWorker.ready)
      .then((reg) => reg.active?.postMessage([])) // 손글씨 글꼴처럼 큰 파일은 화면이 뜬 뒤에 저장한다
      .catch((e) => console.warn("오프라인 준비 실패", e));
  }, []);
  return null;
}
