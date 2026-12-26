"use client";

export type IconName = "today" | "plan" | "receipt" | "translate" | "more" | "stamp" | "check" | "bag" | "journal" | "map" | "chat" | "people" | "import" | "user" | "camera" | "photo" | "video" | "mic" | "pin" | "pencil" | "train" | "walk" | "close" | "done" | "plane";

export default function Icon({ name, size = 24, className = "" }: { name: IconName; size?: number; className?: string }) {
  // These objects are embroidered artwork, never font glyphs.
  return <img src={`/embroidery/icon-${name}.webp`} width={size} height={size} alt="" aria-hidden="true" onError={(event) => { event.currentTarget.style.visibility = "hidden"; }} className={`inline-block shrink-0 object-contain align-middle ${className}`} />;
}
