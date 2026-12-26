"use client";

import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { ChatMessage, Conversation } from "@/lib/types";
import { apiPost } from "@/lib/api";
import { useTrip } from "@/components/TripProvider";
import Icon from "@/components/Icon";
import { Header } from "@/components/ui";
import Markdown from "@/components/Markdown";
import { fileToResizedDataUrl } from "@/lib/image";

const suggestions = (city: string, people: number) => [
  `${city}에서 전철 환승할 때 개찰구를 나가야 하나요?`,
  "이 메뉴판의 음식과 가격을 번역해 주세요.",
  people ? `식당에서 ${people}명이라고 일본어로 어떻게 말하나요?` : "식당에서 빈자리가 있는지 일본어로 물어보고 싶어요.",
];

export default function AssistantPage() {
  const { trip, data, offline } = useTrip();
  const city = trip?.city || "일본";
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [pendingImage, setPendingImage] = useState<string | null>(null);
  const imgRef = useRef<HTMLInputElement>(null);

  async function onPickImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      setPendingImage(await fileToResizedDataUrl(file, 1280));
    } catch {
      alert("이미지를 불러오지 못했어요.");
    }
  }
  const [loading, setLoading] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  async function loadConversations() {
    const { data } = await supabase
      .from("conversations")
      .select("*")
      .order("updated_at", { ascending: false });
    if (data) {
      setConversations(data as Conversation[]);
      // 활성 대화가 없으면 가장 최근 대화를 자동 선택
      if (!activeId && data.length) selectConversation((data[0] as Conversation).id);
    }
  }
  useEffect(() => { loadConversations(); }, []); // eslint-disable-line

  async function selectConversation(id: string) {
    setActiveId(id);
    setDrawer(false);
    const { data } = await supabase
      .from("chat_messages")
      .select("*")
      .eq("conversation_id", id)
      .order("created_at", { ascending: true });
    setMessages((data as ChatMessage[]) || []);
  }

  function newConversation() {
    setActiveId(null);
    setMessages([]);
    setDrawer(false);
  }

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }, [messages, loading]);

  async function send(text: string, image?: string | null) {
    const content = text.trim();
    if ((!content && !image) || loading || offline) return;
    setInput("");
    setLoading(true);

    let convId = activeId;
    try {
      if (!convId) {
        const title = (content || "사진 질문").length > 24 ? (content || "사진 질문").slice(0, 24) + "…" : (content || "사진 질문");
        const { data, error } = await supabase
          .from("conversations")
          .insert({ title })
          .select()
          .single();
        if (error) throw error;
        convId = (data as Conversation).id;
        setActiveId(convId);
      }

      const userMsg: ChatMessage = { role: "user", content: content || "이 사진의 일본어와 가격을 설명해 주세요.", image: image || null };
      const next = [...messages, userMsg];
      setMessages(next);
      // DB엔 텍스트만 저장(이미지 용량 큼). 사진 첨부 표시만 남김
      await supabase.from("chat_messages").insert({
        role: "user",
        content: (image ? "(사진) " : "") + (content || "이 사진의 일본어와 가격을 설명해 주세요."),
        conversation_id: convId,
      });

      const { reply: answer } = await apiPost<{ reply: string }>("/api/chat", {
        messages: next.map((m) => ({ role: m.role, content: m.content, image: m.image || null })),
        city,
      });
      const reply: ChatMessage = { role: "assistant", content: answer };
      setMessages([...next, reply]);
      await supabase.from("chat_messages").insert({ role: "assistant", content: answer, conversation_id: convId });
      await supabase.from("conversations").update({ updated_at: new Date().toISOString() }).eq("id", convId);
      loadConversations();
    } catch (err: any) {
      setMessages((m) => [...m, { role: "assistant", content: "질문에 답하지 못했어요. 다시 전송해 주세요. (" + err.message + ")" }]);
    } finally {
      setLoading(false);
    }
  }

  async function deleteConversation(id: string) {
    if (!confirm("이 대화를 삭제할까요?")) return;
    await supabase.from("conversations").delete().eq("id", id);
    if (activeId === id) newConversation();
    loadConversations();
  }

  return (
    <div className="tool-page flex min-h-[calc(100dvh-var(--nav)-var(--safe)-24px)] flex-col bg-paper">
      <Header
        title="여행 비서"
        subtitle={conversations.find((c) => c.id === activeId)?.title}
        right={
          <div className="flex items-center gap-3">
            <button className="min-h-[44px] text-sm font-bold" onClick={newConversation}>새 대화</button>
            <button className="min-h-[44px] text-sm font-bold" onClick={() => setDrawer(true)}>대화 목록</button>
          </div>
        }
      />

      <div className="flex-1 space-y-3 overflow-y-auto px-5 pb-2 pt-4">
        {messages.length === 0 && (
          <div className="space-y-2">
            <p className="border-b border-line pb-4 text-sm text-muted">
              {trip ? `${trip.city || trip.title}의 전철 이용법이나 식당에서 쓸 일본어를 물어보세요. 메뉴판 사진도 보낼 수 있어요.` : "여행할 도시와 궁금한 내용을 적어 주세요. 메뉴판 사진도 보낼 수 있어요."}
            </p>
            {suggestions(city, data.people.length).map((s) => (
              <button key={s} className="suggestion w-full text-left text-sm" onClick={() => send(s)}>
                {s}
              </button>
            ))}
          </div>
        )}

        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-full rounded-sm px-3.5 py-2.5 text-sm leading-relaxed ${
                m.role === "user" ? "whitespace-pre-wrap bg-ink text-white" : "border-b border-line text-ink"
              }`}
            >
              {m.role === "user" && m.image && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={m.image} alt="첨부" className="mb-1.5 max-h-48 rounded-lg object-cover" />
              )}
              {m.role === "assistant" ? <Markdown text={m.content} /> : m.content}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex justify-start">
            <div className="rounded-2xl border border-line bg-white px-4 py-3">
              <span role="status">질문에 답하는 중…</span>
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <div className="border-t border-line bg-paper p-3">
        {pendingImage && (
          <div className="mb-2 flex items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={pendingImage} alt="첨부" className="h-16 w-16 rounded-lg object-cover" />
            <button className="text-xs text-torii" onClick={() => setPendingImage(null)}>첨부 취소</button>
          </div>
        )}
        <div className="flex items-end gap-2">
          <input ref={imgRef} type="file" accept="image/*" className="hidden" onChange={onPickImage} />
          <button
            className="btn-ghost shrink-0 px-3"
            onClick={() => imgRef.current?.click()}
            disabled={loading || offline}
            aria-label="사진 첨부"
          >
            <Icon name="camera" />
          </button>
          <textarea
            className="field max-h-28 flex-1 resize-none"
            rows={1}
            aria-label="여행 질문"
            placeholder={offline ? "인터넷에 연결되면 물어볼 수 있어요" : pendingImage ? "사진에서 궁금한 내용" : "전철이나 일본어 질문"}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                const img = pendingImage;
                setPendingImage(null);
                send(input, img);
              }
            }}
          />
          <button
            className="btn-primary px-4"
            onClick={() => { const img = pendingImage; setPendingImage(null); send(input, img); }}
            disabled={loading || offline || (!input.trim() && !pendingImage)}
          >
            전송
          </button>
        </div>
      </div>

      {/* 대화 목록 드로어 */}
      {drawer && (
        <div className="fixed inset-0 z-50 flex bg-ink/40" onClick={() => setDrawer(false)}>
          <div className="ml-auto flex h-full w-72 max-w-[80%] flex-col bg-paper p-4" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-bold">대화 목록</h2>
              <button className="text-sm text-muted" onClick={() => setDrawer(false)}>닫기</button>
            </div>
            <button className="btn-accent mb-3 w-full text-sm" onClick={newConversation}>새 대화 시작</button>
            <div className="flex-1 space-y-2 overflow-y-auto">
              {conversations.length === 0 && <p className="text-sm text-muted">아직 대화가 없어요.</p>}
              {conversations.map((c) => (
                <div
                  key={c.id}
                  className={`flex items-center gap-2 rounded-xl border p-3 ${
                    activeId === c.id ? "border-transit bg-white" : "border-line bg-white"
                  }`}
                >
                  <button className="min-w-0 flex-1 text-left" onClick={() => selectConversation(c.id)}>
                    <p className="break-words text-sm font-medium text-ink">{c.title}</p>
                    <p className="text-xs text-muted">
                      {c.updated_at && new Date(c.updated_at).toLocaleDateString("ko-KR")}
                    </p>
                  </button>
                  <button className="shrink-0 text-xs text-torii" disabled={offline} onClick={() => deleteConversation(c.id)}>
                    삭제
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
