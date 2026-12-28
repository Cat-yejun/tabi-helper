"use client";

import Link from "next/link";
import Icon, { type IconName } from "@/components/Icon";
import Passport, { PageTitle } from "@/components/Passport";
import TripPicker from "@/components/TripPicker";
import { useTrip } from "@/components/TripProvider";
import { UpdateButton } from "@/components/Update";
import { toTokyo } from "@/lib/date";

const LINKS: { href: string; label: string; icon: IconName }[] = [
  { href: "/stamps", label: "도장 모음", icon: "stamp" },
  { href: "/checklist", label: "준비 목록", icon: "check" },
  { href: "/shopping", label: "쇼핑", icon: "bag" },
  { href: "/journal", label: "기록", icon: "journal" },
  { href: "/map", label: "지도", icon: "map" },
  { href: "/assistant", label: "비서", icon: "chat" },
  { href: "/family", label: "가족", icon: "people" },
  { href: "/import", label: "일정 파일 가져오기", icon: "import" },
  { href: "/account", label: "내 정보", icon: "user" },
];

export default function MorePage() {
  const { data } = useTrip();
  const at = data.savedAt && toTokyo(new Date(data.savedAt));
  return (
    <Passport
      top={
        <>
          <PageTitle title="더보기" />
          <TripPicker />
          {at && <p className="mt-2 text-sm text-muted">이 휴대폰에 {at.date.slice(5).replace("-", ".")} {at.time} 일정을 저장했어요.</p>}
        </>
      }
      bottom={
        <>
        <ul className="stitched">
          {LINKS.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="flex min-h-[54px] items-center gap-4 py-2 font-bold">
                <Icon name={l.icon} size={32} />
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
        <UpdateButton />
        </>
      }
    />
  );
}
