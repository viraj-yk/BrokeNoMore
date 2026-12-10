import * as THREE from "three";

/**
 * Procedural surface maps for the city. Everything is drawn once and cached,
 * so re-renders never re-upload images. No external assets, no network.
 */

export type FacadeStyle = "glass" | "office" | "residential" | "retail" | "civic";

type FacadeMaps = { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture };

const facadeCache = new Map<string, FacadeMaps>();

function makeCanvas(size: number) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas unavailable");
  return { canvas, ctx };
}

function seeded(seed: number) {
  let state = Math.max(1, Math.floor(seed)) % 2147483647;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

function shade(hex: string, amount: number) {
  const value = parseInt(hex.replace("#", ""), 16);
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  const r = clamp(((value >> 16) & 255) + amount);
  const g = clamp(((value >> 8) & 255) + amount);
  const b = clamp((value & 255) + amount);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}

function finish(canvas: HTMLCanvasElement, size: number) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  void size;
  return texture;
}

function paintLight(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const gradient = ctx.createLinearGradient(x, y, x, y + h);
  gradient.addColorStop(0, "rgba(255,214,164,0.98)");
  gradient.addColorStop(1, "rgba(255,184,112,0.9)");
  ctx.fillStyle = gradient;
  ctx.fillRect(x, y, w, h);
}

/**
 * One facade texture per style, size and seed. The bottom of the map is the
 * street level, so storefronts read correctly on every face.
 */
export function facadeTexture(
  style: FacadeStyle,
  color: string,
  cols: number,
  rows: number,
  seed: number,
): FacadeMaps {
  const key = `${style}|${color}|${cols}|${rows}|${seed}`;
  const cached = facadeCache.get(key);
  if (cached) return cached;

  const size = 512;
  const { canvas, ctx } = makeCanvas(size);
  const glow = makeCanvas(size);
  const rand = seeded(seed * 131 + cols * 17 + rows * 7);

  ctx.fillStyle = color;
  ctx.fillRect(0, 0, size, size);
  glow.ctx.fillStyle = "#000";
  glow.ctx.fillRect(0, 0, size, size);

  const padX = size * 0.075;
  const padY = size * 0.055;
  const cellW = (size - padX * 2) / cols;
  const cellH = (size - padY * 2) / rows;

  const glass = (x: number, y: number, w: number, h: number, lit: boolean, warm = true) => {
    const gradient = ctx.createLinearGradient(x, y, x, y + h);
    gradient.addColorStop(0, "rgba(196,226,255,0.92)");
    gradient.addColorStop(0.45, "rgba(120,158,196,0.9)");
    gradient.addColorStop(1, "rgba(52,74,101,0.95)");
    ctx.fillStyle = gradient;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = "rgba(15,26,40,0.55)";
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    if (lit) {
      paintLight(warm ? glow.ctx : glow.ctx, x + w * 0.08, y + h * 0.08, w * 0.84, h * 0.84);
    }
  };

  if (style === "glass") {
    for (let r = 0; r < rows; r += 1) {
      const y = padY + r * cellH;
      // spandrel band
      ctx.fillStyle = shade(color, -26);
      ctx.fillRect(0, y, size, cellH * 0.26);
      const lit = rand() > 0.34;
      for (let c = 0; c < cols; c += 1) {
        glass(padX + c * cellW + 2, y + cellH * 0.16, cellW - 4, cellH * 0.78, lit);
      }
      ctx.fillStyle = "rgba(255,255,255,0.16)";
      ctx.fillRect(0, y + cellH * 0.08, size, Math.max(2, cellH * 0.04));
    }
    // corner mullions
    ctx.fillStyle = shade(color, -40);
    ctx.fillRect(0, 0, padX * 0.55, size);
    ctx.fillRect(size - padX * 0.55, 0, padX * 0.55, size);
  } else if (style === "office") {
    for (let r = 0; r < rows; r += 1) {
      const y = padY + r * cellH;
      for (let c = 0; c < cols; c += 1) {
        const x = padX + c * cellW;
        const lit = rand() > 0.45;
        glass(x + cellW * 0.16, y + cellH * 0.2, cellW * 0.68, cellH * 0.62, lit);
        ctx.fillStyle = shade(color, 12);
        ctx.fillRect(x, y + cellH * 0.16, cellW * 0.13, cellH * 0.7);
      }
    }
    ctx.fillStyle = shade(color, 16);
    ctx.fillRect(0, 0, size, padY * 0.8);
  } else if (style === "residential") {
    for (let r = 0; r < rows; r += 1) {
      const y = padY + r * cellH;
      for (let c = 0; c < cols; c += 1) {
        const x = padX + c * cellW + cellW * 0.18;
        const w = cellW * 0.64;
        const h = cellH * 0.56;
        const lit = rand() > 0.5;
        glass(x, y + cellH * 0.16, w, h, lit, true);
        ctx.fillStyle = shade(color, 22);
        ctx.fillRect(x - 3, y + cellH * 0.16 + h, w + 6, 3);
        // balcony rail
        ctx.fillStyle = "rgba(24,34,46,0.5)";
        ctx.fillRect(x - 5, y + cellH * 0.16 + h + 2, w + 10, 2);
      }
      ctx.fillStyle = "rgba(0,0,0,0.05)";
      ctx.fillRect(0, y + cellH * 0.94, size, cellH * 0.06);
    }
  } else if (style === "retail") {
    // storefront strip at street level
    const storeH = cellH * 1.25;
    glass(padX * 0.6, size - storeH - padY * 0.5, size - padX * 1.2, storeH, true, true);
    ctx.fillStyle = shade(color, -18);
    ctx.fillRect(0, size - padY * 0.5 - 4, size, 5);
    for (let r = 0; r < rows - 1; r += 1) {
      const y = padY + r * cellH;
      for (let c = 0; c < cols; c += 1) {
        const x = padX + c * cellW + cellW * 0.2;
        glass(x, y + cellH * 0.24, cellW * 0.6, cellH * 0.44, rand() > 0.4);
      }
    }
    ctx.fillStyle = shade(color, 10);
    ctx.fillRect(0, 0, size, padY * 0.7);
  } else {
    // civic: stone piers with tall narrow glazing
    for (let r = 0; r < rows; r += 1) {
      const y = padY + r * cellH;
      for (let c = 0; c < cols; c += 1) {
        const x = padX + c * cellW;
        glass(x + cellW * 0.28, y + cellH * 0.12, cellW * 0.44, cellH * 0.76, rand() > 0.55, false);
      }
      ctx.fillStyle = "rgba(30,42,58,0.16)";
      ctx.fillRect(0, y + cellH - 2, size, 2);
    }
    ctx.fillStyle = shade(color, 14);
    ctx.fillRect(0, 0, size, padY * 1.1);
    ctx.fillRect(0, size - padY * 1.1, size, padY * 1.1);
  }

  const entry = { map: finish(canvas, size), emissiveMap: finish(glow.canvas, size) };
  facadeCache.set(key, entry);
  return entry;
}

