/**
 * The Midnight film's clock: when each thing happens, in seconds. The renderer and
 * the score both read it, so the picture and the music can't drift apart. Nothing
 * here touches a canvas, so the tests can check the choreography directly.
 */
import { mulberry32 } from "../greeting/random.ts";

/** The same length as the other films, so the greeting page's timings hold for all of them. */
export const DURATION = 14;
/** The stroke of midnight: the hour bead reaches twelve and 2026 becomes 2027. */
export const MIDNIGHT = 5.6;
/** Where the maker page's live preview has finished drawing itself and begins to idle. */
export const STAGE_SETTLE = 3.3;
/** A still frame with the whole greeting composed, for reduced motion. */
export const STILL_FRAME = 10.9;

type Span = readonly [number, number];

/** The film. */
export const T = {
  title: [0.7, 1.4] as Span, // the opening title gives way as the dial begins
  sky: [0, 1.8] as Span,
  camera: [0, MIDNIGHT] as Span, // a slow settle onto the dial
  dial: [0.45, 2.3] as Span,
  ticks: [0.7, 2.6] as Span,
  rosette: [1.1, 3.5] as Span,
  inner: [1.8, 2.9] as Span,
  orbit: [2.2, 3.4] as Span,
  year: [2.4, 3.3] as Span,
  count: [3.6, MIDNIGHT] as Span, // the hour bead runs once round the dial
  roll: [5.3, 5.72] as Span, // the 6 rolls over to a 7
  chime: [MIDNIGHT, 7.1] as Span, // a ring of light breaks outward
  name: [8.0, 9.2] as Span,
  shimmer: [8.45, 9.75] as Span,
  wish: [9.1, 10.2] as Span,
  sender: [10.1, 10.8] as Span,
  closing: [11.7, 12.8] as Span,
};

/** The live preview on the maker page: the same drawing, quicker, already in 2027. */
export const STAGE_T = {
  sky: [0, 1.2] as Span,
  dial: [0.15, 1.5] as Span,
  ticks: [0.3, 1.7] as Span,
  rosette: [0.45, 2.55] as Span,
  inner: [0.9, 1.8] as Span,
  orbit: [1.3, 2.3] as Span,
  year: [1.4, 2.2] as Span,
  jewels: [1.8, 3.0] as Span,
};

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const seg = (t: number, [a, b]: Span) => clamp01((t - a) / (b - a));

/**
 * How far round the dial the hour bead has run (0 to 1), quickening towards
 * midnight like a held breath.
 */
export function beadTurn(t: number): number {
  return Math.pow(seg(t, T.count), 1.35);
}

/** When the bead reaches each hour, one o'clock first; twelve is midnight itself. */
export function hourTimes(): number[] {
  const [a, b] = T.count;
  return Array.from({ length: 12 }, (_, i) => a + Math.pow((i + 1) / 12, 1 / 1.35) * (b - a));
}

// ——— Fireworks ———

export type Rgb = readonly [number, number, number];
export const CHAMPAGNE: Rgb = [255, 216, 107];
export const AMBER: Rgb = [255, 159, 90];
export const WHITE_GOLD: Rgb = [255, 244, 214];
export const SILVER: Rgb = [214, 226, 255];
export const ROSE_GOLD: Rgb = [255, 190, 158];

export type BurstKind = "peony" | "ring" | "willow" | "crackle";

export interface Burst {
  /** When it bursts. */
  at: number;
  /** Where, in frame units (1080×1920). */
  x: number;
  y: number;
  radius: number;
  kind: BurstKind;
  /** Outer shell, inner shell. */
  colors: readonly [Rgb, Rgb];
  count: number;
  /** Rises from below on a rocket first; the first burst answers the chime directly. */
  rocket: boolean;
  /** How strongly it shows: the maker page's idle bursts are quieter. */
  strength: number;
}

interface Physics {
  drag: number;
  gravity: number;
  life: number;
  trail: number;
}

export const PHYSICS: Record<BurstKind, Physics> = {
  peony: { drag: 2.6, gravity: 220, life: 1.9, trail: 0.2 },
  ring: { drag: 3.0, gravity: 160, life: 1.5, trail: 0.15 },
  willow: { drag: 1.6, gravity: 300, life: 3.0, trail: 0.6 },
  crackle: { drag: 2.8, gravity: 200, life: 1.3, trail: 0.12 },
};

/** How long a rocket climbs before it bursts. */
export const ROCKET_RISE = 0.65;
/** Rockets come up from behind the words, faded in from here. */
export const ROCKET_FROM = 1180;

/**
 * Midnight's answer, one burst after another, then three more over the closing so the
 * sky is still celebrating while the words settle. Every burst is out by the film's
 * end, so the held last frame never freezes sparks in mid-air. Each greeting's seed
 * nudges where they land.
 */
