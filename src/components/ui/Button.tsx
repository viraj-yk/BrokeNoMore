import { forwardRef } from "react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "gold" | "secondary" | "ghost" | "danger" | "outline";
type Size = "sm" | "md" | "lg" | "icon";

const variants: Record<Variant, string> = {
  primary:
    "bg-primary text-base hover:bg-primary/90 border border-primary/40 shadow-[0_8px_24px_-12px_rgba(34,197,94,0.9)]",
  gold: "bg-gold text-base hover:bg-gold/90 border border-gold/40 shadow-[0_8px_24px_-12px_rgba(250,204,21,0.9)]",
  secondary:
    "bg-white/[0.06] text-ink border border-line hover:bg-white/[0.1] hover:border-muted/50",
  ghost: "bg-transparent text-muted hover:text-ink hover:bg-white/[0.06] border border-transparent",
  danger: "bg-coral/15 text-coral border border-coral/30 hover:bg-coral/25",
  outline: "bg-transparent text-ink border border-line hover:border-primary/50 hover:text-primary",
};

const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-xs gap-1.5 rounded-lg",
  md: "h-10 px-4 text-sm gap-2 rounded-xl",
  lg: "h-12 px-6 text-[15px] gap-2 rounded-xl",
  icon: "h-9 w-9 rounded-lg justify-center",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant = "primary", size = "md", loading, icon, children, disabled, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn(
        "inline-flex select-none items-center justify-center font-semibold transition-all duration-200",
        "active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50",
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : icon}
      {children}
    </button>
  );
});
