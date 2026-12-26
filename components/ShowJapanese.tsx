"use client";

import { createPortal } from "react-dom";

// 택시 기사나 직원에게 화면을 그대로 보여준다
export default function ShowJapanese({ query, onClose }: { query: string; onClose: () => void }) {
  return createPortal(
    <div className="fixed inset-0 z-[70] flex flex-col bg-paper p-6 text-ink" role="dialog" aria-modal="true" aria-label="일본어로 보여주기">
      <div lang="ja" className="flex min-h-0 flex-1 flex-col justify-center gap-6 overflow-y-auto text-center">
        <p className="text-2xl font-bold text-muted">ここへ行きたいです</p>
        <p className="break-words font-extrabold leading-tight" style={{ fontSize: query.length <= 8 ? "min(15vw, 88px)" : query.length <= 16 ? "min(12vw, 68px)" : "min(9vw, 52px)" }}>
          {query}
        </p>
      </div>
      <button className="btn-ghost w-full" onClick={onClose} autoFocus>닫기</button>
    </div>,
    document.body
  );
}
