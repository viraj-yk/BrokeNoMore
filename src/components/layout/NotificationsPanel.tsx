import { AnimatePresence, motion } from "framer-motion";
import { Bell, BellOff, CheckCheck, Coins, Flame, Gift, Sparkles, Target, Wallet } from "lucide-react";
import { useSpendly } from "@/lib/store";
import { cn } from "@/lib/utils";
import { localizeMoneyText } from "@/lib/currency";
import type { AppNotification } from "@/lib/types";

const KIND_ICON: Record<AppNotification["kind"], React.ReactNode> = {
  reward: <Gift className="h-3.5 w-3.5" />,
  quest: <Target className="h-3.5 w-3.5" />,
  city: <Sparkles className="h-3.5 w-3.5" />,
  budget: <Wallet className="h-3.5 w-3.5" />,
  streak: <Flame className="h-3.5 w-3.5" />,
  system: <Coins className="h-3.5 w-3.5" />,
};

const KIND_TONE: Record<AppNotification["kind"], string> = {
  reward: "text-gold border-gold/30 bg-gold/10",
  quest: "text-primary border-primary/30 bg-primary/10",
  city: "text-[#93C5FD] border-[#60A5FA]/30 bg-[#60A5FA]/10",
  budget: "text-coral border-coral/30 bg-coral/10",
  streak: "text-gold border-gold/30 bg-gold/10",
  system: "text-muted border-line bg-white/5",
};

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? "yesterday" : `${days}d ago`;
}

export function NotificationsPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, readNotifications } = useSpendly();
  const unread = state.notifications.filter((n) => !n.read).length;

  return (
    <AnimatePresence>
      {open ? (
        <>
          <button
            className="fixed inset-0 z-40 cursor-default"
            aria-label="Close notifications"
            onClick={onClose}
            tabIndex={-1}
          />
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.99 }}
            transition={{ duration: 0.16 }}
            className="absolute right-0 top-[calc(100%+8px)] z-50 w-[min(360px,calc(100vw-24px))] overflow-hidden rounded-xl border border-line bg-panel shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-line/70 px-4 py-3">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-primary" />
                <p className="text-sm font-bold text-ink">Notifications</p>
                {unread ? (
                  <span className="rounded-full bg-coral/20 px-1.5 py-0.5 text-[10px] font-bold text-coral">{unread}</span>
                ) : null}
              </div>
              <button
                onClick={readNotifications}
                disabled={!unread}
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-semibold text-muted transition hover:text-ink disabled:opacity-40"
              >
                <CheckCheck className="h-3.5 w-3.5" /> Mark all read
              </button>
            </div>
            <div className="max-h-[380px] overflow-y-auto">
              {state.notifications.length === 0 ? (
                <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
                  <BellOff className="h-5 w-5 text-muted" />
                  <p className="text-xs text-muted">Nothing here yet. Keep building.</p>
                </div>
              ) : (
                state.notifications.map((n) => (
                  <div
                    key={n.id}
                    className={cn(
                      "flex gap-3 border-b border-line/40 px-4 py-3 transition last:border-0",
                      !n.read && "bg-white/[0.025]",
                    )}
                  >
                    <span className={cn("mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border", KIND_TONE[n.kind])}>
                      {KIND_ICON[n.kind]}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-semibold text-ink">{n.title}</p>
                        <span className="shrink-0 text-[10px] text-muted">{timeAgo(n.at)}</span>
                      </div>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-muted">{localizeMoneyText(n.body)}</p>
                    </div>
                    {!n.read ? <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" /> : null}
                  </div>
                ))
              )}
            </div>
          </motion.div>
        </>
      ) : null}
    </AnimatePresence>
  );
}
