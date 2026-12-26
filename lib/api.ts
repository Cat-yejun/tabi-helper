"use client";

import { supabase } from "@/lib/supabase";

// 로그인 토큰을 붙여 우리 API 를 부른다. 실패하면 화면에 보여줄 수 있는 메시지로 던진다.
export async function apiPost<T>(path: string, body: unknown): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("로그인이 필요해요");
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json) throw new Error(json?.error || `서버 오류 (${res.status})`);
  return json as T;
}
