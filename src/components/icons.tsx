import {
  BookOpen,
  Building2,
  Bus,
  CalendarCheck,
  Coffee,
  Crown,
  Film,
  GraduationCap,
  HeartPulse,
  Home,
  Landmark,
  Layers,
  PiggyBank,
  ReceiptText,
  Salad,
  Shapes,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  TrendingDown,
  Trophy,
  Trees,
  Users,
  Utensils,
  Wallet,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { CategoryId } from "@/lib/types";
import { cn } from "@/lib/utils";

const CATEGORY_ICONS: Record<CategoryId, LucideIcon> = {
  food: Utensils,
  transport: Bus,
  shopping: ShoppingBag,
  entertainment: Film,
  bills: ReceiptText,
  education: GraduationCap,
  health: HeartPulse,
  other: Shapes,
};

export function CategoryIcon({
  category,
  className,
}: {
  category: CategoryId;
  className?: string;
}) {
  const Icon = CATEGORY_ICONS[category] ?? Shapes;
  return <Icon className={cn("h-4 w-4", className)} aria-hidden="true" />;
}

const QUEST_ICONS = {
  receipt: ReceiptText,
  shield: ShieldCheck,
  salad: Salad,
  layers: Layers,
  calendar: CalendarCheck,
  piggy: PiggyBank,
  wallet: Wallet,
  trend: TrendingDown,
} as const;

export function QuestIcon({ iconKey, className }: { iconKey: keyof typeof QUEST_ICONS; className?: string }) {
  const Icon = QUEST_ICONS[iconKey] ?? Sparkles;
  return <Icon className={cn("h-4 w-4", className)} aria-hidden="true" />;
}

const BADGE_ICONS = {
  sparkles: Sparkles,
  calendar: CalendarCheck,
  crown: Crown,
  wallet: Wallet,
  trophy: Trophy,
  piggy: PiggyBank,
  building: Building2,
} as const;

export function BadgeIcon({ iconKey, className }: { iconKey: keyof typeof BADGE_ICONS; className?: string }) {
  const Icon = BADGE_ICONS[iconKey] ?? Sparkles;
  return <Icon className={cn("h-5 w-5", className)} aria-hidden="true" />;
}

const BUILDING_ICONS = {
  home: Home,
  park: Trees,
  cafe: Coffee,
  shop: ShoppingBag,
  civic: Landmark,
  tech: Building2,
} as const;

export function BuildingIcon({
  kind,
  className,
}: {
  kind: keyof typeof BUILDING_ICONS;
  className?: string;
}) {
  const Icon = BUILDING_ICONS[kind] ?? Building2;
  return <Icon className={cn("h-4 w-4", className)} aria-hidden="true" />;
}

export function ChallengeIcon({ className }: { className?: string }) {
  return <Users className={cn("h-4 w-4", className)} aria-hidden="true" />;
}
