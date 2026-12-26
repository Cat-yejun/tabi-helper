"use client";
import ItemArt from "@/components/ItemArt";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Passport, { PageTitle } from "@/components/Passport";
import { useTrip } from "@/components/TripProvider";
import { formatDay } from "@/lib/date";
import { supabase } from "@/lib/supabase";
import { checkTripFile, type TripFile } from "@/lib/trip-file";

export default function ImportPage() {
  const router = useRouter();
  const { trips, userId, offline, selectTrip } = useTrip();
  const [file, setFile] = useState<TripFile | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    const result = checkTripFile(await f.text());
    setFile(result.file);
    setErrors(result.errors);
  }

  async function save() {
    setBusy(true);
    const { data, error } = await supabase.rpc("import_trip", { p: file });
    if (error) {
      setErrors(["파일의 일정을 저장하지 못했어요: " + error.message]);
      setBusy(false);
      return;
    }
    selectTrip(data as string);
    router.push("/itinerary");
  }

  const t = file?.trip;
  const already = !!t && trips.some((x) => x.user_id === userId && x.import_key === t.import_key);

  return (
    <Passport
      top={<PageTitle title="일정 파일 가져오기" subtitle="JSON 파일을 고르면 저장하기 전에 먼저 보여드려요." />}
      bottom={
        <div className="space-y-4">
          {!file && <ItemArt name="suitcase" />}
          <label className={`btn-ghost w-full cursor-pointer ${offline ? "opacity-40" : ""}`}>
            {file ? "다른 파일 고르기" : "파일 고르기"}
            <input type="file" accept="application/json,.json" className="sr-only" onChange={pick} disabled={offline} />
          </label>
          {errors.length > 0 && (
            <div role="alert">
              <p className="font-bold text-torii">가져올 수 없어요. 고칠 곳 {errors.length}개</p>
              <ul className="stitched mt-1 text-sm">
                {errors.slice(0, 20).map((e) => <li key={e} className="py-2">{e}</li>)}
              </ul>
              {errors.length > 20 && <p className="text-sm text-muted">외 {errors.length - 20}개</p>}
            </div>
          )}
          {file && t && (
            <>
              <dl className="facts">
                <div className="wide"><dt>여행</dt><dd>{t.title}</dd></div>
                <div className="wide"><dt>기간</dt><dd>{formatDay(t.start_date)} – {formatDay(t.end_date)}</dd></div>
                <div><dt>일정</dt><dd>{file.items.length}개</dd></div>
                <div><dt>준비</dt><dd>{file.checklist?.length ?? 0}개</dd></div>
                <div><dt>후보</dt><dd>{file.candidates?.length ?? 0}개</dd></div>
              </dl>
              {already && <p className="notice">이미 가져온 일정이에요. 다시 저장하지 않고 기존 일정을 열어요.</p>}
              <button className="stitch" onClick={save} disabled={busy || offline}>
                <span>{busy ? "저장 중…" : already ? "기존 일정 열기" : "이 일정 저장하기"}</span>
              </button>
            </>
          )}
        </div>
      }
    />
  );
}
