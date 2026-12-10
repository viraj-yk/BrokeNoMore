import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Tooltip({
  label,
  children,
  side = "top",
  className,
}: {
  label: ReactNode;
  children: ReactNode;
  side?: "top" | "bottom" | "right";
  className?: string;
}) {
  const positions = {
    top: "bottom-full left-1/2 mb-2 -translate-x-1/2",
    bottom: "top-full left-1/2 mt-2 -translate-x-1/2",
    right: "left-full top-1/2 ml-2 -translate-y-1/2",
  } as const;
  return (
    <span className={cn("group relative inline-flex", className)}>
      {children}
      <span
        role="tooltip"
        className={cn(
          "pointer-events-none absolute z-50 hidden w-max max-w-[220px] rounded-lg border border-line bg-base-deep px-2.5 py-1.5 text-[11px] font-medium leading-snug text-ink opacity-0 shadow-xl transition-opacity duration-150 sm:block",
          "group-hover:opacity-100 group-focus-within:opacity-100",
          positions[side],
        )}
      >
        {label}
      </span>
    </span>
  );
}

export function Pill({
  children,
  tone = "muted",
  icon,
  className,
}: {
  children: ReactNode;
  tone?: "primary" | "gold" | "coral" | "muted" | "blue";
  icon?: ReactNode;
  className?: string;
}) {
  const tones = {
    primary: "border-primary/30 bg-primary/10 text-primary",
    gold: "border-gold/30 bg-gold/10 text-gold",
    coral: "border-coral/30 bg-coral/10 text-coral",
    muted: "border-line bg-white/[0.04] text-muted",
    blue: "border-[#60A5FA]/30 bg-[#60A5FA]/10 text-[#93C5FD]",
  } as const;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold",
        tones[tone],
        className,
      )}
    >
      {icon}
      {children}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "animate-shimmer rounded-lg bg-[linear-gradient(90deg,rgba(51,65,85,0.35)_25%,rgba(71,85,105,0.55)_37%,rgba(51,65,85,0.35)_63%)] bg-[length:600px_100%]",
        className,
      )}
    />
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-12 text-center", className)}>
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-line bg-white/[0.04] text-muted">
        {icon}
      </div>
      <p className="text-sm font-semibold text-ink">{title}</p>
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
