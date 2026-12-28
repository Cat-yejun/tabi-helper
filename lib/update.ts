"use client";

const INSTALL_MS = 60_000;

// 서버에 올라온 버전이 지금 화면과 다르면 그 버전을 돌려준다
export async function newerBuild(): Promise<string | null> {
  const res = await fetch("/api/version", { cache: "no-store" });
  if (!res.ok) throw new Error(`버전 확인 실패 ${res.status}`);
  const { build } = await res.json();
  return build === process.env.NEXT_PUBLIC_BUILD_ID ? null : build;
}

// 새 화면 파일을 모두 받은 뒤에 다시 연다. 그래야 연결이 느려도 예전 화면으로 돌아가지 않는다
export async function applyUpdate(build: string): Promise<void> {
  if ("serviceWorker" in navigator) {
    const reg = await navigator.serviceWorker.register(`/sw.js?v=${build}`);
    const worker = reg.installing || reg.waiting;
    if (worker) await activated(worker);
  }
  window.location.reload();
}

function activated(worker: ServiceWorker): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("시간 초과")), INSTALL_MS);
    const check = () => {
      if (worker.state === "activated") resolve();
      else if (worker.state === "redundant") reject(new Error("설치 실패"));
      else return;
      clearTimeout(timer);
    };
    worker.addEventListener("statechange", check);
    check();
  });
}
