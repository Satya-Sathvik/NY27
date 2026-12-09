/**
 * The studio's backdrop (the user's request, 9 Dec 2026): behind /business the page's
 * night takes on the world of the film style being shown, so stepping through the
 * styles changes the whole page, not only the preview. A clockwork ring for the
 * Midnight Mandala, rising bubbles for Champagne Toast, light through the doorway for
 * Golden Doors, a lit skyline for City Windows, lanterns for Sky Lanterns, star
 * figures for Constellation, fireworks for Firework Crown, falling pages for Calendar
 * Flip, ribbon confetti for Gift Unwrap and a moon for Moon Arch.
 *
 * Drawn in canvas pixels around the style picker (`region`, the row with the preview):
 * strongest beside it and fainter behind the form further down, so the fields stay
 * easy to read. Page-only, never part of a film or an export. Seeded, never
 * Math.random, so a frozen `?t=` capture is repeatable. Gold only on lit things.
 */
import { mulberry32 } from "../greeting/random.ts";
import type { Rect } from "../greeting/frame.ts";
import { isFilmStyleId, type FilmStyleId } from "../../shared/filmStyles.ts";
import { AMBER, ROSE_GOLD, SILVER, WHITE_GOLD, clamp01, type Rgb } from "./timeline.ts";

export interface AmbienceEnv {
  W: number;
  H: number;
  t: number;
  /** The picker's row (arrows and preview), in canvas pixels. */
  region: Rect;
}

const TAU = Math.PI * 2;
const GOLD: Rgb = [255, 216, 107];
const CHAMP: Rgb = [236, 217, 164];
const CREAM: Rgb = [251, 248, 241];
const PALE: Rgb = [255, 244, 204];
const DIM: Rgb = [207, 200, 218];
const LANTERN: Rgb = [255, 180, 80];
const MOONLIGHT: Rgb = [150, 175, 235];

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const rgba = ([r, g, b]: Rgb, a: number) => `rgba(${r},${g},${b},${clamp01(a)})`;
const hash = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

/** Where the backdrop is drawn: the picker's box, and a unit of about one CSS pixel. */
interface Box {
  c: CanvasRenderingContext2D;
  u: number;
  cx: number;
  cy: number;
  /** The preview's height: the scale every scene is laid out in. */
  ph: number;
  top: number;
  bottom: number;
  right: number;
  W: number;
  H: number;
  t: number;
}

/** 1 beside the picker, easing to 0.4 behind the form further down. */
const near = (b: Box, y: number) => 1 - 0.6 * clamp01((y - (b.bottom + 0.4 * b.ph)) / (1.8 * b.ph));

function glow(c: CanvasRenderingContext2D, x: number, y: number, r: number, rgb: Rgb, a: number) {
  if (a <= 0.002 || r <= 1) return;
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(rgb, a));
  g.addColorStop(0.45, rgba(rgb, a * 0.45));
  g.addColorStop(1, rgba(rgb, 0));
  c.fillStyle = g;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

// ——— The ten backdrops ———

/** A great clockwork ring round the preview; a jewel runs the hours. */
function mandala(b: Box, k: number) {
  const { c, u, cx, cy, ph, t } = b;
  c.globalCompositeOperation = "lighter";
  glow(c, cx, cy, ph * 0.95, CHAMP, 0.09 * k);
  const rho = ph * 0.6;
  const rot = t * 0.02 + Math.PI / 12;
  c.lineWidth = Math.max(1, u);
  c.strokeStyle = rgba(CHAMP, 0.15 * k);
  c.beginPath();
  c.arc(cx, cy, rho, 0, TAU);
  c.stroke();
  c.strokeStyle = rgba(CHAMP, 0.09 * k);
  c.beginPath();
  c.arc(cx, cy, rho * 1.09, 0, TAU);
  c.stroke();
  c.strokeStyle = rgba(CHAMP, 0.13 * k);
  c.beginPath();
  for (let i = 0; i < 60; i++) {
    const a = rot + (i / 60) * TAU;
    const r0 = rho * (i % 5 === 0 ? 1.012 : 1.03);
    const r1 = rho * 1.06;
    c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    c.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
  }
  c.stroke();
  const lead = (t / 0.9) % 12;
  for (let i = 0; i < 12; i++) {
    const a = rot + (i / 12) * TAU - Math.PI / 2;
    const x = cx + Math.cos(a) * rho * 1.045;
    const y = cy + Math.sin(a) * rho * 1.045;
    const lit = Math.max(0, 1 - ((((lead - i) % 12) + 12) % 12) / 3);
    glow(c, x, y, 14 * u * (1 + lit), GOLD, (0.08 + 0.3 * lit) * k);
    c.fillStyle = rgba(lit > 0.05 ? GOLD : CHAMP, (0.32 + 0.55 * lit) * k);
    c.beginPath();
    c.arc(x, y, (1.8 + 1.4 * lit) * u, 0, TAU);
    c.fill();
  }
}

