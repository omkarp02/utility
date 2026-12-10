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
