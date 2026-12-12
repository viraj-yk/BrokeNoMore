import { useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  UserRound,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { ApiError } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { Input, Label } from "@/components/ui/Field";

type Mode = "login" | "register" | "recover";

const COPY: Record<Mode, { title: string; subtitle: string }> = {
  login: { title: "Welcome back", subtitle: "Sign in to open your own dashboard, city and coach." },
  register: { title: "Create your account", subtitle: "Your expenses, budgets and goals stay private to you." },
  recover: { title: "Reset your password", subtitle: "Use the recovery code you saved when you signed up." },
};

function AuthShell({ mode, children }: { mode: Mode; children: React.ReactNode }) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-base text-ink">
      <div className="pointer-events-none absolute inset-0 grid-noise opacity-60" />
      <div className="pointer-events-none absolute -left-24 top-0 h-72 w-72 rounded-full bg-primary/10 blur-[120px]" />
      <div className="pointer-events-none absolute -right-16 bottom-0 h-72 w-72 rounded-full bg-gold/[0.08] blur-[120px]" />

      <div className="relative mx-auto grid min-h-screen max-w-6xl items-center gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
        <div className="hidden lg:block">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <img src="/logo-mark.png" alt="" width={256} height={256} className="h-10 w-10 object-contain" />
            <span className="font-display text-xl font-extrabold tracking-tight">BrokeNoMore</span>
          </Link>
          <h2 className="mt-10 max-w-md font-display text-[40px] font-extrabold leading-[1.05] tracking-tight">
            Your money.
            <br />
            <span className="bg-gradient-to-r from-primary via-[#4ade80] to-[#a3e635] bg-clip-text text-transparent">
              Your own world.
            </span>
          </h2>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted">
            A personal account keeps your expenses, budgets, savings goals and city separate from every other user.
          </p>
          <ul className="mt-8 space-y-3 text-[13px] text-muted">
            {[
              "Private dashboard with your own records",
              "Session stays signed in safely in this browser",
              "Optional demo tour for judges, fully separate",
            ].map((line) => (
              <li key={line} className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/12 text-primary">
                  <Check className="h-3 w-3" />
                </span>
                {line}
              </li>
            ))}
          </ul>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="mx-auto w-full max-w-md rounded-2xl border border-line/80 bg-panel/90 p-6 shadow-2xl backdrop-blur-xl sm:p-8"
        >
          <Link to="/" className="mb-6 inline-flex items-center gap-2 lg:hidden">
            <img src="/logo-mark.png" alt="" width={256} height={256} className="h-9 w-9 object-contain" />
            <span className="font-display text-lg font-extrabold">BrokeNoMore</span>
          </Link>
          <div className="mb-6 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
            <ShieldCheck className="h-3.5 w-3.5" />
            Secure account
          </div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight">{COPY[mode].title}</h1>
          <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{COPY[mode].subtitle}</p>
          <div className="mt-6">{children}</div>
        </motion.div>
      </div>
    </div>
  );
}

function ErrorNote({ message }: { message: string }) {
  return (
    <p role="alert" className="rounded-lg border border-coral/30 bg-coral/10 px-3 py-2 text-[12px] font-medium text-coral">
      {message}
    </p>
  );
}