/** Champagne bubbles rising through the whole page, over a warm glow. */
function toast(b: Box, k: number) {
  const { c, u, cx, cy, ph, W, H, t } = b;
  c.globalCompositeOperation = "lighter";
  glow(c, cx, cy, ph * 0.85, CHAMP, 0.08 * k);
  glow(c, cx, b.bottom, ph * 1.0, AMBER, 0.14 * k);
  const rand = mulberry32(707);
  const n = Math.round(clamp((W * H) / (u * u * 3800), 40, 170));
  const span = H + 40 * u;
  c.lineWidth = Math.max(1, 0.9 * u);
  for (let i = 0; i < n; i++) {
    const x0 = rand() * W;
    const off = rand();
    const r = (1.6 + rand() * 3.4) * u;
    const v = (16 + rand() * 30) * u;
    const w = 0.6 + rand() * 1.2;
    const ph0 = rand() * TAU;
    const y = H + 20 * u - ((off * span + t * v) % span);
    const x = x0 + Math.sin(t * w + ph0) * 7 * u;
    const a = (0.3 + 0.45 * (r / (5 * u))) * near(b, y) * k;
    c.strokeStyle = rgba(PALE, a);
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.stroke();
    c.fillStyle = rgba(CREAM, a * 0.9);
    c.fillRect(x - r * 0.45, y - r * 0.5, Math.max(1, r * 0.35), Math.max(1, r * 0.35));
  }
}

/** Golden light pouring out of the doorway: rays, a pool on the floor, dust in the beam. */
function doors(b: Box, k: number) {
  const { c, u, cx, cy, ph, t } = b;
  c.globalCompositeOperation = "lighter";
  const breathe = 0.85 + 0.15 * Math.sin(t * 0.8);
  const ox = cx;
  const oy = cy - ph * 0.08;
  const L = ph * 1.9;
  const rot = t * 0.012;
  for (const [spread, a0] of [[1, 0.1], [0.45, 0.16]] as const) {
    const g = c.createRadialGradient(ox, oy, ph * 0.12, ox, oy, L);
    g.addColorStop(0, rgba(GOLD, a0 * k * breathe));
    g.addColorStop(0.22, rgba(GOLD, a0 * 0.75 * k * breathe));
    g.addColorStop(0.5, rgba(AMBER, a0 * 0.25 * k * breathe));
    g.addColorStop(1, rgba(AMBER, 0));
    c.fillStyle = g;
    c.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = rot + (i / 16) * TAU + 0.15 * Math.sin(i * 2.3);
      const w = (0.035 + 0.03 * (((i * 37) % 5) / 5)) * spread;
      c.moveTo(ox, oy);
      c.arc(ox, oy, L, a - w, a + w);
      c.closePath();
    }
    c.fill();
  }
  glow(c, cx, cy, ph * 0.85, GOLD, 0.16 * k);
  glow(c, cx, cy, ph * 1.5, AMBER, 0.07 * k);
  c.save();
  c.translate(cx, b.bottom + 6 * u);
  c.scale(1, 0.12);
  glow(c, 0, 0, ph * 1.1, GOLD, 0.18 * k);
  c.restore();
  const rand = mulberry32(326);
  const reach = ph * 0.95;
  for (let i = 0; i < 40; i++) {
    const ang = rand() * TAU;
    const dist = (0.15 + rand() * 0.85) * reach;
    const sp = 0.15 + rand() * 0.3;
    const ph0 = rand() * TAU;
    const size = (0.8 + rand() * 1.4) * u;
    const x = cx + Math.cos(ang + t * 0.02) * dist + Math.sin(t * sp + ph0) * 10 * u;
    const y = cy + Math.sin(ang + t * 0.02) * dist * 0.9 + Math.sin(t * sp * 1.3 + ph0) * 8 * u;
    const a = (0.25 + 0.45 * Math.sin(t * (0.7 + sp) + ph0) ** 2) * (1 - dist / reach) * k;
    c.fillStyle = rgba(PALE, a);
    c.fillRect(x - size / 2, y - size / 2, size, size);
  }
}

