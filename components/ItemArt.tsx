"use client";

export default function ItemArt({ name }: { name: "receipt" | "shopping" | "suitcase" }) {
  return <img src={`/embroidery/item-${name}.webp`} width={80} height={80} alt="" aria-hidden="true" className="mx-auto mb-4 object-contain" onError={(event) => { event.currentTarget.style.display = "none"; }} />;
}
