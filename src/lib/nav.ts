import {
  ChartPie,
  Gift,
  HelpCircle,
  LayoutDashboard,
  ReceiptText,
  Settings,
  Target,
  Building2,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export interface NavItem {
  to: string;
  label: string;
  shortLabel?: string;
  icon: LucideIcon;
  title: string;
}

export const MAIN_NAV: NavItem[] = [
  { to: "/app/dashboard", label: "Dashboard", icon: LayoutDashboard, title: "Dashboard" },
  { to: "/app/city", label: "My City", icon: Building2, title: "My City" },
  { to: "/app/expenses", label: "Expenses", icon: ReceiptText, title: "Expenses" },
  { to: "/app/analytics", label: "Analytics", icon: ChartPie, title: "Analytics" },
  { to: "/app/quests", label: "Goals & Quests", shortLabel: "Quests", icon: Target, title: "Goals & Quests" },
  { to: "/app/rewards", label: "Rewards", icon: Gift, title: "Rewards" },
  { to: "/app/profile", label: "Profile", icon: UserRound, title: "Profile" },
];

export const SECONDARY_NAV: NavItem[] = [
  { to: "/app/friends", label: "Friend Challenges", icon: Users, title: "Friend Challenges" },
  { to: "/app/tools", label: "Money Tools", icon: Wallet, title: "Money Tools" },
  { to: "/app/settings", label: "Settings", icon: Settings, title: "Settings" },
  { to: "/app/help", label: "Help", icon: HelpCircle, title: "Help & Guide" },
];

export const MOBILE_NAV: NavItem[] = [
  MAIN_NAV[0],
  MAIN_NAV[1],
  MAIN_NAV[2],
  MAIN_NAV[4],
  MAIN_NAV[5],
  MAIN_NAV[6],
];

export const PAGE_TITLES: Record<string, { title: string; subtitle: string }> = {
  "/app/dashboard": { title: "Dashboard", subtitle: "Your money, your city" },
  "/app/city": { title: "My City", subtitle: "Build with your wins" },
  "/app/expenses": { title: "Expenses", subtitle: "Every expense tells a story" },
  "/app/analytics": { title: "Analytics", subtitle: "Understand the pattern" },
  "/app/quests": { title: "Goals & Quests", subtitle: "Small wins, real progress" },
  "/app/rewards": { title: "Rewards", subtitle: "Your coins, your collection" },
  "/app/profile": { title: "Profile", subtitle: "Your journey so far" },
  "/app/friends": { title: "Friend Challenges", subtitle: "Compete on percentages, not income" },
  "/app/tools": { title: "Money Tools", subtitle: "Splits and subscriptions" },
  "/app/settings": { title: "Settings", subtitle: "Tune your BrokeNoMore" },
  "/app/help": { title: "Help & Guide", subtitle: "A quick tour of everything" },
};
