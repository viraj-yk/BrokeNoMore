import { Link } from "react-router-dom";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-base px-6 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-line bg-panel text-primary">
        <Compass className="h-6 w-6" />
      </span>
      <p className="mt-4 text-[11px] font-bold uppercase tracking-[0.2em] text-muted">404</p>
      <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-ink">This street doesn't exist yet</h1>
      <p className="mt-2 max-w-sm text-sm text-muted">The page you're looking for isn't part of your city. Head back to the dashboard.</p>
      <Link to="/app/dashboard" className="mt-5">
        <Button>Back to dashboard</Button>
      </Link>
    </div>
  );
}
