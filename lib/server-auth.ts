import { NextRequest, NextResponse } from "next/server";
import { createClient, type User } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  { auth: { persistSession: false, autoRefreshToken: false } }
);

const DOMAIN = "@tabi.local";

// AI 기능을 쓸 수 있는 아이디인지. user_metadata 는 사용자가 바꿀 수 있어 이메일로만 판단한다.
function isAllowed(user: User): boolean {
  const allowed = (process.env.ALLOWED_USERNAMES || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (!allowed.length) return process.env.NODE_ENV !== "production";
  const email = (user.email || "").toLowerCase();
  return email.endsWith(DOMAIN) && allowed.includes(email.slice(0, -DOMAIN.length));
}

// 로그인(401)과 허용 목록(403)을 통과한 요청만 handler 로 넘긴다
export function withAuth(handler: (req: NextRequest) => Promise<NextResponse>) {
  return async (req: NextRequest): Promise<NextResponse> => {
    const token = req.headers.get("authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1];
    if (!token) return NextResponse.json({ error: "로그인이 필요해요" }, { status: 401 });
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data.user)
      return NextResponse.json({ error: "로그인이 만료됐어요. 다시 로그인해 주세요." }, { status: 401 });
    if (!isAllowed(data.user))
      return NextResponse.json({ error: "이 계정은 AI 기능을 쓸 수 없어요" }, { status: 403 });
    return handler(req);
  };
}