/** A skyline along the foot of the preview, its windows lighting and going dark. */
function windows(b: Box, k: number) {
  const { c, u, cx, ph, W, t } = b;
  const ground = b.bottom - 2 * u;
  c.globalCompositeOperation = "lighter";
  const haze = c.createLinearGradient(0, ground - ph * 0.9, 0, ground);
  haze.addColorStop(0, rgba(AMBER, 0));
  haze.addColorStop(1, rgba(AMBER, 0.1 * k));
  c.fillStyle = haze;
  c.fillRect(0, ground - ph * 0.9, W, ph * 0.9);
  c.globalCompositeOperation = "source-over";
  c.globalAlpha = k;
  const rand = mulberry32(485);
  const ww = 5 * u;
  const wh = 7 * u;
  let x = -rand() * 30 * u;
  while (x < W) {
    const w = (30 + rand() * 46) * u;
    const tall = rand();
    const seed = rand() * 1000;
    const central = Math.abs(x + w / 2 - cx) < ph * 0.45 ? 1.15 : 1;
    const h = ph * (0.16 + tall * tall * 0.5) * central;
    const top = ground - h;
    const body = w - 3 * u;
    const g = c.createLinearGradient(0, top, 0, ground);
    g.addColorStop(0, "rgb(30,40,88)");
    g.addColorStop(1, "rgb(14,20,50)");
    c.fillStyle = g;
    c.fillRect(x, top, body, h);
    c.fillStyle = rgba(CHAMP, 0.14);
    c.fillRect(x, top, body, Math.max(1, u));
    const cols = Math.max(2, Math.floor((body - 8 * u) / (9 * u)));
    const rows = Math.floor((h - 12 * u) / (12 * u));
    const gx = (body - cols * ww) / (cols + 1);
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const s = hash(seed + r * 17.3 + col * 5.7);
        if (s < 0.5) continue;
        const on = Math.sin(t * (0.12 + s * 0.3) + s * 40) > -0.6;
        c.fillStyle = on ? rgba(GOLD, 0.5 + 0.4 * s) : "rgba(44,56,108,0.75)";
        c.fillRect(x + gx + col * (ww + gx), top + 9 * u + r * 12 * u, ww, wh);
      }
    }
    x += w;
  }
  const street = c.createLinearGradient(0, ground, 0, ground + ph * 0.6);
  street.addColorStop(0, "rgba(9,13,32,0.94)");
  street.addColorStop(1, "rgba(9,13,32,0)");
  c.fillStyle = street;
  c.fillRect(0, ground, W, ph * 0.6);
  c.globalAlpha = 1;
}