const CHOREOGRAPHY: ReadonlyArray<Omit<Burst, "strength">> = [
  { at: 5.85, x: 540, y: 300, radius: 400, kind: "peony", colors: [CHAMPAGNE, WHITE_GOLD], count: 140, rocket: false },
  { at: 6.4, x: 250, y: 500, radius: 260, kind: "ring", colors: [WHITE_GOLD, CHAMPAGNE], count: 56, rocket: true },
  { at: 6.8, x: 850, y: 395, radius: 275, kind: "willow", colors: [AMBER, CHAMPAGNE], count: 96, rocket: true },
  { at: 7.35, x: 400, y: 190, radius: 240, kind: "crackle", colors: [SILVER, WHITE_GOLD], count: 80, rocket: true },
  { at: 7.85, x: 720, y: 240, radius: 320, kind: "peony", colors: [ROSE_GOLD, CHAMPAGNE], count: 120, rocket: true },
  { at: 8.7, x: 175, y: 800, radius: 205, kind: "ring", colors: [CHAMPAGNE, AMBER], count: 50, rocket: true },
  { at: 9.3, x: 905, y: 740, radius: 215, kind: "crackle", colors: [CHAMPAGNE, WHITE_GOLD], count: 76, rocket: true },
  { at: 10.05, x: 540, y: 205, radius: 380, kind: "willow", colors: [CHAMPAGNE, WHITE_GOLD], count: 120, rocket: true },
  { at: 11.2, x: 205, y: 235, radius: 220, kind: "peony", colors: [ROSE_GOLD, WHITE_GOLD], count: 96, rocket: true },
  { at: 12.0, x: 875, y: 250, radius: 230, kind: "crackle", colors: [CHAMPAGNE, WHITE_GOLD], count: 80, rocket: true },
  { at: 12.45, x: 540, y: 165, radius: 240, kind: "ring", colors: [CHAMPAGNE, AMBER], count: 56, rocket: true },
];

/** The film's bursts for a greeting: the same choreography, placed a little differently per seed. */
export function filmBursts(seed: number): Burst[] {
  const rand = mulberry32(seed ^ 0x2027);
  return CHOREOGRAPHY.map((b, i) => {
    const jx = i === 0 ? 0 : (rand() - 0.5) * 60;
    const jy = i === 0 ? 0 : (rand() - 0.5) * 50;
    return { ...b, x: b.x + jx, y: b.y + jy, strength: 1 };
  });
}

/** The maker page's idle: a small, quiet burst every few seconds, beside the dial, never over the form. */
export const IDLE_EVERY = 3.2;
export function idleBurst(k: number): Burst {
  const left = k % 2 === 0;
  const rand = mulberry32(k * 7919 + 11);
  return {
    at: STAGE_SETTLE + 0.4 + k * IDLE_EVERY,
    // just outside the jewel ring, so a phone's screen edge never cuts them off
    x: left ? 150 + rand() * 30 : 900 + rand() * 30,
    y: 430 + rand() * 190,
    radius: 85 + rand() * 20,
    kind: k % 3 === 2 ? "crackle" : "peony",
    colors: [k % 3 === 1 ? WHITE_GOLD : CHAMPAGNE, AMBER],
    count: 34,
    rocket: false,
    strength: 0.55,
  };
}

export interface SparkState {
  x: number;
  y: number;
  /** Where it was a trail's length ago. */
  tx: number;
  ty: number;
  /** 0 at the burst, 1 when it is gone. */
  k: number;
  inner: boolean;
}

/**
 * Where spark `j` of burst `b` is, `age` seconds after the burst, in frame units.
 * Drag slows it exponentially and gravity pulls it down, in closed form, so any
 * frame can be drawn without simulating the ones before it.
 */
export function sparkAt(b: Burst, j: number, age: number, seed: number): SparkState | null {
  const p = PHYSICS[b.kind];
  if (age < 0 || age > p.life) return null;
  const rand = mulberry32((seed ^ Math.round(b.at * 1000)) * 31 + j * 7349);
  const inner = (b.kind === "peony" || b.kind === "willow") && j % 5 < 2;
  const turn = (Math.PI * 2 * j) / b.count + (rand() - 0.5) * (b.kind === "ring" ? 0.12 : 0.22);
  const reach = b.radius * (inner ? 0.55 : 1) * (b.kind === "ring" ? 0.92 + rand() * 0.08 : 0.8 + rand() * 0.2);
  const v = reach * p.drag;
  const pos = (tau: number): [number, number] => {
    const t = Math.max(0, tau);
    const e = 1 - Math.exp(-p.drag * t);
    const d = (v / p.drag) * e;
    const sag = (p.gravity / p.drag) * (t - e / p.drag);
    let dx = Math.cos(turn) * d;
    let dy = Math.sin(turn) * d;
    if (b.kind === "ring") {
      // a ring seen a little from below: flattened and tilted
      const tilt = 0.35;
      const fx = dx;
      const fy = dy * 0.75;
      dx = fx * Math.cos(tilt) - fy * Math.sin(tilt);
      dy = fx * Math.sin(tilt) + fy * Math.cos(tilt);
    }
    return [b.x + dx, b.y + dy + sag];
  };
  const [x, y] = pos(age);
  const [tx, ty] = pos(age - p.trail);
  return { x, y, tx, ty, k: age / p.life, inner };
}

/** The lowest any spark of a burst ever reaches, in frame units (for keeping the words clear). */
export function lowestSpark(b: Burst, seed: number): number {
  const p = PHYSICS[b.kind];
  let low = -Infinity;
  for (let j = 0; j < b.count; j++) {
    for (let step = 0; step <= 30; step++) {
      const s = sparkAt(b, j, (p.life * step) / 30, seed);
      if (s) low = Math.max(low, s.y);
    }
  }
  return low;
}
