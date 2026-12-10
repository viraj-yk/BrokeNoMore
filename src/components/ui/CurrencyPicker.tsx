import { useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Loader2, RefreshCw, Search } from "lucide-react";
import {
  currencyOptions,
  currencySymbol,
  effectiveCurrency,
  type CurrencyOption,
} from "@/lib/currency";
import { useSpendly } from "@/lib/store";
import { cn } from "@/lib/utils";
import { Modal } from "./Modal";
import { Button } from "./Button";

function statusLine({
  status,
  fetchedAt,
  provider,
  error,
}: {
  status: string;
  fetchedAt: number | null;
  provider: string | null;
  error: string | null;
}) {
  if (status === "loading") return "Fetching live exchange rates…";
  if (status === "error") return error ?? "Live exchange rates are unavailable.";
  if (status === "stale") return error ?? "Live rates are unavailable — using cached rates.";
  if (fetchedAt) {
    return `Live rates · ${new Date(fetchedAt).toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    })}${provider ? ` · ${provider}` : ""}`;
  }
  return "Waiting for exchange rates…";
}

export function CurrencyPicker({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  const { state, setCurrency, refreshRates } = useSpendly();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const listRef = useRef<HTMLUListElement>(null);

  const selected = state.displayCurrency;
  const shown = effectiveCurrency(selected, state.fx);
  const options = useMemo(() => currencyOptions(state.fx), [state.fx]);
  const filtered = useMemo<CurrencyOption[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.code.toLowerCase().includes(q) ||
        o.name.toLowerCase().includes(q) ||
        o.symbol.toLowerCase().includes(q),
    );
  }, [options, query]);

  const select = (code: string) => {
    setCurrency(code);
    setOpen(false);
    setQuery("");
  };

  const openPicker = () => {
    setOpen(true);
    setQuery("");
    const index = options.findIndex((o) => o.code === selected);
    setActiveIndex(index > 0 ? index : 0);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!filtered.length) return;
      const delta = event.key === "ArrowDown" ? 1 : -1;
      const next = (activeIndex + delta + filtered.length) % filtered.length;
      setActiveIndex(next);
      listRef.current?.children[next]?.scrollIntoView({ block: "nearest" });
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      const next = event.key === "Home" ? 0 : filtered.length - 1;
      if (next < 0) return;
      setActiveIndex(next);
      listRef.current?.children[next]?.scrollIntoView({ block: "nearest" });
    } else if (event.key === "Enter") {
      event.preventDefault();
      const option = filtered[activeIndex];
      if (option) select(option.code);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={openPicker}
        aria-haspopup="dialog"
        aria-label={`Change currency · currently ${shown}`}
        className={cn(
          "flex h-9 items-center gap-1.5 rounded-xl border border-line bg-white/[0.04] text-[11px] font-semibold text-ink transition hover:border-primary/40 hover:text-primary",
          compact ? "px-2.5" : "px-3",
          className,
        )}
      >
        <span className="text-[13px] leading-none">{currencySymbol(shown)}</span>
        <span className="tabular-nums">{shown}</span>
        <ChevronDown className="h-3.5 w-3.5 text-muted" />
      </button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Display currency"
        description="Amounts are converted with live exchange rates. Your saved expenses stay in their original currency."
        size="md"
      >
        <div className="space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
            <input
              autoFocus
              role="combobox"
              aria-expanded
              aria-controls="currency-listbox"
              aria-autocomplete="list"
              aria-activedescendant={
                filtered[activeIndex] ? `currency-option-${filtered[activeIndex].code}` : undefined
              }
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveIndex(0);
              }}
              onKeyDown={onKeyDown}
              placeholder="Search by name, code or symbol…"
              aria-label="Search currencies"
              className="w-full rounded-xl border border-line bg-base/60 py-2 pl-9 pr-3 text-sm text-ink placeholder:text-muted/60 focus:border-primary/50 focus:outline-none"
            />
          </div>

          <ul
            ref={listRef}
            id="currency-listbox"
            role="listbox"
            aria-label="Currencies"
            className="max-h-[46vh] space-y-0.5 overflow-y-auto pr-1"
          >
            {filtered.map((option, index) => {
              const isSelected = option.code === selected;
              const isActive = index === activeIndex;
              return (
                <li key={option.code}>
                  <button
                    type="button"
                    id={`currency-option-${option.code}`}
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => select(option.code)}
                    onMouseEnter={() => setActiveIndex(index)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition",
                      isActive ? "bg-white/[0.06]" : "hover:bg-white/[0.04]",
                      isSelected && "border border-primary/30 bg-primary/[0.07]",
                    )}
                  >
                    <span className="flex h-7 w-9 shrink-0 items-center justify-center rounded-md border border-line/70 bg-base/50 text-[12px] font-bold text-ink">
                      {option.symbol}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12px] font-semibold text-ink">
                        {option.name}
                      </span>
                      <span className="block text-[10px] text-muted">{option.code}</span>
                    </span>
                    {isSelected ? <Check className="h-4 w-4 shrink-0 text-primary" /> : null}
                  </button>
                </li>
              );
            })}
            {!filtered.length ? (
              <li className="px-2.5 py-6 text-center text-[11px] text-muted">
                No currency matches “{query}”.
              </li>
            ) : null}
          </ul>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line/60 bg-base/30 px-2.5 py-2">
            <p className="min-w-0 flex-1 text-[10px] leading-relaxed text-muted">
              {statusLine(state.fx)}
              {shown !== selected ? ` · No rate for ${selected} yet, showing INR.` : null}
            </p>
            <Button
              size="sm"
              variant="ghost"
              disabled={refreshing || state.fx.status === "loading"}
              onClick={async () => {
                setRefreshing(true);
                await refreshRates();
                setRefreshing(false);
              }}
              icon={
                refreshing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )
              }
            >
              Refresh rates
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