/** Paper lanterns drifting up the whole page, swaying, flames flickering. */
function lanterns(b: Box, k: number) {
  const { c, u, cx, ph, W, H, t } = b;
  c.globalCompositeOperation = "lighter";
  glow(c, cx, b.bottom + ph * 0.15, ph * 1.3, AMBER, 0.09 * k);
  const rand = mulberry32(597);
  const n = Math.round(clamp(H / (u * 62), 16, 90));
  const span = H + 120 * u;
  for (let i = 0; i < n; i++) {
    const depth = 0.45 + rand() * 0.55;
    const x0 = rand() * W;
    const off = rand();
    const sway = (5 + rand() * 7) * u;
    const sw = 0.3 + rand() * 0.4;
    const ph0 = rand() * TAU;
    const v = (9 + 16 * depth) * u;
    const w = (8 + 14 * depth) * u;
    const h = w * 1.3;
    const y = H + 60 * u - ((off * span + t * v) % span);
    const x = x0 + Math.sin(t * sw + ph0) * sway;
    const flick = 0.85 + 0.15 * Math.sin(t * 7 + ph0 * 3);
    const deep = near(b, y);
    const a = depth * deep * k;
    c.globalCompositeOperation = "lighter";
    glow(c, x, y, w * 2.8, LANTERN, 0.22 * a * flick);
    c.globalCompositeOperation = "source-over";
    const g = c.createLinearGradient(0, y - h / 2, 0, y + h / 2);
    g.addColorStop(0, rgba([255, 241, 194], 0.9 * a * deep));
    g.addColorStop(1, rgba([240, 160, 75], 0.85 * a * deep));
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(x - w * 0.36, y - h / 2);
    c.lineTo(x + w * 0.36, y - h / 2);
    c.quadraticCurveTo(x + w * 0.58, y, x + w * 0.42, y + h / 2);
    c.lineTo(x - w * 0.42, y + h / 2);
    c.quadraticCurveTo(x - w * 0.58, y, x - w * 0.36, y - h / 2);
    c.fill();
    c.globalCompositeOperation = "lighter";
    glow(c, x, y + h * 0.42, w * 0.55, PALE, 0.5 * a * flick);
  }
}

/** Star figures round the picker, drawn in as the style arrives, over a violet nebula. */
const FIGURES: ReadonlyArray<{ at: readonly [number, number]; pts: ReadonlyArray<readonly [number, number]>; links: ReadonlyArray<readonly [number, number]> }> = [
  // fx of the width, fy in preview heights from the picker's top
  {
    at: [0.14, 0.12],
    pts: [[0, 0.1], [0.32, 0.16], [0.6, 0.08], [0.88, 0.26], [1, 0.58], [0.72, 0.72], [0.6, 0.42]],
    links: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]],
  },
  { at: [0.86, -0.42], pts: [[0, 0.12], [0.25, 0.5], [0.5, 0.2], [0.75, 0.55], [1, 0.08]], links: [[0, 1], [1, 2], [2, 3], [3, 4]] },
  { at: [0.84, 0.62], pts: [[0.05, 0], [0.35, 0.3], [0, 0.62], [0.55, 0.78], [0.95, 0.5]], links: [[0, 1], [1, 2], [1, 3], [3, 4]] },
  { at: [0.15, 1.28], pts: [[0, 0.3], [0.3, 0], [0.62, 0.24], [0.45, 0.62], [0.9, 0.72]], links: [[0, 1], [1, 2], [2, 3], [2, 4]] },
];

