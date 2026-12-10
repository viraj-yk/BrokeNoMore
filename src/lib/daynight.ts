/**
 * Real-time day/night environment for the city.
 *
 * Values are plain numbers (0xRRGGBB colours) so this file stays free of
 * Three.js and can be unit-checked in isolation. The scene converts them.
 *
 * The palette is a set of keyframes across the local day. Every value is
 * interpolated, so lighting, sky and lights change gradually and never snap
 * when the clock crosses an hour.
 */

export type DayPhase = "morning" | "day" | "sunset" | "night";

export interface CityEnvironment {
  /** Zenith colour of the sky dome. */
  skyTop: number;
  /** Horizon colour of the sky dome. */
  skyBottom: number;
  /** Distance fog / scene background colour. */
  fog: number;
  sunColor: number;
  sunIntensity: number;
  /** Cool fill light used at night. */
  moonlight: number;
  ambientColor: number;
  ambientIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  /** 0 = full day, 1 = full night. Drives windows, lamps and stars. */
  night: number;
  stars: number;
  moon: number;
}

interface Keyframe {
  /** Minutes from local midnight. */
  at: number;
  env: CityEnvironment;
}

const NIGHT: CityEnvironment = {
  skyTop: 0x060d1c,
  skyBottom: 0x0e2036,
  fog: 0x0a1526,
  sunColor: 0x9fb4e8,
  sunIntensity: 0.12,
  moonlight: 0.78,
  ambientColor: 0x6f8cc6,
  ambientIntensity: 0.46,
  hemiSky: 0x4a6ba6,
  hemiGround: 0x0e241b,
  hemiIntensity: 0.5,
  night: 1,
  stars: 1,
  moon: 1,
};

const KEYFRAMES: Keyframe[] = [
  { at: 0, env: NIGHT },
  {
    at: 300, // 05:00 — first light
    env: {
      skyTop: 0x0d1a2f,
      skyBottom: 0x24354d,
      fog: 0x172336,
      sunColor: 0xffb27a,
      sunIntensity: 0.25,
      moonlight: 0.35,
      ambientColor: 0x7d90b8,
      ambientIntensity: 0.32,
      hemiSky: 0x4d6d9e,
      hemiGround: 0x0d261c,
      hemiIntensity: 0.4,
      night: 0.9,
      stars: 0.5,
      moon: 0.8,
    },
  },
  {
    at: 390, // 06:30 — morning
    env: {
      skyTop: 0x2c4c6e,
      skyBottom: 0xf4bd8d,
      fog: 0x7b7f8c,
      sunColor: 0xffc48c,
      sunIntensity: 0.9,
      moonlight: 0.08,
      ambientColor: 0x9db4d0,
      ambientIntensity: 0.52,
      hemiSky: 0xbcd4f0,
      hemiGround: 0x163a2a,
      hemiIntensity: 0.55,
      night: 0.4,
      stars: 0.05,
      moon: 0.15,
    },
  },
  {
    at: 540, // 09:00
    env: {
      skyTop: 0x1f5fa6,
      skyBottom: 0xa7d1ef,
      fog: 0x9dc0da,
      sunColor: 0xfff6e2,
      sunIntensity: 1.55,
      moonlight: 0,
      ambientColor: 0xa9c1d9,
      ambientIntensity: 0.62,
      hemiSky: 0xcfe6ff,
      hemiGround: 0x1a4331,
      hemiIntensity: 0.6,
      night: 0.06,
      stars: 0,
      moon: 0,
    },
  },
  {
    at: 720, // 12:00 — day
    env: {
      skyTop: 0x1462b3,
      skyBottom: 0xc2ddf4,
      fog: 0xb4d0e5,
      sunColor: 0xffffff,
      sunIntensity: 1.7,
      moonlight: 0,
      ambientColor: 0xb6cde2,
      ambientIntensity: 0.68,
      hemiSky: 0xd6ecff,
      hemiGround: 0x1c4a35,
      hemiIntensity: 0.62,
      night: 0,
      stars: 0,
      moon: 0,
    },
  },
  {
    at: 960, // 16:00
    env: {
      skyTop: 0x2a6ba8,
      skyBottom: 0xe9d6b8,
      fog: 0xc6bba9,
      sunColor: 0xffe3b4,
      sunIntensity: 1.45,
      moonlight: 0,
      ambientColor: 0xa9b8c8,
      ambientIntensity: 0.6,
      hemiSky: 0xf3e2c6,
      hemiGround: 0x23422f,
      hemiIntensity: 0.58,
      night: 0.08,
      stars: 0,
      moon: 0,
    },
  },
  {
    at: 1050, // 17:30 — sunset
    env: {
      skyTop: 0x3a5384,
      skyBottom: 0xf39b5c,
      fog: 0xa88065,
      sunColor: 0xff9a4a,
      sunIntensity: 1.1,
      moonlight: 0.05,
      ambientColor: 0x9b8aa0,
      ambientIntensity: 0.5,
      hemiSky: 0xffb27a,
      hemiGround: 0x2a2018,
      hemiIntensity: 0.48,
      night: 0.35,
      stars: 0.04,
      moon: 0.12,
    },
  },
  {
    at: 1140, // 19:00 — dusk
    env: {
      skyTop: 0x17294a,
      skyBottom: 0x6d4567,
      fog: 0x3b3a52,
      sunColor: 0xc46e9d,
      sunIntensity: 0.35,
      moonlight: 0.28,
      ambientColor: 0x6f7fa5,
      ambientIntensity: 0.38,
      hemiSky: 0x8a6f9e,
      hemiGround: 0x14231c,
      hemiIntensity: 0.42,
      night: 0.78,
      stars: 0.45,
      moon: 0.55,
    },
  },
  {
    at: 1230, // 20:30 — night
    env: {
      ...NIGHT,
      stars: 0.9,
      moon: 0.95,
      sunIntensity: 0.1,
      moonlight: 0.7,
      ambientIntensity: 0.42,
    },
  },
  { at: 1440, env: NIGHT },
];