function LoginForm() {
  const auth = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get("next");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setError(null);
    setBusy(true);
    try {
      await auth.login(email, password);
      navigate(next && next.startsWith("/app") ? next : "/app/dashboard", { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not sign in. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <form onSubmit={submit} className="space-y-4">
        <div>
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
        </div>
        <div>
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Your password"
          />
          <div className="mt-1.5 text-right">
            <Link to="/forgot-password" className="text-[11px] font-semibold text-primary hover:underline">
              Forgot password?
            </Link>
          </div>
        </div>
        {error ? <ErrorNote message={error} /> : null}
        <Button type="submit" size="lg" className="w-full" loading={busy} icon={<Lock className="h-4 w-4" />}>
          Sign in
        </Button>
      </form>
      <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-wider text-muted/70">
        <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
      </div>
      <Button
        type="button"
        variant="secondary"
        size="lg"
        className="w-full"
        icon={<Sparkles className="h-4 w-4 text-primary" />}
        onClick={() => {
          auth.startDemo();
          navigate("/app/dashboard");
        }}
      >
        Explore demo (no account)
      </Button>
      <p className="text-center text-[12px] text-muted">
        New here?{" "}
        <Link to="/register" className="font-semibold text-primary hover:underline">
          Create an account
        </Link>
      </p>
    </div>
  );
}

function RegisterForm() {
  const auth = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [recoveryCode, setRecoveryCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setError(null);
    setBusy(true);
    try {
      const code = await auth.register(name, email, password);
      setRecoveryCode(code);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not create the account. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  if (recoveryCode) {
    return (
      <div className="space-y-5">
        <div className="rounded-xl border border-gold/30 bg-gold/[0.08] p-4">
          <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-gold">
            <KeyRound className="h-3.5 w-3.5" /> Save this recovery code
          </p>
          <p className="mt-2 break-all font-mono text-lg font-bold tracking-wide text-ink">{recoveryCode}</p>
          <p className="mt-2 text-[12px] leading-relaxed text-muted">
            This code is shown once. Use it on the reset password screen if you forget your password.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            className="flex-1"
            icon={copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(recoveryCode);
                setCopied(true);
              } catch {
                setCopied(false);
              }
            }}
          >
            {copied ? "Copied" : "Copy code"}
          </Button>
          <Button
            className="flex-1"
            icon={<ArrowRight className="h-4 w-4" />}
            onClick={() => navigate("/app/dashboard", { replace: true })}
          >
            Open dashboard
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <form onSubmit={submit} className="space-y-4">
        <div>
          <Label htmlFor="name">Name</Label>
          <Input id="name" autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" />
        </div>
        <div>
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
        </div>
        <div>
          <Label htmlFor="password" hint="8+ characters, letters and numbers">
            Password
          </Label>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Choose a password"
          />
        </div>
        {error ? <ErrorNote message={error} /> : null}
        <Button type="submit" size="lg" className="w-full" loading={busy} icon={<UserRound className="h-4 w-4" />}>
          Create account
        </Button>
      </form>
      <p className="text-center text-[12px] text-muted">
        Already have an account?{" "}
        <Link to="/login" className="font-semibold text-primary hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}

function RecoverForm() {
  const auth = useAuth();
  const [email, setEmail] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setError(null);
    setBusy(true);
    try {
      await auth.recover(email, recoveryCode, password);
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not reset the password. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className="space-y-5">
        <div className="rounded-xl border border-primary/30 bg-primary/[0.08] p-4 text-[13px] text-ink">
          Your password is updated and every old session was signed out.
        </div>
        <Link to="/login">
          <Button size="lg" className="w-full" icon={<ArrowRight className="h-4 w-4" />}>
            Sign in with the new password
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <form onSubmit={submit} className="space-y-4">
        <div>
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
        </div>
        <div>
          <Label htmlFor="code" hint="Shown when you signed up">
            Recovery code
          </Label>
          <Input
            id="code"
            autoComplete="one-time-code"
            required
            value={recoveryCode}
            onChange={(e) => setRecoveryCode(e.target.value)}
            placeholder="BNM-XXXX-XXXX-XXXX"
            className="font-mono"
          />
        </div>
        <div>
          <Label htmlFor="password" hint="8+ characters, letters and numbers">
            New password
          </Label>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="New password"
          />
        </div>
        {error ? <ErrorNote message={error} /> : null}
        <Button type="submit" size="lg" className="w-full" loading={busy} icon={<KeyRound className="h-4 w-4" />}>
          Reset password
        </Button>
      </form>
      <p className="text-center text-[12px] text-muted">
        <Link to="/login" className="inline-flex items-center gap-1.5 font-semibold text-muted hover:text-ink">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to sign in
        </Link>
      </p>
    </div>
  );
}

export default function AuthPage({ mode }: { mode: Mode }) {
  const auth = useAuth();

  if (auth.status === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-base">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }
  if (auth.status === "account" || auth.status === "demo") {
    return <Navigate to="/app/dashboard" replace />;
  }

  return (
    <AuthShell mode={mode}>
      {mode === "login" ? <LoginForm /> : mode === "register" ? <RegisterForm /> : <RecoverForm />}
    </AuthShell>
  );
}
