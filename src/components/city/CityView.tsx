import { Component, Suspense, lazy, useEffect, useMemo, useState } from "react";
import type { ErrorInfo, ReactNode } from "react";
import { Boxes, MousePointerClick } from "lucide-react";
import { BUILDINGS } from "@/lib/config";
import { Skeleton } from "@/components/ui/Extras";
import { IsometricCity } from "./IsometricCity";
import { CityClock, useLocalMinutes } from "./CityClock";
import { CitySky } from "./CitySky";

const CityScene = lazy(() => import("./CityScene"));

function supportsWebGL() {
  if (typeof window === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext("webgl2") || canvas.getContext("webgl")),
    );
  } catch {
    return false;
  }
}

class SceneErrorBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.warn("Spendly city scene fell back to isometric view", error.message, info.componentStack);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function CityView({
  levels,
  decorations,
  selectedId,
  onSelect,
  floating = false,
  autoRotate = false,
  className = "h-[340px] sm:h-[420px]",
}: {
  levels: Record<string, number>;
  decorations: string[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  floating?: boolean;
  autoRotate?: boolean;
  className?: string;
}) {
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const minutes = useLocalMinutes();

  useEffect(() => {
    setWebgl(supportsWebGL());
  }, []);

  const buildings = useMemo(
    () => BUILDINGS.map((def) => ({ def, level: levels[def.id] ?? 0 })),
    [levels],
  );

  const fallback = (
    <div className={`relative w-full overflow-hidden rounded-xl bg-base-deep ${className}`}>
      <IsometricCity
        levels={levels}
        decorations={decorations}
        selectedId={selectedId}
        onSelect={onSelect}
        className="h-full w-full"
      />
      <span className="absolute bottom-2 left-3 rounded-full border border-line bg-base/80 px-2 py-0.5 text-[10px] font-medium text-muted">
        Isometric view · WebGL off
      </span>
      <CityClock minutes={minutes} className="absolute right-3 top-3 bg-base/80" />
    </div>
  );

  if (webgl === false) return fallback;

  if (webgl === null) {
    return (
      <div className={`relative w-full overflow-hidden rounded-xl border border-line/60 bg-base-deep ${className}`}>
        <div className="dot-grid absolute inset-0 opacity-40" />
        <div className="absolute inset-x-6 bottom-8 flex items-end justify-center gap-2">
          <Skeleton className="h-16 w-10" />
          <Skeleton className="h-24 w-12" />
          <Skeleton className="h-12 w-9" />
          <Skeleton className="h-32 w-14" />
          <Skeleton className="h-20 w-11" />
        </div>
        <div className="absolute left-3 top-3 flex items-center gap-1.5 text-[11px] text-muted">
          <Boxes className="h-3.5 w-3.5" /> Building your city…
        </div>
      </div>
    );
  }

  return (
    <SceneErrorBoundary fallback={fallback}>
      <div className={`relative w-full overflow-hidden rounded-xl bg-base-deep ${className}`}>
        <CitySky minutes={minutes} className="absolute inset-0" />
        <Suspense
          fallback={
            <div className="absolute inset-0 dot-grid flex items-center justify-center gap-2 text-xs text-muted">
              <img src="/logo.webp" alt="" width={318} height={328} className="h-6 w-6 object-contain" />
              Loading 3D city…
            </div>
          }
        >
          <CityScene
            buildings={buildings}
            decorations={decorations}
            selectedId={selectedId}
            onSelect={onSelect}
            floating={floating}
            autoRotate={autoRotate}
          />
        </Suspense>
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(130%_110%_at_50%_6%,transparent_46%,rgba(4,10,18,0.5)_100%)]" />
        <div className="pointer-events-none absolute bottom-2 left-3 hidden items-center gap-1.5 rounded-full border border-line/60 bg-base/70 px-2 py-1 text-[10px] font-medium text-muted backdrop-blur sm:flex">
          <MousePointerClick className="h-3 w-3" /> Drag to orbit · scroll to zoom · click a building
        </div>
        <CityClock minutes={minutes} className="absolute bottom-2 right-3 bg-base/70" />
      </div>
    </SceneErrorBoundary>
  );
}