/* ------------------------------------------------------------------ */
/* Ground surfaces                                                     */
/* ------------------------------------------------------------------ */

let grass: THREE.CanvasTexture | null = null;

export function grassTexture() {
  if (grass) return grass;
  const size = 128;
  const { canvas, ctx } = makeCanvas(size);
  ctx.fillStyle = "#1a5238";
  ctx.fillRect(0, 0, size, size);
  const rand = seeded(7);
  for (let i = 0; i < 260; i += 1) {
    const alpha = 0.02 + rand() * 0.04;
    ctx.fillStyle = rand() > 0.5 ? `rgba(134,239,172,${alpha})` : `rgba(4,26,18,${alpha})`;
    const dot = 1 + rand() * 2.5;
    ctx.fillRect(rand() * size, rand() * size, dot, dot);
  }
  grass = new THREE.CanvasTexture(canvas);
  grass.wrapS = THREE.RepeatWrapping;
  grass.wrapT = THREE.RepeatWrapping;
  grass.repeat.set(10, 10);
  grass.colorSpace = THREE.SRGBColorSpace;
  grass.anisotropy = 4;
  return grass;
}

let paving: THREE.CanvasTexture | null = null;

/** Large stone pavers for plazas, sidewalks and building fronts. */
export function pavingTexture() {
  if (paving) return paving;
  const size = 256;
  const { canvas, ctx } = makeCanvas(size);
      ctx.fillStyle = "#8C8F94";
  ctx.fillRect(0, 0, size, size);
  const rand = seeded(23);
  const tile = size / 4;
  for (let y = 0; y < 4; y += 1) {
    for (let x = 0; x < 4; x += 1) {
      const tone = 138 + Math.round(rand() * 22);
      ctx.fillStyle = `rgb(${tone + 4},${tone + 2},${tone - 4})`;
      ctx.fillRect(x * tile + 2, y * tile + 2, tile - 4, tile - 4);
      ctx.fillStyle = "rgba(255,255,255,0.05)";
      ctx.fillRect(x * tile + 2, y * tile + 2, tile - 4, 2);
    }
  }
  paving = new THREE.CanvasTexture(canvas);
  paving.wrapS = THREE.RepeatWrapping;
  paving.wrapT = THREE.RepeatWrapping;
  paving.repeat.set(8, 8);
  paving.colorSpace = THREE.SRGBColorSpace;
  paving.anisotropy = 4;
  return paving;
}

let asphalt: THREE.CanvasTexture | null = null;

export function asphaltTexture() {
  if (asphalt) return asphalt;
  const size = 128;
  const { canvas, ctx } = makeCanvas(size);
  ctx.fillStyle = "#343c47";
  ctx.fillRect(0, 0, size, size);
  const rand = seeded(19);
  for (let i = 0; i < 900; i += 1) {
    const tone = rand();
    ctx.fillStyle = tone > 0.55 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.22)";
    ctx.fillRect(rand() * size, rand() * size, 1.4, 1.4);
  }
  asphalt = new THREE.CanvasTexture(canvas);
  asphalt.wrapS = THREE.RepeatWrapping;
  asphalt.wrapT = THREE.RepeatWrapping;
  asphalt.repeat.set(5, 5);
  asphalt.colorSpace = THREE.SRGBColorSpace;
  asphalt.anisotropy = 4;
  return asphalt;
}

let radial: THREE.CanvasTexture | null = null;

export function radialTexture() {
  if (radial) return radial;
  const size = 128;
  const { canvas, ctx } = makeCanvas(size);
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.45, "rgba(255,255,255,0.34)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  radial = new THREE.CanvasTexture(canvas);
  radial.colorSpace = THREE.SRGBColorSpace;
  return radial;
}
