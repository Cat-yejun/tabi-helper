import { NextRequest, NextResponse } from "next/server";
import { withAuth } from "@/lib/server-auth";
import { anthropic, MODEL, joinText, parseDataUrl } from "@/lib/anthropic";

export const runtime = "nodejs";
export const maxDuration = 60;

type Msg = { role: "user" | "assistant"; content: string; image?: string | null };

// 여행 비서: 대화 히스토리(+선택적 이미지)를 받아 다음 답변 생성
export const POST = withAuth(async (req: NextRequest) => {
  try {
    const { messages, city } = (await req.json()) as { messages: Msg[]; city?: string };
    if (!messages?.length)
      return NextResponse.json({ error: "messages 가 필요합니다" }, { status: 400 });

    const sys =
      "너는 일본 여행 중인 한국인 여행자를 돕는 친절한 현지 비서야. " +
      `현재 여행지: ${city || "일본"}. ` +
      "교통, 맛집, 관광, 예절, 일본어 표현, 환율과 결제, 응급 상황 등 무엇이든 실용적으로 답해. " +
      "사진을 보내면 그 안의 음식, 표지판, 상품, 장소가 무엇인지 설명하고 여행에 도움되는 정보를 덧붙여. " +
      "답은 한국어로, 모바일 채팅에서 읽기 쉽게 간결하게. 필요하면 짧은 일본어 표현과 발음을 함께 줘. " +
      "서식은 최소화해: 표, 큰제목(#), 코드블록은 쓰지 말고, 꼭 필요할 때만 - 목록이나 **굵게**를 가볍게 써. " +
      "이모지와 가운뎃점(U+00B7)은 쓰지 마. " +
      "확실하지 않은 최신 정보(운영시간, 요금)는 추정임을 밝히고 현장 확인을 권해.";

    // 이미지가 포함된 메시지는 멀티모달 content 로 변환
    const apiMessages = messages.map((m) => {
      if (m.role === "user" && m.image) {
        const { mediaType, data } = parseDataUrl(m.image);
        return {
          role: "user" as const,
          content: [
            { type: "image" as const, source: { type: "base64" as const, media_type: mediaType as any, data } },
            { type: "text" as const, text: m.content || "이 사진에 대해 설명해줘." },
          ],
        };
      }
      return { role: m.role, content: m.content };
    });

    const res = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 1500,
      system: sys,
      messages: apiMessages as any,
    });

    return NextResponse.json({ reply: joinText(res.content) });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "응답 실패" }, { status: 500 });
  }
});
