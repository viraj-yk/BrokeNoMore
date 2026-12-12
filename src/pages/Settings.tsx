import { useEffect, useState } from "react";
import { Coins, Database, Info, RefreshCw, RotateCcw, Save, Shield, SlidersHorizontal, UserRound, Wallet } from "lucide-react";
import { useSpendly } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { formatINR, monthKey, todayISO } from "@/lib/utils";
import {
  currencyName,
  currencySymbol,
  effectiveCurrency,
  fromDisplayAmount,
  toDisplayAmount,
} from "@/lib/currency";
import { CurrencyPicker } from "@/components/ui/CurrencyPicker";
import { Card, SectionHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Pill } from "@/components/ui/Extras";
import { ErrorText, Input, Label } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";

export default function Settings() {
  const { state, setProfile, setBudget, resetDemo, refreshRates } = useSpendly();
  const { demo, user } = useAuth();
  const toast = useToast();
  const [name, setName] = useState(state.profile.name);
  const [email, setEmail] = useState(state.profile.email);
  const [budget, setBudgetValue] = useState(String(Math.round(toDisplayAmount(state.monthlyBudget))));
  const [refreshing, setRefreshing] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [budgetError, setBudgetError] = useState<string | null>(null);
  const [resetOpen, setResetOpen] = useState(false);

  const saveProfile = () => {
    if (!name.trim()) {
      setProfileError("Your name can't be empty.");
      return;
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      setProfileError("Enter a valid email address.");
      return;
    }
    setProfile(name, email);
    setProfileError(null);
    toast({ title: "Profile updated", description: "Your details are saved in this browser.", variant: "success" });
  };

  // Keep the budget field in sync when the display currency or stored budget changes.
  useEffect(() => {
    setBudgetValue(String(Math.round(toDisplayAmount(state.monthlyBudget))));
  }, [state.displayCurrency, state.monthlyBudget]);

  const saveBudget = () => {
    const displayAmount = Number(budget);
    const result = setBudget(Math.round(fromDisplayAmount(displayAmount)));
    if (!result.ok) {
      setBudgetError(result.message ?? "Enter a valid budget.");
      return;
    }
    setBudgetError(null);
    toast({
      title: "Monthly budget updated",
      description: `Daily limit is now ${formatINR(Math.round(fromDisplayAmount(displayAmount) / 30))}.`,
      variant: "success",
    });
  };

  const shownCurrency = effectiveCurrency(state.displayCurrency, state.fx);
  const fxMessage =
    state.fx.status === "loading"
      ? "Fetching live exchange rates…"
      : state.fx.status === "error"
        ? state.fx.error ?? "Live exchange rates are unavailable."
        : state.fx.status === "stale"
          ? "Using cached rates — live rates could not be refreshed."
          : state.fx.fetchedAt
            ? `Rates updated ${new Date(state.fx.fetchedAt).toLocaleString("en-IN", {
                day: "numeric",
                month: "short",
                hour: "2-digit",
                minute: "2-digit",
              })}${state.fx.provider ? ` · ${state.fx.provider}` : ""}`
            : "Waiting for exchange rates…";

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-[28px]">Settings</h1>
        <p className="mt-1 text-sm text-muted">Tune your demo account, budget and local data.</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <SectionHeader title="Profile" subtitle="How your account appears in this browser" icon={<UserRound className="h-4 w-4" />} />
          <div className="space-y-3">
            <div>
              <Label htmlFor="settings-name">Display name</Label>
              <Input id="settings-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={48} />
            </div>
            <div>
              <Label htmlFor="settings-email">Email</Label>
              <Input id="settings-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <ErrorText>{profileError}</ErrorText>
            <Button size="sm" onClick={saveProfile} icon={<Save className="h-3.5 w-3.5" />}>Save profile</Button>
          </div>
        </Card>

        <Card>
          <SectionHeader
            title="Budget"
            subtitle="Sets your remaining budget, daily limit and weekly quest thresholds"
            icon={<Wallet className="h-4 w-4" />}
          />
          <div className="space-y-3">
            <div>
              <Label htmlFor="settings-budget" hint={`Minimum ${formatINR(1000)}`}>
                Monthly budget ({state.displayCurrency})
              </Label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-muted">
                  {currencySymbol(state.displayCurrency)}
                </span>
                <Input
                  id="settings-budget"
                  inputMode="numeric"
                  value={budget}
                  onChange={(e) => setBudgetValue(e.target.value.replace(/[^\d]/g, ""))}
                  className="pl-7 text-base font-bold"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                { label: "Daily limit", value: formatINR(Math.round(fromDisplayAmount(Number(budget || 0)) / 30)) },
                { label: "Weekly limit", value: formatINR(Math.round((fromDisplayAmount(Number(budget || 0)) * 7) / 30)) },
                { label: "Current spend", value: formatINR(state.expenses.filter((e) => monthKey(e.date) === monthKey(todayISO())).reduce((a, e) => a + e.amount, 0)) },
              ].map((s) => (
                <div key={s.label} className="rounded-lg border border-line/60 bg-base/30 p-2">
                  <p className="text-[9px] uppercase tracking-wide text-muted">{s.label}</p>
                  <p className="mt-0.5 truncate text-[11px] font-bold text-ink">{s.value}</p>
                </div>
              ))}
            </div>
            <ErrorText>{budgetError}</ErrorText>
            <div className="flex items-center gap-2">
              <Button size="sm" onClick={saveBudget} icon={<Save className="h-3.5 w-3.5" />}>Save budget</Button>
              <Pill tone="muted">{state.displayCurrency} formatting</Pill>
            </div>
          </div>
        </Card>
      </div>

      <Card>
        <SectionHeader
          title="Currency"
          subtitle="One display currency for every amount in the app"
          icon={<Coins className="h-4 w-4" />}
          action={<Pill tone={shownCurrency === state.displayCurrency ? "primary" : "muted"}>{shownCurrency} active</Pill>}
        />
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <CurrencyPicker />
            <p className="text-[11px] text-muted">
              {currencyName(state.displayCurrency)} · amounts are stored once and converted for display.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line/60 bg-base/30 px-3 py-2">
            <p className="text-[10px] leading-relaxed text-muted">{fxMessage}</p>
            <Button
              size="sm"
              variant="ghost"
              disabled={refreshing || state.fx.status === "loading"}
              onClick={async () => {
                setRefreshing(true);
                const ok = await refreshRates();
                setRefreshing(false);
                toast({
                  title: ok ? "Exchange rates updated" : "Rates unavailable",
                  description: ok
                    ? `Now converting from INR with live ${state.fx.provider ?? "provider"} rates.`
                    : "Your saved data is untouched. Amounts fall back to INR until rates return.",
                  variant: ok ? "success" : "error",
                });
              }}
              icon={refreshing ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            >
              Refresh rates
            </Button>
          </div>
          {shownCurrency !== state.displayCurrency ? (
            <p className="rounded-xl border border-gold/30 bg-gold/[0.06] p-3 text-[10px] leading-relaxed text-gold">
              No exchange rate for {state.displayCurrency} yet, so amounts are shown in INR. Your preference is
              saved and will be applied as soon as rates load.
            </p>
          ) : null}
          <p className="text-[10px] leading-relaxed text-muted">
            Existing records keep their original values. Converting USD → EUR reuses the stored INR amount, so
            nothing is converted twice.
          </p>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <Card>
          <SectionHeader
            title={demo ? "Demo data" : "Your data"}
            subtitle={demo ? "Everything here is illustrative and fully local" : "Saved to your private account"}
            icon={<Database className="h-4 w-4" />}
          />
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line/60 bg-base/30 p-3">
              <div>
                <p className="text-[12px] font-semibold text-ink">{demo ? "Reset demo" : "Reset my data"}</p>
                <p className="mt-0.5 text-[10px] text-muted">
                  {demo
                    ? `Restores Alex Morgan, ${formatINR(20000)} budget, 850 coins and the seeded city. Your changes will be lost.`
                    : `Clears your expenses, goals, city and rewards for this account. Your sign-in stays the same.`}
                </p>
              </div>
              <Button size="sm" variant="danger" onClick={() => setResetOpen(true)} icon={<RotateCcw className="h-3.5 w-3.5" />}>
                Reset
              </Button>
            </div>
            <div className="flex items-start gap-2 rounded-xl border border-[#60A5FA]/20 bg-[#60A5FA]/[0.05] p-3">
              <Shield className="mt-0.5 h-4 w-4 shrink-0 text-[#93C5FD]" />
              <p className="text-[10px] leading-relaxed text-muted">
                {demo
                  ? "Demo mode keeps its data in this browser's localStorage only. Nothing is sent to the server and no account is created."
                  : "Your records are stored on the server against your account. The session cookie is HttpOnly, and the server checks ownership on every request."}
              </p>
            </div>
            <div className="flex items-start gap-2 rounded-xl border border-line/60 bg-base/30 p-3">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
              <p className="text-[10px] leading-relaxed text-muted">
                {demo
                  ? "XP, coins and purchases are validated in the client store for this demo. No rewards touch a real account."
                  : "Your account data is saved to the database after each change. Another signed-in user can never read or write it."}
              </p>
            </div>
          </div>
        </Card>

        <Card>
          <SectionHeader title="Accessibility & preferences" subtitle="Respecting your system settings" icon={<SlidersHorizontal className="h-4 w-4" />} />
          <div className="space-y-2.5">
            {[
              { label: "Reduced motion", value: "Follows your OS setting", note: "Animations are minimised automatically when reduced motion is on." },
              { label: "Keyboard access", value: "Enabled", note: "Dialogs close with Escape; focus moves to the first field." },
              {
                label: "Persistence",
                value: demo ? "localStorage" : "Account database",
                note: demo ? "Demo survives page refreshes; reset any time." : "Your data follows your account on every device.",
              },
            ].map((row) => (
              <div key={row.label} className="rounded-xl border border-line/60 bg-base/30 p-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold text-ink">{row.label}</p>
                  <Pill tone="primary">{row.value}</Pill>
                </div>
                <p className="mt-1 text-[10px] text-muted">{row.note}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title={demo ? "Reset the demo?" : "Reset your data?"}
        description={
          demo
            ? "This restores the seeded demo account and permanently removes the changes you've made in this browser."
            : "This clears the records saved to your account. Your email, password and sign-in stay the same."
        }
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setResetOpen(false)}>Cancel</Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                resetDemo();
                setResetOpen(false);
                setName(demo ? "Alex Morgan" : (user?.name ?? state.profile.name));
                setEmail(demo ? "alex@brokenomore.demo" : (user?.email ?? state.profile.email));
                setBudgetValue("20000");
                toast({
                  title: demo ? "Demo reset" : "Data cleared",
                  description: demo
                    ? "Alex's demo account and city have been restored."
                    : "Your account is back to a clean start. Your sign-in is unchanged.",
                  variant: "info",
                });
              }}
              icon={<RotateCcw className="h-3.5 w-3.5" />}
            >
              {demo ? "Reset demo" : "Reset data"}
            </Button>
          </div>
        }
      >
        <p className="text-xs leading-relaxed text-muted">
          {demo
            ? "Seeded expenses, goals, quest claims, coins, buildings and decorations will all be restored to their starting values."
            : "Your expenses, savings goals, quest claims, coins, buildings and decorations will all be cleared. This cannot be undone."}
        </p>
      </Modal>
    </div>
  );
}
