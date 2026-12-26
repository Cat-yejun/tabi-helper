"use client";

import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase, signOut, storedUser } from "@/lib/supabase";
import Passport, { PageTitle } from "@/components/Passport";
import Icon from "@/components/Icon";

export default function AccountPage() {
  const [user, setUser] = useState<User | null>(null);
  const [counts, setCounts] = useState({ expenses: 0, itineraries: 0, translations: 0 });

  useEffect(() => {
    setUser(storedUser());
    (async () => {
      const [e, i, t] = await Promise.all([
        supabase.from("expenses").select("id", { count: "exact", head: true }),
        supabase.from("itineraries").select("id", { count: "exact", head: true }),
        supabase.from("translations").select("id", { count: "exact", head: true }),
      ]);
      setCounts({
        expenses: e.count || 0,
        itineraries: i.count || 0,
        translations: t.count || 0,
      });
    })();
  }, []);

  return (
    <Passport
      top={<PageTitle title="내 정보" />}
      bottom={
      <div className="space-y-4">
        <div className="card p-5">
          <div className="flex items-center gap-3">
            <Icon name="user" size={44} />
            <div className="min-w-0">
              <p className="break-words font-medium text-ink">{(user?.user_metadata as any)?.username || user?.email?.split("@")[0] || "—"}</p>
              <p className="text-xs text-muted">
                {user?.created_at && `${new Date(user.created_at).toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" })} 가입`}
              </p>
            </div>
          </div>
        </div>

        <div className="card p-4">
          <p className="text-ink">
            여행 {counts.itineraries}개, 지출 {counts.expenses}건, 번역 {counts.translations}건을 볼 수 있어요.
          </p>
          <p className="mt-2 text-sm text-muted">일정과 가계부는 가족으로 추가한 사람에게만 보여요.</p>
        </div>

        <button className="btn-ghost w-full text-torii" onClick={() => signOut()}>
          로그아웃
        </button>
      </div>
      }
    />
  );
}