function constellation(b: Box, k: number) {
  const { c, u, ph, W, t } = b;
  c.globalCompositeOperation = "lighter";
  glow(c, W * 0.18, b.top + ph * 0.1, ph * 1.1, [96, 78, 180], 0.12 * k);
  glow(c, W * 0.86, b.top + ph * 0.95, ph * 0.95, [64, 96, 190], 0.1 * k);
  glow(c, b.cx, b.cy, ph * 0.8, CHAMP, 0.06 * k);
  const rand = mulberry32(714);
  for (let i = 0; i < 70; i++) {
    const x = rand() * W;
    const y = b.top - ph * 0.7 + rand() * ph * 3.2;
    const r = (0.8 + rand() * 1.3) * u;
    const tw = 0.5 + 0.5 * Math.sin(t * (0.8 + rand() * 1.6) + rand() * TAU);
    c.fillStyle = rgba(CREAM, (0.3 + 0.5 * tw) * near(b, y) * k);
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const s = Math.min(ph * 0.36, W * 0.24);
  const draw = clamp01(k * 1.15);
  c.lineWidth = Math.max(1, 0.9 * u);
  FIGURES.forEach((f, fi) => {
    const ox = f.at[0] * W - s / 2;
    const oy = b.top + f.at[1] * ph - s / 2;
    const P = f.pts.map(([px, py]) => [ox + px * s, oy + py * s] as const);
    c.strokeStyle = rgba(CHAMP, 0.26 * k);
    c.beginPath();
    f.links.forEach(([a, z], li) => {
      const part = clamp01(draw * f.links.length - li);
      if (part <= 0) return;
      c.moveTo(P[a][0], P[a][1]);
      c.lineTo(P[a][0] + (P[z][0] - P[a][0]) * part, P[a][1] + (P[z][1] - P[a][1]) * part);
    });
    c.stroke();
    P.forEach(([x, y], pi) => {
      const tw = 0.6 + 0.4 * Math.sin(t * (1 + ((fi + pi) % 3) * 0.4) + pi * 1.7 + fi);
      glow(c, x, y, 9 * u, WHITE_GOLD, 0.3 * tw * k);
      c.fillStyle = rgba(CREAM, (0.6 + 0.4 * tw) * k);
      c.beginPath();
      c.arc(x, y, 1.9 * u, 0, TAU);
      c.fill();
    });
  });
}

/** Fireworks bursting round the picker, one after another. */
function crown(b: Box, k: number) {
  const { c, u, cx, cy, ph, W, t } = b;
  c.globalCompositeOperation = "lighter";
  glow(c, cx, cy - ph * 0.1, ph * 0.95, GOLD, 0.07 * k);
  const EVERY = 0.62;
  const LIFE = 2.6;
  const tones = [GOLD, WHITE_GOLD, ROSE_GOLD, CHAMP, SILVER];
  const now = Math.floor(t / EVERY);
  for (let n = Math.max(0, now - Math.ceil(LIFE / EVERY)); n <= now; n++) {
    const age = t - n * EVERY;
    if (age < 0 || age > LIFE) continue;
    const r = mulberry32(9000 + n * 31);
    const x = W * (0.06 + r() * 0.88);
    // beside the picker; above it only where no heading is (the open sky either side of the column)
    const inColumn = Math.abs(x - cx) < b.right - cx + 20 * u;
    const top = inColumn ? b.top - ph * 0.1 : Math.max(ph * 0.12, b.top - ph * 0.55);
    const y = top + r() * (b.bottom - ph * 0.05 - top);
    const R = (60 + r() * 80) * u;
    const tone = tones[Math.floor(r() * tones.length)];
    const fade = Math.pow(1 - age / LIFE, 1.6);
    const out = (s: number) => 1 - Math.exp(-Math.max(0, s) * 3.2);
    const fall = 14 * u * age * age;
    const lit = near(b, y) * k;
    if (age < 0.3) glow(c, x, y, R * 0.8, WHITE_GOLD, 0.35 * (1 - age / 0.3) * lit);
    glow(c, x, y + fall * 0.6, R * 1.1, tone, 0.06 * fade * lit);
    // each spark: a tail that shortens as it slows (never to nothing), and a bright tip that twinkles
    c.lineCap = "round";
    c.lineWidth = Math.max(1, 1.5 * u);
    c.strokeStyle = rgba(tone, 0.8 * fade * lit);
    c.beginPath();
    const tips: Array<[number, number, number]> = [];
    for (let s = 0; s < 32; s++) {
      const a = (s / 32) * TAU + r() * 0.12;
      const len = R * (0.75 + r() * 0.3);
      const d1 = len * out(age);
      const tail = Math.max(len * (out(age) - out(age - 0.2)), 7 * u);
      const x1 = x + Math.cos(a) * d1;
      const y1 = y + Math.sin(a) * d1 + fall;
      c.moveTo(x1 - Math.cos(a) * tail, y1 - Math.sin(a) * tail - 2.5 * u * age);
      c.lineTo(x1, y1);
      tips.push([x1, y1, 0.55 + 0.45 * Math.sin(t * 22 + s * 1.9)]);
    }
    c.stroke();
    for (const [px, py, tw] of tips) {
      c.fillStyle = rgba(WHITE_GOLD, 0.95 * fade * tw * lit);
      c.fillRect(px - 1.3 * u, py - 1.3 * u, 2.6 * u, 2.6 * u);
    }
  }
}

/** Calendar pages, 31 and 1, fluttering down the page. */
function calendar(b: Box, k: number) {
  const { c, u, cx, cy, ph, W, H, t } = b;
  c.globalCompositeOperation = "lighter";
  glow(c, cx, cy, ph * 0.9, CHAMP, 0.08 * k);
  c.globalCompositeOperation = "source-over";
  const rand = mulberry32(950);
  const n = Math.round(clamp(H / (u * 105), 12, 56));
  const span = H + 160 * u;
  c.textAlign = "center";
  c.textBaseline = "middle";
  for (let i = 0; i < n; i++) {
    const depth = 0.5 + rand() * 0.5;
    const x0 = rand() * W;
    const off = rand();
    const flipRate = 0.9 + 0.4 * rand();
    const v = (10 + 14 * depth) * u;
    const w = (20 + 18 * depth) * u;
    const h = w * 1.18;
    const y = -80 * u + ((off * span + t * v) % span);
    const sway = Math.sin(t * (0.5 + depth * 0.3) + i) * 18 * u;
    const rot = Math.sin(t * 0.7 + i * 1.7) * 0.45;
    const flip = Math.cos(t * flipRate + i);
    const a = depth * near(b, y) * k;
    const first = i % 3 === 0;
    c.save();
    c.translate(x0 + sway, y);
    c.rotate(rot);
    c.scale(Math.max(0.08, Math.abs(flip)), 1);
    roundRect(c, -w / 2, -h / 2, w, h, 2.5 * u);
    c.fillStyle = rgba([26, 35, 79], 0.92 * a);
    c.fill();
    c.strokeStyle = rgba(CHAMP, 0.3 * a);
    c.lineWidth = Math.max(1, 0.8 * u);
    c.stroke();
    c.fillStyle = rgba(CHAMP, 0.5 * a);
    c.fillRect(-w / 2 + u, -h / 2 + u, w - 2 * u, h * 0.2);
    c.fillStyle = rgba(first ? CHAMP : DIM, 0.8 * a);
    c.font = `600 ${Math.round(h * 0.42)}px "Bodoni Moda", Georgia, serif`;
    c.fillText(first ? "1" : "31", 0, h * 0.12);
    c.restore();
  }
}

/** The light out of the open box rising behind the preview, and ribbon confetti. */
function gift(b: Box, k: number) {
  const { c, u, cx, ph, W, H, t } = b;
  c.globalCompositeOperation = "lighter";
  const base = b.top + ph * 0.55;
  const topY = Math.max(0, b.top - ph * 0.95);
  const breathe = 0.85 + 0.15 * Math.sin(t * 0.9);
  for (let i = 0; i < 5; i++) {
    const wide = 1 - i * 0.17;
    const g = c.createLinearGradient(0, base, 0, topY);
    g.addColorStop(0, rgba(GOLD, 0.07 * k * breathe));
    g.addColorStop(0.45, rgba(GOLD, 0.045 * k * breathe));
    g.addColorStop(1, rgba(GOLD, 0));
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(cx - ph * 0.2 * wide, base);
    c.lineTo(cx + ph * 0.2 * wide, base);
    c.lineTo(cx + ph * 0.8 * wide, topY);
    c.lineTo(cx - ph * 0.8 * wide, topY);
    c.closePath();
    c.fill();
  }
  glow(c, cx, b.top, ph * 0.7, GOLD, 0.12 * k);
  glow(c, cx, b.bottom, ph * 0.7, ROSE_GOLD, 0.08 * k);
  c.globalCompositeOperation = "source-over";
  const rand = mulberry32(1051);
  const tones = [CHAMP, PALE, ROSE_GOLD, SILVER, CREAM];
  const n = Math.round(clamp((W * H) / (u * u * 5200), 40, 140));
  const span = H + 40 * u;
  for (let i = 0; i < n; i++) {
    const x0 = rand() * W;
    const off = rand();
    const v = (18 + rand() * 26) * u;
    const spin = 1 + rand() * 3;
    const ph0 = rand() * TAU;
    const tone = tones[Math.floor(rand() * tones.length)];
    const y = -20 * u + ((off * span + t * v) % span);
    const x = x0 + Math.sin(t * 0.8 + ph0) * 14 * u;
    c.save();
    c.translate(x, y);
    c.rotate(t * spin * 0.6 + ph0);
    c.scale(1, Math.cos(t * spin + ph0));
    c.fillStyle = rgba(tone, 0.6 * near(b, y) * k);
    c.fillRect(-1.6 * u, -4 * u, 3.2 * u, 8 * u);
    c.restore();
  }
}

/** A full moon over the top corner, moonlight on the frame, thin clouds drifting by. */
function moon(b: Box, k: number) {
  const { c, u, cx, ph, W, t } = b;
  const mr = ph * 0.12;
  const mx = Math.min(W - mr * 1.15, b.right + ph * 0.45);
  const my = Math.max(mr * 1.4, b.top - ph * 0.5);
  c.globalCompositeOperation = "lighter";
  glow(c, mx, my, ph * 1.7, MOONLIGHT, 0.1 * k);
  glow(c, mx, my, mr * 3.2, SILVER, 0.22 * k);
  glow(c, cx, b.top + ph * 0.3, ph * 0.9, MOONLIGHT, 0.06 * k);
  c.globalCompositeOperation = "source-over";
  const disc = c.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, mr * 0.1, mx, my, mr);
  disc.addColorStop(0, rgba(CREAM, 0.95 * k));
  disc.addColorStop(1, rgba([214, 222, 240], 0.9 * k));
  c.fillStyle = disc;
  c.beginPath();
  c.arc(mx, my, mr, 0, TAU);
  c.fill();
  for (const [dx, dy, rr, a] of [
    [-0.3, -0.1, 0.28, 0.1],
    [0.2, 0.25, 0.22, 0.08],
    [0.15, -0.35, 0.14, 0.07],
    [-0.1, 0.42, 0.12, 0.06],
  ] as const) {
    c.fillStyle = rgba([150, 160, 190], a * k);
    c.beginPath();
    c.arc(mx + dx * mr, my + dy * mr, rr * mr, 0, TAU);
    c.fill();
  }
  c.globalCompositeOperation = "lighter";
  const span = W + ph * 2;
  for (let i = 0; i < 4; i++) {
    const x = ((i * 0.31 * span + t * (5 + i * 2) * u) % span) - ph;
    const y = b.top + ph * (-0.4 + i * 0.42);
    c.save();
    c.translate(x, y);
    c.scale(1, 0.16);
    glow(c, 0, 0, ph * (0.5 + 0.1 * i), [175, 192, 235], 0.07 * k);
    c.restore();
  }
}

