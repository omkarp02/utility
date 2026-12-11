import { UtensilsCrossed, Plane, BedDouble, Fuel, ShoppingBasket, ShoppingBag, PartyPopper, Receipt, Lightbulb, type LucideIcon } from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  food: UtensilsCrossed,
  travel: Plane,
  stay: BedDouble,
  fuel: Fuel,
  groceries: ShoppingBasket,
  shopping: ShoppingBag,
  fun: PartyPopper,
  bills: Lightbulb,
  other: Receipt,
};

export function CategoryIcon({ category, className = "size-[18px]" }: { category: string; className?: string }) {
  const Icon = ICONS[category] ?? Receipt;
  return <Icon className={className} strokeWidth={1.75} aria-hidden />;
}

// Each category gets its own pastel tile so bills are recognisable at a glance.
const TILES: Record<string, string> = {
  food: "bg-[#ffd9c2] text-[#8a3a12]",
  travel: "bg-[#cbe6ff] text-[#11508a]",
  stay: "bg-[#dcd3ff] text-[#46309e]",
  fuel: "bg-[#ffedb0] text-[#7a5600]",
  groceries: "bg-[#c8f0dc] text-[#0f5e3e]",
  shopping: "bg-[#ffd3e2] text-[#8e2350]",
  fun: "bg-[#e3f5b8] text-[#4a6310]",
  bills: "bg-[#c4f1f1] text-[#0e5e60]",
  other: "bg-brand-soft text-brand",
};

export function CategoryTile({ category, size = 48 }: { category: string; size?: number }) {
  return (
    <span className={`grid shrink-0 place-items-center rounded-[18px] ${TILES[category] ?? TILES.other}`} style={{ width: size, height: size }}>
      <CategoryIcon category={category} className="size-[45%]" />
    </span>
  );
}

const ART = new Set(["food", "travel", "stay", "fuel", "groceries", "shopping", "fun", "bills", "other", "payment"]);
const SOFT: Record<string, string> = {
  food: "#ffe6d6", travel: "#dcecff", stay: "#e8e2ff", fuel: "#fff1c6", groceries: "#d9f5e7",
  shopping: "#ffe0ea", fun: "#eef8cf", bills: "#fff4cc", other: "#e7ebff", payment: "#d9f5e7",
};

/** Big round picture for a bill: a 3D illustration on a soft circle (Fluent Emoji, MIT). */
export function CategoryArt({ category, size = 76 }: { category: string; size?: number }) {
  const key = ART.has(category) ? category : "other";
  return (
    <span className="relative grid shrink-0 place-items-center rounded-full" style={{ width: size, height: size, background: SOFT[key] }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/art/${key}.png`} alt="" width={size} height={size} loading="lazy" decoding="async" className="size-[86%] -translate-y-[3%] translate-x-[4%] object-contain drop-shadow-[0_6px_8px_rgb(17_23_58/0.18)]" />
    </span>
  );
}
