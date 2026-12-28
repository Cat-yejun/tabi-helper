"use client";

import { useEffect, useRef, useState } from "react";
import { applyUpdate, newerBuild } from "@/lib/update";

const CHECK_MS = 60_000;

// 홈 화면 앱은 닫지 않으면 예전 화면이 그대로 남는다. 다시 볼 때마다 새 버전이 있는지 확인한다
export function UpdateBanner() {
  const [build, setBuild] = useState<string | null>(null);
  const [state, setState] = useState<"ready" | "busy" | "failed">("ready");
  const checkedAt = useRef(0);

  useEffect(() => {
    const check = () => {
      if (document.visibilityState !== "visible" || Date.now() - checkedAt.current < CHECK_MS) return;
      checkedAt.current = Date.now();
      newerBuild().then(setBuild).catch(() => {}); // 오프라인이면 다음에 다시 확인한다
    };
    check();
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, []);

  if (!build) return null;
  return (
    <div role="status" className="banner flex items-center justify-between gap-3">
      <span className="font-bold">{state === "failed" ? "업데이트를 받지 못했어요. 연결을 확인해 주세요." : "새 버전이 나왔어요."}</span>
      <button
        className="btn-primary shrink-0" disabled={state === "busy"}
        onClick={() => { setState("busy"); applyUpdate(build).catch(() => setState("failed")); }}
      >
        {state === "busy" ? "받는 중…" : "업데이트"}
      </button>
    </div>
  );
}

export function UpdateButton() {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function run() {
    setBusy(true);
    setMsg("");
    try {
      const build = await newerBuild();
      if (build) {
        setMsg("새 버전을 받고 있어요. 다 받으면 앱이 다시 열려요.");
        return await applyUpdate(build);
      }
      setMsg("지금 최신 버전이에요.");
    } catch {
      setMsg("업데이트를 받지 못했어요. 인터넷 연결을 확인해 주세요.");
    }
    setBusy(false);
  }

  return (
    <div className="mt-5">
      <button className="btn-ghost w-full" onClick={run} disabled={busy}>앱 업데이트</button>
      {msg && <p role="status" className="mt-2 text-center text-sm text-muted">{msg}</p>}
    </div>
  );
}