export function clampMinutes(minutes: number) {
  if (!Number.isFinite(minutes)) return 0;
  return ((minutes % 1440) + 1440) % 1440;
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

/** Blend two packed RGB colours channel by channel (no gamma correction). */
export function lerpColor(a: number, b: number, t: number) {
  const ar = (a >> 16) & 255;
  const ag = (a >> 8) & 255;
  const ab = a & 255;
  const br = (b >> 16) & 255;
  const bg = (b >> 8) & 255;
  const bb = b & 255;
  const r = Math.round(lerp(ar, br, t));
  const g = Math.round(lerp(ag, bg, t));
  const bl = Math.round(lerp(ab, bb, t));
  return (r << 16) | (g << 8) | bl;
}

function smoothstep(t: number) {
  return t * t * (3 - 2 * t);
}

/** Environment for a local time given in minutes from midnight. */
export function environmentAt(minutesOfDay: number): CityEnvironment {
  const m = clampMinutes(minutesOfDay);
  let i = 0;
  while (i < KEYFRAMES.length - 2 && m >= KEYFRAMES[i + 1].at) i += 1;
  const from = KEYFRAMES[i];
  const to = KEYFRAMES[i + 1];
  const span = Math.max(1, to.at - from.at);
  const t = smoothstep(Math.min(1, Math.max(0, (m - from.at) / span)));

  const a = from.env;
  const b = to.env;
  return {
    skyTop: lerpColor(a.skyTop, b.skyTop, t),
    skyBottom: lerpColor(a.skyBottom, b.skyBottom, t),
    fog: lerpColor(a.fog, b.fog, t),
    sunColor: lerpColor(a.sunColor, b.sunColor, t),
    sunIntensity: lerp(a.sunIntensity, b.sunIntensity, t),
    moonlight: lerp(a.moonlight, b.moonlight, t),
    ambientColor: lerpColor(a.ambientColor, b.ambientColor, t),
    ambientIntensity: lerp(a.ambientIntensity, b.ambientIntensity, t),
    hemiSky: lerpColor(a.hemiSky, b.hemiSky, t),
    hemiGround: lerpColor(a.hemiGround, b.hemiGround, t),
    hemiIntensity: lerp(a.hemiIntensity, b.hemiIntensity, t),
    night: lerp(a.night, b.night, t),
    stars: lerp(a.stars, b.stars, t),
    moon: lerp(a.moon, b.moon, t),
  };
}

/** Human phase for the clock badge. Thresholds are intentionally coarse. */
export function phaseAt(minutesOfDay: number): DayPhase {
  const m = clampMinutes(minutesOfDay);
  if (m >= 300 && m < 450) return "morning"; // 05:00–07:30
  if (m >= 450 && m < 1020) return "day"; // 07:30–17:00
  if (m >= 1020 && m < 1170) return "sunset"; // 17:00–19:30
  return "night";
}

export function phaseLabel(phase: DayPhase) {
  return phase.charAt(0).toUpperCase() + phase.slice(1);
}

/** Local 24-hour clock string, e.g. "18:42". */
export function clockLabel(minutesOfDay: number) {
  const m = Math.floor(clampMinutes(minutesOfDay));
  const hh = String(Math.floor(m / 60)).padStart(2, "0");
  const mm = String(m % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

/**
 * Sun position on a simple arc (sunrise 06:00, sunset 19:00). The moon sits
 * opposite. Values are in scene units so the scene can place both bodies.
 */
export function celestialPositions(minutesOfDay: number) {
  const m = clampMinutes(minutesOfDay);
  const t = (m - 360) / 780; // 0 at sunrise, 1 at sunset
  const angle = Math.PI * Math.min(1, Math.max(-0.25, t));
  // Both bodies sit behind the city from the default camera, so they are in
  // frame instead of behind the viewer.
  const sun: [number, number, number] = [
    Math.cos(angle) * 30,
    Math.max(-6, Math.sin(angle) * 34),
    -30,
  ];
  const moon: [number, number, number] = [
    10 + Math.cos(angle) * 12,
    24 + Math.sin(angle) * 4,
    -32,
  ];
  return { sun, moon };
}

/** Parse a "HH:MM" override; returns null when the text is not valid. */
export function parseClockOverride(value: string | null | undefined) {
  if (!value) return null;
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}