const SCENES: Record<FilmStyleId, (b: Box, k: number) => void> = {
  mandala,
  toast,
  doors,
  windows,
  lanterns,
  stars: constellation,
  crown,
  calendar,
  gift,
  moon,
};

/** The look the studio's backdrop asks for: the night, dressed for one film style. Never saved. */
export const NIGHT_LOOK = "sky:night";
export const nightLook = (style: FilmStyleId) => `${NIGHT_LOOK}:${style}`;
export const isNightLook = (look: string | undefined) => look === NIGHT_LOOK || Boolean(look?.startsWith(`${NIGHT_LOOK}:`));
export function nightStyleOf(look: string | undefined): FilmStyleId {
  const id = look?.slice(NIGHT_LOOK.length + 1) ?? "";
  return isFilmStyleId(id) ? id : "mandala";
}

/** Draw one style's backdrop at strength k (0–1). */
export function drawAmbience(c: CanvasRenderingContext2D, style: FilmStyleId, env: AmbienceEnv, k: number) {
  if (k <= 0.002) return;
  const r = env.region.h > 4 ? env.region : { x: 0, y: 0, w: env.W, h: Math.min(env.H, env.W * 1.2) };
  const b: Box = {
    c,
    u: r.h / 384,
    cx: r.x + r.w / 2,
    cy: r.y + r.h / 2,
    ph: r.h,
    top: r.y,
    bottom: r.y + r.h,
    right: r.x + r.w,
    W: env.W,
    H: env.H,
    t: env.t,
  };
  c.save();
  SCENES[style](b, k);
  c.restore();
}
