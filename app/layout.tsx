import type { Metadata, Viewport } from "next";
import { Noto_Sans_KR } from "next/font/google";
import "./globals.css";
import AuthGate from "@/components/AuthGate";
import ServiceWorker from "@/components/ServiceWorker";
import { InkFilter } from "@/components/Stamp";

const noto = Noto_Sans_KR({ variable: "--font-noto", display: "swap", preload: false });

export const metadata: Metadata = {
  title: "Tabi · 여행권",
  description: "일정 · 가계부 · 번역 · 길찾기를 담은 여행 노트",
  appleWebApp: { capable: true, title: "Tabi", statusBarStyle: "default" },
  icons: { icon: "/icons/app-192.png", apple: "/icons/app-180.png" },
};

export const viewport: Viewport = {
  themeColor: "#22395C",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" className={`${noto.variable} font-sans`}>
      <body>
        <InkFilter />
        <ServiceWorker />
        <div className="mx-auto min-h-dvh max-w-md">
          <AuthGate>{children}</AuthGate>
        </div>
      </body>
    </html>
  );
}
