"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon, { type IconName } from "@/components/Icon";

const tabs: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "오늘", icon: "today" },
  { href: "/itinerary", label: "일정", icon: "plan" },
  { href: "/expenses", label: "가계부", icon: "receipt" },
  { href: "/translate", label: "번역", icon: "translate" },
  { href: "/more", label: "더보기", icon: "more" },
];

export default function Nav() {
  const path = usePathname();
  // 탭에 없는 화면은 모두 더보기 안에 있다
  const current = tabs.find((t) => t.href !== "/" && path.startsWith(t.href))?.href ?? (path === "/" ? "/" : "/more");
  return (
    <nav className="nav" aria-label="주요 화면">
      {tabs.map((t) => (
        <Link key={t.href} href={t.href} prefetch={false} aria-current={t.href === current ? "page" : undefined}>
          <Icon name={t.icon} size={31} />
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
