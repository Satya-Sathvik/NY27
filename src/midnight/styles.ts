/**
 * The business film styles (the user's request, 9 Dec 2026): nine more centrepieces
 * for the Midnight film, besides its own clockwork mandala. Each keeps the film's
 * order and its clock (timeline.ts): the scene draws itself, "2026" shows, the 6 rolls
 * over to a 7 at midnight, then the business's logo takes the year's place (a badge,
 * drawn by the renderer at the pose a style gives it), and the name, the wish and the
 * sign-off follow exactly as in the mandala film.
 *
 * Each film is its own (the user's request, 10 Dec 2026: they had looked alike, "sparky"):
 * its own midnight moment, its own way of bringing the logo in and its own holder for it
 * (Reveal, holders.ts), and its own sky after. Only the Firework Crown keeps fireworks.
 *
 * Everything here is drawn in frame units (1080×1920): the renderer sets the canvas
 * transform first. Like the rest of the film, every function is a pure function of
 * the time and the greeting: `ft` is the film's clock (held at its end), `p.t` the
 * free-running clock for loops that keep going on the held last frame.
 */
import { mulberry32 } from "../greeting/random.ts";
import type { FilmStyleId } from "../../shared/filmStyles.ts";
import { MIDNIGHT, clamp01, hourTimes, seg, type Rgb } from "./timeline.ts";
import type { PlateRoom } from "./plate.ts";

type Span = readonly [number, number];

/** A business's logo takes the year's place once midnight has struck: every film has it in by the end of this. */
export const LOGO_IN: Span = [6.6, 7.9];
/** The badge's radius, in frame units: just inside the mandala's inner rings. */
export const BADGE_R = 103;
/** On the maker's stage a style rests as it is this many seconds into the film. */
export const STYLE_REST = 9;

const FONT_DISPLAY = '"Bodoni Moda", Eczar, Georgia, serif';
const FONT_UI = '"Anek Latin", Eczar, system-ui, sans-serif';

/** The scenes' gold, champagne and pale light: a palette's tint matches these by identity (palettes.ts). */
export const GOLD: Rgb = [255, 216, 107];
export const CHAMP: Rgb = [236, 217, 164];
const CREAM: Rgb = [251, 248, 241];
export const PALE: Rgb = [255, 244, 204];
const DIM: Rgb = [207, 200, 218];
const LANTERN_GLOW: Rgb = [255, 180, 80];

export const ease = {
  out: (x: number) => 1 - Math.pow(1 - x, 3),
  expo: (x: number) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x)),
  inOut: (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
  in: (x: number) => x * x * x,
  /** Out, with a small overshoot. */
  back: (x: number) => 1 + 2.1 * Math.pow(x - 1, 3) + 1.1 * Math.pow(x - 1, 2),
};
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const rad = (deg: number) => (deg * Math.PI) / 180;
const mix = (a: Rgb, b: Rgb, k: number): Rgb => [Math.round(lerp(a[0], b[0], k)), Math.round(lerp(a[1], b[1], k)), Math.round(lerp(a[2], b[2], k))];

/** What a style draws with. The context is already in frame units. */
export interface Paint {
  c: CanvasRenderingContext2D;
  /** Canvas pixels per frame unit, for shadows (which the transform doesn't scale). */
  s: number;
  /** Master opacity: the maker's stage fades the scene in. */
  fade: number;
  /** Free-running seconds. */
  t: number;
  seed: number;
  /** Whether the business's logo is showing. */
  logo: boolean;
  /** The style's palette applied to a colour (palettes.ts): its night-blue solids and its gold become the style's own. */
  tint: (rgb: Rgb) => Rgb;
  /** The canvas's left and right edges, in frame units, for things that run off the frame (a hill). */
  left: number;
  right: number;
  /** The palette's second light (its edge): the aurora's green. Already the style's own colour. */
  accent: Rgb;
}

export type BadgeTone = "gold" | "cream" | "warm";

/**
 * What a film sets the business's logo in (holders.ts draws them): every film its own.
 * The logo sits on a plate shaped to fit it (plate.ts) inside the holder.
 */
export type Holder = "medallion" | "bubble" | "doorway" | "neon" | "lantern" | "chart" | "crown" | "seal" | "tag" | "moon";

/** How a business's logo arrives in a film. */
export interface Reveal {
  holder: Holder;
  /** When the logo has arrived in its holder and shows. */
  land: number;
  /** The plate's room at the badge's place, at rest. */
  room: PlateRoom;
}

/** The mandala's: its petals fold over the 2027 and bloom open round a medallion within the hour ticks. */
export const MANDALA_REVEAL: Reveal = { holder: "medallion", land: 7.0, room: { size: 190, w: 290, h: 205 } };

/** Where the badge is, and how far in, at a moment of the film. */
export interface BadgePose {
  x: number;
  y: number;
  /** Its radius now, in frame units. */
  r: number;
  /** The radius it settles at (the outward ring starts from it). */
  R: number;
  /** How far it has appeared. The maker's stage uses it; in the film the holder times the plate from Reveal.land. */
  shown: number;
  /** The logo's own lift inside the disc. */
  lift: number;
  rot: number;
  tone: BadgeTone;
  /** Pressed on like a seal: a shadow under the disc. */
  drop?: boolean;
  /** A window it stays inside, as a path in frame units (the moon's arch). */
  clip?: (c: CanvasRenderingContext2D) => void;
}

export interface FilmStyle {
  /** The year before midnight (and after, with no logo); null where the style writes it itself (the calendar). */
  year: { x: number; y: number; size: number } | null;
  /** With a logo, when the year gives way to it. */
  yearOut: Span;
  /** The year is drawn over the scene's front (the doors), not under the badge. */
  yearOnTop?: boolean;
  /** With no logo: how far the year has become a silhouette against light behind it (0 to 1). */
  yearInk?: (ft: number) => number;
  /** The warmth on the sky behind the scene. */
  glow: { x: number; y: number; r: number };
  badge(ft: number): BadgePose;
  /** How the logo arrives, what holds it, and the room its plate has. */
  reveal: Reveal;
  /** The film's fireworks, from this time (only the Firework Crown has any). */
  fireworksFrom?: number;
  back(p: Paint, ft: number): void;
  front?(p: Paint, ft: number): void;
}

/**
 * When a film's fireworks start, or null for none: a personal greeting's from midnight, a
 * business's only in a style that has them (the user's request, 10 Dec 2026). The score
 * plays a burst's thump only where it is drawn.
 */
export function fireworksFrom(style: FilmStyleId, business: boolean): number | null {
  const st = FILM_STYLE_SCENES[style];
  if (st) return st.fireworksFrom ?? null;
  return business ? null : 0;
}

// ——— Drawing helpers, in frame units ———

const col = (p: Paint, rgb: Rgb, a: number) => {
  const [r, g, b] = p.tint(rgb);
  return `rgba(${r},${g},${b},${clamp01(a * p.fade)})`;
};
const faded = (p: Paint, k: number): Paint => ({ ...p, fade: p.fade * clamp01(k) });

function radial(p: Paint, x: number, y: number, r: number, stops: ReadonlyArray<readonly [number, Rgb, number]>) {
  if (r <= 0) return;
  const { c } = p;
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  for (const [o, rgb, a] of stops) g.addColorStop(o, col(p, rgb, a));
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

/** A soft oval glow: a radial gradient squashed to `ry`. */
function oval(p: Paint, x: number, y: number, rx: number, ry: number, rgb: Rgb, a: number) {
  if (a <= 0) return;
  const { c } = p;
  c.save();
  c.translate(x, y);
  c.scale(1, ry / rx);
  radial(p, 0, 0, rx, [
    [0, rgb, a],
    [1, rgb, 0],
  ]);
  c.restore();
}

/** A rounded rectangle's path; radii clockwise from the top left. */
function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number | readonly [number, number, number, number]) {
  const [tl, tr, br, bl] = typeof r === "number" ? [r, r, r, r] : r;
  c.moveTo(x + tl, y);
  c.arcTo(x + w, y, x + w, y + h, tr);
  c.arcTo(x + w, y + h, x, y + h, br);
  c.arcTo(x, y + h, x, y, bl);
  c.arcTo(x, y, x + w, y, tl);
  c.closePath();
}

/** An arched opening's outline: up the left side, over the half-circle, down the right. */
function arch(c: CanvasRenderingContext2D, x0: number, x1: number, top: number, bottom: number) {
  const r = (x1 - x0) / 2;
  c.moveTo(x0, bottom);
  c.lineTo(x0, top + r);
  c.arc(x0 + r, top + r, r, Math.PI, 0);
  c.lineTo(x1, bottom);
}

/** The badge growing in where the year was: the mandala's own entrance. */
export function scaleIn(x: number, y: number, ft: number, span: Span, tone: BadgeTone = "gold"): BadgePose {
  const appear = seg(ft, span);
  return {
    x,
    y,
    r: BADGE_R * lerp(0.55, 1, ease.expo(appear)),
    R: BADGE_R,
    shown: appear > 0 ? ease.out(clamp01(appear * 1.5)) : 0,
    lift: lerp(0.9, 1, ease.out(clamp01(appear * 1.2))),
    rot: 0,
    tone,
  };
}

/** A loop's progress (0 to 1) at time t, `period` long, started at `start`. */
const loop = (t: number, start: number, period: number) => ((((t - start) / period) % 1) + 1) % 1;

// ——— 02 Champagne Toast: two glasses clink at midnight ———

/** The table line the glasses stand on; their stems pivot here. */
const TABLE_Y = 1105;
const TOAST_BUBBLES: ReadonlyArray<readonly [number, number, number, Rgb, number, number, number]> = [
  // offset x, offset y, size, colour, drift, period, delay (design px and seconds)
  [-2, 0, 4, GOLD, -14, 2.4, 0.1],
  [4, 4, 3, CREAM, 10, 2.1, 0.35],
  [-8, 6, 3, CHAMP, -6, 2.6, 0.6],
  [8, -2, 4, GOLD, 16, 2.3, 0.2],
  [-3, 8, 2.5, CREAM, 4, 2, 0.5],
  [-12, 2, 3, GOLD, -20, 2.5, 0.75],
  [12, 6, 2.5, CHAMP, 22, 2.2, 0.15],
  [0, -4, 3, CREAM, -2, 2.7, 0.85],
];

function flute(p: Paint, px: number, ang: number, mirror: boolean, phase: number, lit: number) {
  const { c } = p;
  c.save();
  c.translate(px, TABLE_Y);
  c.rotate(mirror ? -ang : ang);
  if (mirror) c.scale(-1, 1);
  c.translate(-90, -450);
  // the champagne, catching the light at midnight
  c.beginPath();
  c.moveTo(37.2, 84);
  c.lineTo(142.8, 84);
  c.lineTo(135, 198);
  c.quadraticCurveTo(90, 246, 45, 198);
  c.closePath();
  const g = c.createLinearGradient(0, 84, 0, 232);
  g.addColorStop(0, col(p, [255, 230, 160], 0.5 + 0.3 * lit));
  g.addColorStop(1, col(p, [232, 186, 104], 0.45 + 0.25 * lit));
  c.fillStyle = g;
  c.fill();
  for (let i = 0; i < 4; i++) {
    const k = loop(p.t * 0.6, -(i * 0.27 + phase), 1);
    c.fillStyle = col(p, CREAM, 0.75 * Math.sin(Math.PI * k));
    c.beginPath();
    c.arc(70 + ((i * 13) % 40) + Math.sin(k * 6 + i) * 3, 196 - k * 106, i % 2 ? 3 : 4, 0, Math.PI * 2);
    c.fill();
  }
  // the glass
  c.lineJoin = "round";
  c.lineCap = "round";
  c.lineWidth = 4.2;
  c.strokeStyle = col(p, CREAM, 0.78);
  c.beginPath();
  c.moveTo(30, 12);
  c.lineTo(150, 12);
  c.lineTo(135, 198);
  c.quadraticCurveTo(90, 246, 45, 198);
  c.closePath();
  c.stroke();
  c.beginPath();
  c.moveTo(90, 234);
  c.lineTo(90, 408);
  c.moveTo(45, 420);
  c.quadraticCurveTo(90, 399, 135, 420);
  c.stroke();
  c.lineWidth = 3.6;
  c.strokeStyle = col(p, [255, 255, 255], 0.35);
  c.beginPath();
  c.moveTo(48, 30);
  c.lineTo(57, 168);
  c.stroke();
  c.restore();
}

/** The puff of fizz where the glasses touch at midnight: each bubble's direction, speed, size and lift. */
const FIZZ = Array.from({ length: 24 }, (_, i) => {
  const r = mulberry32(i * 613 + 29);
  return { ang: -Math.PI / 2 + (r() - 0.5) * 2.4, v: 90 + r() * 170, size: 2.2 + r() * 3.4, rise: 50 + r() * 110, delay: r() * 0.2, rgb: [CREAM, CHAMP, PALE][i % 3], ring: i % 3 === 1 };
});
/** Where the glasses touch. */
const CLINK = { x: 540, y: 680 };

const toast: FilmStyle = {
  year: { x: 540, y: 430, size: 88 },
  yearOut: [6.55, 7.0],
  glow: { x: 540, y: 600, r: 560 },
  reveal: { holder: "bubble", land: 6.6, room: { size: 120, w: 175, h: 130 } },
  // one bubble lifts out of the clink and grows as it rises to the year's place, the logo inside it
  badge(ft) {
    const a = seg(ft, [6.0, 7.4]);
    const bob = -5 * Math.sin((ft - 7.4) * 1.3) * seg(ft, [7.4, 8.4]);
    return {
      x: 540 + 8 * Math.sin((ft - 6) * 4.5) * (1 - a),
      y: lerp(CLINK.y - 10, 430, 1 - Math.pow(1 - a, 2.2)) + bob,
      r: BADGE_R * lerp(0.1, 1, ease.out(a)),
      R: BADGE_R,
      shown: a > 0 ? 1 : 0,
      lift: 1,
      rot: 0,
      tone: "gold",
    };
  },
  back(p, ft) {
    const { c } = p;
    const enter = ease.out(seg(ft, [0.45, 2.2]));
    const q = faded(p, seg(ft, [0.45, 1.1]));
    radial(q, 540, 840, 400, [
      [0, CHAMP, 0.13],
      [1, CHAMP, 0],
    ]);
    const edge = c.createLinearGradient(300, 0, 780, 0);
    edge.addColorStop(0, col(q, CHAMP, 0));
    edge.addColorStop(0.5, col(q, CHAMP, 0.45));
    edge.addColorStop(1, col(q, CHAMP, 0));
    c.fillStyle = edge;
    c.fillRect(300, TABLE_Y - 1.5, 480, 3);
    // in from the sides, closer as the hour comes, touching at midnight, then a little apart
    let deg = lerp(-8, 4, enter) + 7 * ease.inOut(seg(ft, [4.55, MIDNIGHT])) - 3 * ease.out(seg(ft, [MIDNIGHT, 6.0]));
    deg += 0.6 * Math.sin((p.t - 6) * 1.4) * seg(ft, [6, 7]);
    const lit = ease.out(seg(ft, [MIDNIGHT, 6.4]));
    const off = 450 * (1 - enter);
    // after midnight a rosé haze hangs over the glasses
    oval(p, 540, 560, 540, 320, CHAMP, 0.08 * ease.out(seg(ft, [MIDNIGHT, 7.4])));
    flute(q, 399 - off, rad(deg), false, 0, lit);
    flute(q, 681 + off, rad(deg), true, 0.5, lit);
    // the clink: a puff of fizz where they touch, nothing but bubbles
    c.lineWidth = 1.6;
    for (const f of FIZZ) {
      const age = ft - MIDNIGHT - f.delay;
      if (age <= 0 || age >= 1.2) continue;
      const k = age / 1.2;
      const e = ease.out(k);
      const a = 0.9 * (k < 0.1 ? k / 0.1 : 1 - (k - 0.1) / 0.9);
      const x = CLINK.x + Math.cos(f.ang) * f.v * e;
      const y = CLINK.y + Math.sin(f.ang) * f.v * e * 0.55 - f.rise * k;
      c.beginPath();
      c.arc(x, y, f.size * (1 - 0.35 * k), 0, Math.PI * 2);
      if (f.ring) {
        c.strokeStyle = col(p, f.rgb, a);
        c.stroke();
      } else {
        c.fillStyle = col(p, f.rgb, a);
        c.fill();
      }
    }
    for (const [dx0, dy0, size, rgb, drift, period, delay] of TOAST_BUBBLES) {
      const start = MIDNIGHT + 0.05 + delay;
      if (ft < start) continue;
      const k = loop(p.t, start, period);
      c.fillStyle = col(p, rgb, k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85);
      c.beginPath();
      c.arc(540 + dx0 * 3 + drift * 3 * k, 664 + dy0 * 3 - 144 * k, size * 1.5, 0, Math.PI * 2);
      c.fill();
    }
  },
};

// ——— 03 Golden Doors: the year on closed doors, which open onto the logo in light ———

const DOOR = { x0: 315, x1: 765, top: 406, bottom: 1090 };
const doorsOpen = (ft: number) => ease.inOut(seg(ft, [6.45, 7.5]));
const doorsIn = (ft: number) => ease.out(seg(ft, [0.45, 1.5]));
/** Dust in the beam: where each mote starts (x, then a fraction of the climb), its size, speed and phase. */
const DUST = Array.from({ length: 30 }, (_, i) => {
  const r = mulberry32(i * 389 + 17);
  return [340 + r() * 400, r(), 1.6 + r() * 2.4, 7 + r() * 11, r() * Math.PI * 2] as const;
});

const doors: FilmStyle = {
  year: { x: 540, y: 730, size: 88 },
  yearOut: [6.0, 6.45],
  yearOnTop: true,
  yearInk: (ft) => ease.inOut(seg(ft, [6.55, 7.3])),
  glow: { x: 540, y: 712, r: 560 },
  // it stands in the doorway as the doors open, a silhouette against the light, then the light comes round to its face
  reveal: { holder: "doorway", land: 6.7, room: { size: 165, w: 230, h: 250 } },
  badge(ft) {
    const a = seg(ft, [6.55, 7.7]);
    return { x: 540, y: 730, r: BADGE_R * lerp(0.94, 1, ease.out(a)), R: BADGE_R, shown: ease.out(seg(ft, [6.55, 6.9])), lift: 1, rot: 0, tone: "cream" };
  },
  back(p, ft) {
    const { c } = p;
    const appear = doorsIn(ft);
    const q = faded(p, appear);
    const open = doorsOpen(ft);
    const spill = ease.out(seg(ft, [6.45, 7.6]));
    radial(p, 540, 712, 480, [
      [0, GOLD, 0.22 * spill],
      [0.45, GOLD, 0.06 * spill],
      [1, GOLD, 0],
    ]);
    c.save();
    c.translate(0, 18 * (1 - appear));
    // the light beyond the doors
    if (open > 0) {
      c.save();
      c.beginPath();
      arch(c, DOOR.x0, DOOR.x1, DOOR.top, DOOR.bottom);
      c.closePath();
      c.clip();
      const g = c.createRadialGradient(540, 734, 0, 540, 734, 421);
      g.addColorStop(0, col(q, PALE, 1));
      g.addColorStop(0.26, col(q, GOLD, 1));
      g.addColorStop(0.66, col(q, [196, 143, 48], 1));
      g.addColorStop(1, col(q, [107, 74, 20], 1));
      c.fillStyle = g;
      c.fillRect(DOOR.x0, DOOR.top, DOOR.x1 - DOOR.x0, DOOR.bottom - DOOR.top);
      c.restore();
    }
    // the frame: an outer line, the arch, its keystone, the threshold
    c.lineWidth = 3;
    c.strokeStyle = col(q, CHAMP, 0.28);
    c.beginPath();
    arch(c, 267, 813, 358, 1090);
    c.stroke();
    c.lineWidth = 4.5;
    c.strokeStyle = col(q, CHAMP, 1);
    c.beginPath();
    arch(c, 291, 789, 382, 1090);
    c.stroke();
    c.fillStyle = col(q, CHAMP, 1);
    c.fillRect(234, 1088, 612, 4.5);
    c.translate(540, 382);
    c.rotate(Math.PI / 4);
    c.fillRect(-15, -15, 30, 30);
    c.restore();
  },
  front(p, ft) {
    const { c } = p;
    const appear = doorsIn(ft);
    const q = faded(p, appear);
    const th = rad(82 * doorsOpen(ft));
    c.save();
    c.translate(0, 18 * (1 - appear));
    c.beginPath();
    arch(c, DOOR.x0, DOOR.x1, DOOR.top, DOOR.bottom);
    c.closePath();
    c.clip();
    // two leaves, each turning on its hinge (seen as narrowing and darkening)
    for (const side of [1, -1]) {
      c.save();
      c.translate(side > 0 ? DOOR.x0 : DOOR.x1, DOOR.top);
      c.scale(side * Math.cos(th), 1);
      const g = c.createLinearGradient(0, 0, 0, 684);
      g.addColorStop(0, col(q, [34, 45, 92], 1));
      g.addColorStop(1, col(q, [18, 26, 61], 1));
      c.fillStyle = g;
      c.fillRect(0, 0, 225, 684);
      c.fillStyle = col(q, [8, 12, 28], 0.8);
      c.fillRect(222, 0, 3, 684);
      c.strokeStyle = col(q, CHAMP, 0.35);
      c.lineWidth = 3;
      c.beginPath();
      rr(c, 36, 144, 165, 150, 6);
      rr(c, 36, 324, 165, 312, 6);
      c.stroke();
      c.fillStyle = col(q, CHAMP, 1);
      c.beginPath();
      c.arc(195, 417, 9, 0, Math.PI * 2);
      c.fill();
      if (th > 0) {
        c.fillStyle = col(q, [6, 9, 22], 0.55 * Math.sin(th));
        c.fillRect(0, 0, 225, 684);
      }
      c.restore();
    }
    // midnight: light at the seam
    const crack = ease.out(seg(ft, [5.55, 5.85])) * (1 - seg(ft, [6.55, 7.0]));
    if (crack > 0) {
      c.shadowColor = col(p, GOLD, 0.85 * crack);
      c.shadowBlur = 24 * p.s;
      c.fillStyle = col(p, PALE, crack);
      c.fillRect(537, DOOR.top, 6, DOOR.bottom - DOOR.top);
    }
    c.restore();
    // the light on the floor
    const spill = ease.out(seg(ft, [6.45, 7.6]));
    if (spill > 0) {
      const g = c.createLinearGradient(0, 1092, 0, 1150);
      g.addColorStop(0, col(p, GOLD, 0.38 * spill));
      g.addColorStop(1, col(p, GOLD, 0));
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(403, 1092);
      c.lineTo(677, 1092);
      c.lineTo(830, 1150);
      c.lineTo(250, 1150);
      c.closePath();
      c.fill();
      // dust floating slowly in the beam, brightest at its heart
      c.save();
      c.globalCompositeOperation = "lighter";
      for (const [x0, y0, size, v, ph] of DUST) {
        const climb = (y0 * 620 + p.t * v) % 620;
        const y = 1080 - climb;
        const x = x0 + 16 * Math.sin(p.t * 0.31 + ph) + 0.03 * climb * Math.sin(ph);
        const heart = 1 - Math.min(1, Math.abs(x - 540) / 230);
        const a = spill * (0.25 + 0.5 * heart) * (0.6 + 0.4 * Math.sin(p.t * 1.7 + ph)) * Math.min(1, climb / 60, (620 - climb) / 80);
        if (a <= 0) continue;
        c.fillStyle = col(p, PALE, a);
        c.beginPath();
        c.arc(x, y, size, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }
  },
};

// ——— 04 City Windows: a skyline lights up window by window towards midnight ———

interface Tower {
  x: number;
  y: number;
  w: number;
  h: number;
  cols: number;
  padT: number;
  padX: number;
  gx: number;
  gy: number;
  top: Rgb;
  edge: number;
  /** Each window's turn to light, 1 to 7 (7 is midnight); 0 stays dark. */
  windows: readonly number[];
}
const GROUND = 1096;
const TOWERS: readonly Tower[] = [
  { x: 108, y: 646, w: 252, h: 450, cols: 3, padT: 39, padX: 30, gx: 30, gy: 30, top: [22, 31, 72], edge: 0.28, windows: [3, 0, 1, 5, 2, 0, 6, 4, 7, 0, 2, 5, 1, 6, 0, 4, 3, 7] },
  {
    x: 384,
    y: 466,
    w: 312,
    h: 630,
    cols: 4,
    padT: 63,
    padX: 33,
    gx: 24,
    gy: 30,
    top: [26, 36, 82],
    edge: 0.36,
    windows: [2, 5, 0, 1, 6, 0, 3, 7, 4, 1, 5, 0, 0, 3, 2, 6, 7, 4, 0, 1, 5, 2, 6, 3, 1, 0, 4, 7, 3, 6, 2, 5],
  },
  { x: 720, y: 712, w: 252, h: 384, cols: 3, padT: 39, padX: 30, gx: 30, gy: 30, top: [22, 31, 72], edge: 0.28, windows: [4, 1, 0, 6, 3, 5, 0, 7, 2, 5, 0, 4, 1, 6, 3] },
];
/** When a window lights before midnight (turns 1 to 7). */
const windowAt = (turn: number) => lerp(3.5, 5.35, (turn - 1) / 6);
/** Midnight: every window goes dark for a heartbeat, then the whole city lights at once. */
const BLACKOUT: Span = [MIDNIGHT, MIDNIGHT + 0.34];
function windowOn(turn: number, ft: number) {
  if (ft < BLACKOUT[0]) return turn ? clamp01((ft - windowAt(turn)) / 0.12) : 0;
  if (ft < BLACKOUT[1]) return turn ? 1 - clamp01((ft - BLACKOUT[0]) / 0.05) : 0;
  return clamp01((ft - BLACKOUT[1]) / 0.05);
}
/** The searchlights behind the towers: where each stands, its phase and which way it leans. */
const SEARCHLIGHTS: ReadonlyArray<readonly [number, number, number]> = [
  [300, 0, 1],
  [780, 2.1, -1],
];

const windows: FilmStyle = {
  year: { x: 540, y: 320, size: 88 },
  yearOut: [6.15, 6.5],
  glow: { x: 540, y: 420, r: 520 },
  // a neon sign on the tallest tower's roof traces itself, and the logo flickers on inside it
  reveal: { holder: "neon", land: 7.2, room: { size: 130, w: 290, h: 110 } },
  badge: (ft) => ({ x: 540, y: 300, r: BADGE_R, R: BADGE_R, shown: ft >= 6.4 ? 1 : 0, lift: 1, rot: 0, tone: "gold" }),
  back(p, ft) {
    const { c } = p;
    const rise = ease.out(seg(ft, [0.45, 1.6]));
    const q = faded(p, rise);
    // the searchlights, sweeping slowly once the city is lit
    const sweep = ease.out(seg(ft, [BLACKOUT[1], 7.4]));
    if (sweep > 0) {
      c.save();
      c.globalCompositeOperation = "lighter";
      for (const [x, ph, lean] of SEARCHLIGHTS) {
        const ang = rad(-90 + lean * 10 + 24 * Math.sin(p.t * 0.42 + ph));
        const cos = Math.cos(ang);
        const sin = Math.sin(ang);
        const ex = x + cos * 1150;
        const ey = GROUND + sin * 1150;
        const g = c.createLinearGradient(x, GROUND, ex, ey);
        g.addColorStop(0, col(p, PALE, 0.24 * sweep));
        g.addColorStop(0.6, col(p, PALE, 0.07 * sweep));
        g.addColorStop(1, col(p, PALE, 0));
        c.fillStyle = g;
        c.beginPath();
        c.moveTo(x + sin * 10, GROUND - cos * 10);
        c.lineTo(x - sin * 10, GROUND + cos * 10);
        c.lineTo(ex - sin * 95, ey + cos * 95);
        c.lineTo(ex + sin * 95, ey - cos * 95);
        c.closePath();
        c.fill();
      }
      c.restore();
    }
    c.save();
    c.translate(0, 36 * (1 - rise));
    const lit: Array<[number, number, number]> = [];
    for (const tw of TOWERS) {
      const g = c.createLinearGradient(0, tw.y, 0, tw.y + tw.h);
      g.addColorStop(0, col(q, tw.top, 1));
      g.addColorStop(1, col(q, [13, 19, 48], 1));
      c.fillStyle = g;
      c.fillRect(tw.x, tw.y, tw.w, tw.h);
      c.strokeStyle = col(q, CHAMP, tw.edge);
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(tw.x + 1.5, GROUND);
      c.lineTo(tw.x + 1.5, tw.y + 1.5);
      c.lineTo(tw.x + tw.w - 1.5, tw.y + 1.5);
      c.lineTo(tw.x + tw.w - 1.5, GROUND);
      c.stroke();
      tw.windows.forEach((turn, i) => {
        const x = tw.x + tw.padX + (i % tw.cols) * (42 + tw.gx);
        const y = tw.y + tw.padT + Math.floor(i / tw.cols) * (36 + tw.gy);
        const on = windowOn(turn, ft);
        c.fillStyle = col(q, turn ? [38, 48, 94] : [29, 37, 80], 1);
        c.fillRect(x, y, 42, 36);
        if (on > 0) lit.push([x, y, on]);
      });
    }
    // the lit windows in one glowing pass; as the whole city comes on, all of them flare
    const flare = ft >= BLACKOUT[1] ? 1 - seg(ft, [BLACKOUT[1], BLACKOUT[1] + 0.9]) : 0;
    c.shadowColor = col(q, GOLD, 0.55 + 0.4 * flare);
    c.shadowBlur = (12 + 26 * flare) * p.s;
    for (const [x, y, on] of lit) {
      c.fillStyle = col(q, GOLD, on);
      c.fillRect(x, y, 42, 36);
    }
    c.restore();
    // the street
    const line = c.createLinearGradient(60, 0, 1020, 0);
    line.addColorStop(0, col(q, CHAMP, 0));
    line.addColorStop(0.5, col(q, CHAMP, 0.5));
    line.addColorStop(1, col(q, CHAMP, 0));
    c.fillStyle = line;
    c.fillRect(60, GROUND - 1.5, 960, 3);
    const glow = c.createLinearGradient(0, GROUND, 0, 1150);
    glow.addColorStop(0, col(q, GOLD, 0.12 + 0.08 * clamp01(lit.length / 40)));
    glow.addColorStop(1, col(q, GOLD, 0));
    c.fillStyle = glow;
    c.fillRect(108, GROUND, 864, 1150 - GROUND);
  },
};

// ——— 05 Sky Lanterns: lanterns rise all film; the logo floats up into the year's place ———

const LANTERN_FROM = 1100;
const LANTERNS: ReadonlyArray<readonly [number, number, 0 | 1, number, number, number]> = [
  // left edge and width (design px), drift path, period (s), phase (s), dimmer
  [40, 18, 0, 9, 1, 0],
  [92, 12, 1, 11, 6, 1],
  [126, 22, 0, 8, 4, 0],
  [212, 14, 1, 10, 2.5, 0],
  [254, 20, 0, 9.5, 7, 0],
  [302, 12, 1, 12, 3, 1],
  [68, 10, 1, 13, 9, 1],
  [322, 16, 0, 8.5, 5, 0],
  [178, 10, 1, 12, 10, 1],
];
/** Released at midnight: centre x and width, in frame units. */
const MIDNIGHT_LANTERNS: ReadonlyArray<readonly [number, number]> = [
  [180, 48],
  [860, 42],
  [330, 56],
  [720, 50],
  [470, 40],
  [610, 46],
  [250, 38],
  [930, 44],
];

function lantern(p: Paint, x: number, bottom: number, w: number, bright: number) {
  if (bright <= 0) return;
  const { c } = p;
  const h = w * 1.3;
  const top = bottom - h;
  radial(p, x, top + h * 0.6, w * 1.15, [
    [0, LANTERN_GLOW, 0.42 * bright],
    [1, LANTERN_GLOW, 0],
  ]);
  c.beginPath();
  c.moveTo(x - w / 2, top + h * 0.42);
  c.quadraticCurveTo(x - w / 2, top, x, top);
  c.quadraticCurveTo(x + w / 2, top, x + w / 2, top + h * 0.42);
  c.lineTo(x + w / 2, top + h * 0.72);
  c.quadraticCurveTo(x + w / 2, bottom, x, bottom);
  c.quadraticCurveTo(x - w / 2, bottom, x - w / 2, top + h * 0.72);
  c.closePath();
  const g = c.createRadialGradient(x, top + h * 0.72, 0, x, top + h * 0.72, h * 0.8);
  g.addColorStop(0, col(p, [255, 241, 194], bright));
  g.addColorStop(0.34, col(p, GOLD, bright));
  g.addColorStop(1, col(p, [240, 160, 75], bright));
  c.fillStyle = g;
  c.fill();
}

const lanterns: FilmStyle = {
  year: { x: 540, y: 670, size: 88 },
  yearOut: [6.4, 6.9],
  glow: { x: 540, y: 660, r: 560 },
  // one great paper lantern rises from behind the hills into the year's place, the logo on its paper
  reveal: { holder: "lantern", land: 6.9, room: { size: 140, w: 220, h: 160 } },
  badge(ft) {
    const a = seg(ft, [6.2, 7.9]);
    const sway = rad(3.2) * Math.sin((ft - 6.2) * 1.5) * lerp(1, 0.45, seg(ft, [7.9, 11]));
    return { x: 540, y: lerp(1080, 670, 1 - Math.pow(1 - a, 2.2)), r: BADGE_R, R: BADGE_R, shown: a > 0 ? 1 : 0, lift: 1, rot: sway, tone: "warm" };
  },
  back(p, ft) {
    const { c } = p;
    const warm = ease.out(seg(ft, [MIDNIGHT, 7.0]));
    radial(p, 540, 660, 380, [
      [0, LANTERN_GLOW, 0.3 * warm],
      [0.45, LANTERN_GLOW, 0.08 * warm],
      [1, LANTERN_GLOW, 0],
    ]);
    // midnight: every flame swells at once
    const swell = Math.sin(Math.PI * seg(ft, [5.4, 6.35]));
    const q = faded(p, ease.out(seg(ft, [0.45, 1.8])));
    c.save();
    c.beginPath();
    c.rect(p.left, 0, p.right - p.left, LANTERN_FROM - 8);
    c.clip();
    // they drift up and grow smaller in the distance
    LANTERNS.forEach(([left, w, path, period, phase, dim], i) => {
      const k = loop(p.t, -phase, period);
      const dx = path === 0 ? (k < 0.5 ? lerp(0, 36, k * 2) : lerp(36, -12, (k - 0.5) * 2)) : k < 0.5 ? lerp(0, -30, k * 2) : lerp(-30, 18, (k - 0.5) * 2);
      const a = (k < 0.08 ? k / 0.08 : lerp(1, 0.15, (k - 0.08) / 0.92)) * (1 - seg(k, [0.86, 1]));
      lantern(q, left * 3 + w * 1.5 + dx, LANTERN_FROM - 1020 * k, w * 3 * lerp(1, 0.5, k) * (1 + 0.14 * swell), a * (0.9 + 0.1 * Math.sin(p.t * 6 + i * 1.7)) * (dim ? 0.82 : 1) * (1 + 0.7 * swell));
    });
    // and midnight lets a whole flight of them go
    MIDNIGHT_LANTERNS.forEach(([x, w], i) => {
      const start = MIDNIGHT + i * 0.22;
      const k = seg(ft, [start, start + 7.5]);
      if (k <= 0 || k >= 1) return;
      lantern(p, x + 24 * Math.sin(k * 5 + i), LANTERN_FROM - 980 * k, w * lerp(1, 0.45, k), clamp01(k / 0.06) * (1 - seg(k, [0.7, 1])) * (0.9 + 0.1 * Math.sin(p.t * 6 + i)));
    });
    c.restore();
  },
  front(p) {
    const { c } = p;
    const ridge = () => {
      c.moveTo(p.left - 40, 1072);
      c.lineTo(0, 1072);
      c.bezierCurveTo(180, 1024, 330, 1042, 480, 1060);
      c.bezierCurveTo(660, 1084, 840, 1018, 1080, 1048);
      c.lineTo(p.right + 40, 1048);
    };
    const g = c.createLinearGradient(0, 1018, 0, 1150);
    g.addColorStop(0, col(p, [10, 16, 40], 1));
    g.addColorStop(0.6, col(p, [10, 16, 40], 0.92));
    g.addColorStop(1, col(p, [10, 16, 40], 0));
    c.beginPath();
    ridge();
    c.lineTo(p.right + 40, 1150);
    c.lineTo(p.left - 40, 1150);
    c.closePath();
    c.fillStyle = g;
    c.fill();
    c.beginPath();
    ridge();
    c.strokeStyle = col(p, CHAMP, 0.3);
    c.lineWidth = 3;
    c.stroke();
    for (const [x, y, a] of [
      [174, 1060, 1],
      [198, 1057, 0.7],
      [708, 1076, 1],
      [888, 1050, 0.8],
    ] as const) {
      c.fillStyle = col(p, GOLD, a);
      c.fillRect(x, y, 9, 9);
    }
  },
};

// ——— 06 Constellation: twelve stars, lit hour by hour, join round the year ———

const STARS: ReadonlyArray<readonly [number, number]> = [
  [540, 349],
  [666, 467],
  [831, 517],
  [792, 685],
  [831, 853],
  [666, 903],
  [540, 1021],
  [414, 903],
  [249, 853],
  [288, 685],
  [249, 517],
  [414, 467],
];
const STAR_C = { x: 540, y: 685 };
/** The star chart's ring round the logo, inside the twelve stars. */
const CHART_R = 212;

/** An aurora: two ribbons waving across the top of the sky, brighter after midnight. */
function aurora(p: Paint, ft: number) {
  const { c } = p;
  const a = 0.45 * ease.out(seg(ft, [0.45, 2.5])) + 0.55 * ease.out(seg(ft, [MIDNIGHT, 7.4]));
  if (a <= 0) return;
  c.save();
  c.globalCompositeOperation = "lighter";
  for (const [y0, amp, ph, depth, rgb, k] of [
    [330, 42, 0, 160, p.accent, 0.26],
    [372, 30, 1.9, 120, CHAMP, 0.16],
  ] as const) {
    const wave = (x: number) => y0 + amp * Math.sin(x / 190 + p.t * 0.45 + ph) + 12 * Math.sin(x / 70 - p.t * 0.8 + ph);
    c.beginPath();
    c.moveTo(p.left, wave(p.left));
    for (let x = p.left; x <= p.right; x += 24) c.lineTo(x, wave(x));
    for (let x = p.right; x >= p.left; x -= 24) c.lineTo(x, wave(x) - depth - 20 * Math.sin(x / 120 + p.t * 0.3));
    c.closePath();
    const g = c.createLinearGradient(0, y0 + amp + 12, 0, y0 - amp - depth - 20);
    g.addColorStop(0, col(p, rgb, 0));
    g.addColorStop(0.12, col(p, rgb, k * a));
    g.addColorStop(0.5, col(p, rgb, 0.35 * k * a));
    g.addColorStop(1, col(p, rgb, 0));
    c.fillStyle = g;
    c.fill();
  }
  c.restore();
}

/** A shooting star from (x0, y0) to (x1, y1), `k` of the way across. */
function shootingStar(p: Paint, k: number, x0: number, y0: number, x1: number, y1: number, tail: number, width: number) {
  if (k <= 0 || k >= 1) return;
  const { c } = p;
  const hx = lerp(x0, x1, ease.out(k));
  const hy = lerp(y0, y1, ease.out(k));
  const d = Math.hypot(x1 - x0, y1 - y0);
  const tx = hx - ((x1 - x0) / d) * tail;
  const ty = hy - ((y1 - y0) / d) * tail;
  const a = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85;
  const g = c.createLinearGradient(hx, hy, tx, ty);
  g.addColorStop(0, col(p, CREAM, a));
  g.addColorStop(1, col(p, CREAM, 0));
  c.strokeStyle = g;
  c.lineWidth = width;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(hx, hy);
  c.lineTo(tx, ty);
  c.stroke();
  radial(p, hx, hy, width * 5, [
    [0, PALE, a],
    [1, PALE, 0],
  ]);
}
const STAR_LEGS = STARS.map(([x, y], i) => {
  const [nx, ny] = STARS[(i + 1) % STARS.length];
  return Math.hypot(nx - x, ny - y);
});
const STAR_LOOP = STAR_LEGS.reduce((a, b) => a + b, 0);
const HOURS = hourTimes();

const constellation: FilmStyle = {
  year: { x: STAR_C.x, y: STAR_C.y, size: 80 },
  yearOut: [6.2, 6.6],
  glow: { x: STAR_C.x, y: STAR_C.y, r: 520 },
  // stars come out on the logo's outline and are joined dot to dot, then the logo glows in
  reveal: { holder: "chart", land: 7.25, room: { size: 160, w: 270, h: 185 } },
  badge: (ft) => ({ x: STAR_C.x, y: STAR_C.y, r: BADGE_R, R: BADGE_R, shown: ft >= 6.25 ? 1 : 0, lift: 1, rot: 0, tone: "gold" }),
  back(p, ft) {
    const { c } = p;
    aurora(p, ft);
    const after = ease.out(seg(ft, [MIDNIGHT, 7.0]));
    radial(p, STAR_C.x, STAR_C.y, 330, [
      [0, GOLD, 0.24 * after],
      [0.45, GOLD, 0.06 * after],
      [1, GOLD, 0],
    ]);
    c.lineCap = "round";
    c.lineJoin = "round";
    // the lines, drawn once round the ring
    const drawn = ease.inOut(seg(ft, [1.6, 3.4]));
    if (drawn > 0) {
      let left = drawn * STAR_LOOP;
      c.beginPath();
      c.moveTo(STARS[0][0], STARS[0][1]);
      for (let i = 0; i < STARS.length && left > 0; i++) {
        const [x, y] = STARS[i];
        const [nx, ny] = STARS[(i + 1) % STARS.length];
        const k = Math.min(1, left / STAR_LEGS[i]);
        c.lineTo(lerp(x, nx, k), lerp(y, ny, k));
        left -= STAR_LEGS[i];
      }
      c.strokeStyle = col(p, CHAMP, 0.62);
      c.lineWidth = 3;
      c.stroke();
    }
    // once the logo is written: a star chart's ring round it, drawing itself, then slowly turning
    const ring = p.logo ? ease.inOut(seg(ft, [7.0, 8.0])) : 0;
    if (ring > 0) {
      c.save();
      c.translate(STAR_C.x, STAR_C.y);
      c.rotate(p.t * 0.035);
      c.strokeStyle = col(p, CHAMP, 0.5);
      c.lineWidth = 2.4;
      c.setLineDash([16, 10]);
      c.beginPath();
      c.arc(0, 0, CHART_R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ring);
      c.stroke();
      c.setLineDash([]);
      c.lineWidth = 2;
      c.beginPath();
      for (let i = 0; i < 36 * ring; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 18;
        const r1 = CHART_R + (i % 9 === 0 ? 22 : i % 3 === 0 ? 14 : 8);
        c.moveTo(Math.cos(a) * (CHART_R + 4), Math.sin(a) * (CHART_R + 4));
        c.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      }
      c.stroke();
      c.restore();
    }
    // the stars: they come out round the ring, then light hour by hour; twelve o'clock is midnight
    STARS.forEach(([x, y], i) => {
      const appear = ease.out(clamp01((ft - lerp(0.45, 2.0, i / 11)) / 0.35));
      if (appear <= 0) return;
      const at = HOURS[(i === 0 ? 12 : i) - 1];
      const lit = clamp01((ft - at) / 0.12);
      const flare = lit > 0 ? Math.max(0, 1 - (ft - at) / 0.6) : 0;
      const big = i % 2 === 0;
      const twinkle = 0.75 + 0.25 * Math.sin(p.t * 2.2 + i * 1.3);
      const r = (big ? 9.6 : 6.9) * (1 + 0.35 * lit + 0.6 * flare) * (lit > 0 ? 0.92 + 0.08 * twinkle : 1);
      if (lit > 0)
        radial(p, x, y, 40 * (1 + flare), [
          [0, GOLD, 0.45 * lit * (0.8 + 0.2 * twinkle)],
          [1, GOLD, 0],
        ]);
      c.fillStyle = lit > 0 ? col(p, mix(CREAM, p.tint(big ? GOLD : CREAM), lit), appear) : col(p, CREAM, 0.55 * appear * twinkle);
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    });
    // midnight: a shooting star across the whole sky; another, smaller, near the end
    shootingStar(p, seg(ft, [MIDNIGHT, MIDNIGHT + 0.8]), 1010, 150, 90, 560, 300, 5);
    shootingStar(p, seg(ft, [12.6, 13.2]), 760, 230, 330, 470, 185, 4);
  },
};

// ——— 07 Firework Crown: after midnight a rocket bursts into a crown round the logo ———

const CROWN = { x: 540, y: 670 };
const CROWN_BURST = 6.55;

const crown: FilmStyle = {
  year: { x: CROWN.x, y: CROWN.y, size: 88 },
  yearOut: [6.0, 6.4],
  glow: { x: CROWN.x, y: CROWN.y, r: 560 },
  // the rocket's burst throws twelve embers, which settle as the jewels of a ring round the logo, a crown on top
  reveal: { holder: "crown", land: 7.3, room: { size: 165, w: 270, h: 190 } },
  // the only film with fireworks: ruby, emerald and gold, once the crown is set
  fireworksFrom: 7.3,
  badge(ft) {
    const a = seg(ft, [CROWN_BURST, 7.7]);
    return { x: CROWN.x, y: CROWN.y, r: BADGE_R * lerp(0.86, 1, ease.out(a)), R: BADGE_R, shown: a > 0 ? 1 : 0, lift: 1, rot: 0, tone: "gold" };
  },
  back(p, ft) {
    const { c } = p;
    const { x, y } = CROWN;
    const appear = ease.out(seg(ft, [0.45, 2.2]));
    const band = ease.out(seg(ft, [7.3, 8.1]));
    if (band > 0)
      radial(p, x, y, 360, [
        [0, GOLD, 0],
        [0.78, GOLD, 0],
        [0.93, GOLD, 0.12 * band],
        [1, GOLD, 0],
      ]);
    c.beginPath();
    c.arc(x, y, 336, 0, Math.PI * 2);
    c.strokeStyle = col(p, CHAMP, 0.22 * appear + 0.25 * band);
    c.lineWidth = 3;
    c.stroke();
    // the rocket: up from below the scene, a trail behind it
    const rk = seg(ft, [5.75, CROWN_BURST]);
    if (rk > 0 && ft < CROWN_BURST + 0.35) {
      const head = lerp(1120, y, ease.out(rk));
      const fade = 1 - seg(ft, [CROWN_BURST, CROWN_BURST + 0.3]);
      const g = c.createLinearGradient(0, 1120, 0, head);
      g.addColorStop(0, col(p, GOLD, 0));
      g.addColorStop(1, col(p, GOLD, 0.85 * fade));
      c.fillStyle = g;
      c.fillRect(x - 3, head, 6, 1120 - head);
      if (ft < CROWN_BURST + 0.05)
        radial(p, x, head, 30, [
          [0, PALE, 1],
          [0.35, GOLD, 0.7],
          [1, GOLD, 0],
        ]);
    }
    // the burst: a flash that lights the crown's points (its embers are the holder's, holders.ts)
    const fl = seg(ft, [CROWN_BURST, CROWN_BURST + 0.75]);
    if (fl > 0 && fl < 1) {
      const grow = fl < 0.13 ? lerp(0.2, 1, fl / 0.13) : lerp(1, 1.6, (fl - 0.13) / 0.87);
      const a = fl < 0.13 ? fl / 0.13 : 1 - (fl - 0.13) / 0.87;
      radial(p, x, y, 180 * grow, [
        [0, PALE, 0.9 * a],
        [0.3, GOLD, 0.45 * a],
        [0.7, GOLD, 0],
      ]);
    }
    for (let i = 0; i < 16; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 8;
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      // the crown's points: dim from the start, lit by the burst
      const big = i % 2 === 0;
      const R0 = big ? 345 : 324;
      const px = x + cos * R0;
      const py = y + sin * R0;
      const dim = ease.out(clamp01((ft - (0.8 + i * 0.1)) / 0.4));
      const lit = seg(ft, [6.7 + (i % 4) * 0.04, 6.95 + (i % 4) * 0.04]);
      const size = (big ? 7.5 : 5.25) * (lit <= 0 ? 1 : lit < 0.5 ? lerp(0.3, 1.4, lit * 2) : lerp(1.4, 1, (lit - 0.5) * 2));
      if (lit > 0) {
        const tw = 0.85 + 0.15 * Math.sin(p.t * 3 + i);
        radial(p, px, py, size * 3.2, [
          [0, GOLD, 0.7 * tw],
          [1, GOLD, 0],
        ]);
        c.fillStyle = col(p, big ? GOLD : CREAM, clamp01(lit * 2));
      } else c.fillStyle = col(p, CREAM, 0.3 * dim);
      c.beginPath();
      c.arc(px, py, size, 0, Math.PI * 2);
      c.fill();
    }
  },
};

// ——— 08 Calendar Flip: 31 December 2026 flips to 1 January 2027; the logo seals it ———

const CAL = { x0: 285, w: 510, top: 418, page: 502, h: 516 };

function calendarPage(p: Paint, fill: Rgb, edge: number, label: string, year: string, ink: Rgb, lit: number) {
  const { c } = p;
  // drawn with the page's top centre at (0, 0)
  c.beginPath();
  rr(c, -CAL.w / 2, 0, CAL.w, CAL.h, [0, 0, 42, 42]);
  c.fillStyle = col(p, fill, 1);
  c.fill();
  c.strokeStyle = col(p, CHAMP, edge);
  c.lineWidth = 3;
  c.stroke();
  c.textAlign = "center";
  c.textBaseline = "alphabetic";
  c.font = `600 33px ${FONT_UI}`;
  c.letterSpacing = "8px";
  c.fillStyle = col(p, ink === DIM ? DIM : CHAMP, 1);
  c.fillText(label, 4, 174);
  c.letterSpacing = "0px";
  c.font = `600 162px ${FONT_DISPLAY}`;
  if (lit > 0) {
    c.shadowColor = col(p, GOLD, 0.6 * lit);
    c.shadowBlur = 66 * p.s;
  }
  c.fillStyle = col(p, mix(p.tint(ink), p.tint(GOLD), lit), 1);
  c.fillText(year, 0, 340);
  c.shadowBlur = 0;
}

/** Old pages drifting down like snow after midnight: where each falls from, its size, speed, sway and phase. */
const OLD_PAGES = Array.from({ length: 14 }, (_, i) => {
  const r = mulberry32(i * 1291 + 7);
  return { x: 60 + r() * 960, size: 0.55 + r() * 0.5, v: 70 + r() * 60, sway: 20 + r() * 40, ph: r() * Math.PI * 2, delay: r() * 2.4, period: 9 + r() * 5 };
});

/** The torn page's edge along the binding, from `x0` across the page: a ragged line of little teeth. */
function tornEdge(c: CanvasRenderingContext2D, x0: number, y: number, depth: number) {
  c.moveTo(x0, y);
  for (let x = x0, i = 0; x <= x0 + CAL.w; x += 17, i++) c.lineTo(x, y + (i % 2 ? depth : depth * 0.35) + ((i * 7) % 5));
  c.lineTo(x0 + CAL.w, y);
  c.closePath();
}

const calendar: FilmStyle = {
  year: null,
  yearOut: [6.55, 7.1],
  glow: { x: 540, y: 715, r: 560 },
  // a wax seal drops onto the new page's corner and presses the logo in
  reveal: { holder: "seal", land: 7.25, room: { size: 128, w: 200, h: 108 } },
  badge(ft) {
    const k = seg(ft, [6.75, 7.25]);
    const press = seg(ft, [7.25, 7.5]);
    return {
      x: 768,
      y: 970,
      r: BADGE_R * (press > 0 ? lerp(0.95, 1, ease.out(press)) : lerp(1.75, 0.95, ease.in(k))),
      R: BADGE_R,
      shown: k > 0 ? ease.out(clamp01(k / 0.3)) : 0,
      lift: 1,
      rot: rad(lerp(-16, 0, ease.out(k))),
      tone: "gold",
      drop: true,
    };
  },
  back(p, ft) {
    const { c } = p;
    const rise = ease.out(seg(ft, [0.45, 1.5]));
    const q = faded(p, rise);
    const lit = ease.out(seg(ft, [5.9, 6.7]));
    radial(p, 540, 715, 400, [
      [0, GOLD, 0.2 * lit],
      [0.45, GOLD, 0.05 * lit],
      [1, GOLD, 0],
    ]);
    // the old year's pages, drifting down like snow behind the calendar
    for (const [i, pg] of OLD_PAGES.entries()) {
      const start = MIDNIGHT + 0.5 + pg.delay;
      if (ft < start) continue;
      const k = loop(p.t, start, pg.period);
      const y = -60 + 1180 * k;
      const a = 0.75 * clamp01((ft - start) / 0.6) * (1 - seg(y, [940, 1100]));
      if (a <= 0) continue;
      c.save();
      c.translate(pg.x + pg.sway * Math.sin(p.t * 0.9 + pg.ph), y);
      c.rotate(0.5 * Math.sin(p.t * 0.7 + pg.ph + i));
      c.scale(pg.size * Math.cos(p.t * 1.3 + pg.ph), pg.size);
      c.fillStyle = col(p, [26, 35, 79], a);
      c.fillRect(-26, -32, 52, 64);
      c.fillStyle = col(p, CHAMP, a * 0.8);
      c.fillRect(-26, -32, 52, 9);
      c.fillStyle = col(p, DIM, a * 0.5);
      c.fillRect(-14, -6, 28, 5);
      c.fillRect(-10, 6, 20, 4);
      c.restore();
    }
    oval(q, 540, 1051, 225, 21, [0, 0, 0], 0.45);
    c.save();
    c.translate(0, 30 * (1 - rise));
    // underneath: the new year's first page
    c.save();
    c.translate(540, CAL.page);
    calendarPage(q, [20, 28, 66], 0.45, "1 JANUARY", "2027", CHAMP, lit);
    c.restore();
    // what the torn page leaves along the binding
    if (ft >= MIDNIGHT) {
      c.beginPath();
      tornEdge(c, CAL.x0, CAL.page, 12);
      c.fillStyle = col(q, [26, 35, 79], 1);
      c.fill();
    }
    // on top: the last page of 2026, its corner lifting as midnight nears; at midnight it tears away and flutters off
    const tear = seg(ft, [MIDNIGHT, 6.75]);
    if (tear < 1) {
      const e = ease.in(tear);
      const tease = rad(2.5) * Math.sin(Math.PI * seg(ft, [4.9, 5.45]));
      c.save();
      c.globalAlpha = 1 - seg(tear, [0.65, 1]);
      c.translate(540 + 700 * e + 40 * tear, CAL.page - 160 * Math.sin(Math.PI * Math.min(1, tear * 1.1)) + 80 * e);
      c.rotate(tease + rad(lerp(0, 34, ease.out(tear)) + 9 * Math.sin(tear * 16) * tear));
      c.scale(1 - 0.38 * Math.abs(Math.sin(tear * 10)) * tear, 1);
      calendarPage(q, [26, 35, 79], 0.35, "31 DECEMBER", "2026", DIM, 0);
      if (tear > 0) {
        c.beginPath();
        tornEdge(c, -CAL.w / 2, 0, 12);
        c.fillStyle = col(q, [255, 255, 255], 0.12);
        c.fill();
      }
      c.restore();
    }
    // the binding and its two rings
    c.beginPath();
    rr(c, CAL.x0, CAL.top, CAL.w, CAL.page - CAL.top, [42, 42, 0, 0]);
    c.fillStyle = col(q, [38, 48, 94], 1);
    c.fill();
    c.strokeStyle = col(q, CHAMP, 0.5);
    c.lineWidth = 3;
    c.stroke();
    c.fillStyle = col(q, CHAMP, 1);
    for (const x of [399, 657]) {
      c.beginPath();
      rr(c, x, 394, 24, 60, 12);
      c.fill();
    }
    c.restore();
  },
};

// ——— 09 Gift Unwrap: the bow unties at midnight, the lid lifts, the logo rises out ———

const BOX = { x0: 360, w: 360, top: 844, bottom: 1102 };

function wiggle(ft: number) {
  let a = 0;
  for (const [t0, d] of [
    [4.2, 0.6],
    [4.95, 0.5],
  ] as const) {
    const u = (ft - t0) / d;
    if (u > 0 && u < 1) a += 3 * Math.sin(Math.PI * 4 * u) * (1 - u);
  }
  return rad(a);
}

const gift: FilmStyle = {
  year: { x: 540, y: 520, size: 88 },
  yearOut: [6.0, 6.5],
  glow: { x: 540, y: 700, r: 560 },
  // the logo rises out of the open box on an ivory gift tag, its ribbon still tied into the box, and swings to rest
  reveal: { holder: "tag", land: 7.0, room: { size: 130, w: 230, h: 150 } },
  badge(ft) {
    const a = seg(ft, [6.45, 7.5]);
    const swing = ft > 7.2 ? rad(10) * Math.sin((ft - 7.2) * 4.4) * Math.exp(-(ft - 7.2) * 1.15) : 0;
    return {
      x: 540,
      y: lerp(900, 545, ease.back(a)),
      r: BADGE_R * lerp(0.5, 1, ease.out(a)),
      R: BADGE_R,
      shown: ease.out(seg(ft, [6.45, 6.75])),
      lift: 1,
      rot: swing,
      tone: "gold",
    };
  },
  back(p, ft) {
    const { c } = p;
    // the light out of the open box
    const beam = ease.out(seg(ft, [6.2, 7.0]));
    if (beam > 0) {
      const top = 850 - 570 * lerp(0.3, 1, beam);
      const g = c.createLinearGradient(0, 850, 0, top);
      g.addColorStop(0, col(p, GOLD, 0.45 * beam));
      g.addColorStop(0.6, col(p, GOLD, 0.1 * beam));
      g.addColorStop(1, col(p, GOLD, 0));
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(BOX.x0, 850);
      c.lineTo(BOX.x0 + BOX.w, 850);
      c.lineTo(840, top);
      c.lineTo(240, top);
      c.closePath();
      c.fill();
      oval(p, 540, 847, 210, 39, PALE, 0.75 * beam);
    }
  },
  front(p, ft) {
    const { c } = p;
    const q = faded(p, ease.out(seg(ft, [0.45, 1.5])));
    oval(q, 540, 1114, 240, 18, [0, 0, 0], 0.45);
    c.save();
    c.translate(540, BOX.bottom);
    c.rotate(wiggle(ft));
    c.translate(-540, -BOX.bottom);
    // the box
    const g = c.createLinearGradient(0, BOX.top, 0, BOX.bottom);
    g.addColorStop(0, col(q, [34, 45, 92], 1));
    g.addColorStop(1, col(q, [20, 28, 66], 1));
    c.fillStyle = g;
    c.fillRect(BOX.x0, BOX.top, BOX.w, BOX.bottom - BOX.top);
    c.strokeStyle = col(q, CHAMP, 0.4);
    c.lineWidth = 3;
    c.strokeRect(BOX.x0 + 1.5, BOX.top + 1.5, BOX.w - 3, BOX.bottom - BOX.top - 3);
    const inner = c.createLinearGradient(0, BOX.top, 0, BOX.top + 30);
    inner.addColorStop(0, col(q, [0, 0, 0], 0.35));
    inner.addColorStop(1, col(q, [0, 0, 0], 0));
    c.fillStyle = inner;
    c.fillRect(BOX.x0, BOX.top, BOX.w, 30);
    c.fillStyle = col(q, CHAMP, 1);
    c.fillRect(516, BOX.top, 42, BOX.bottom - BOX.top);
    // the lid lifts off and away
    const lu = ease.inOut(seg(ft, [5.9, 6.75]));
    const lv = ease.out(seg(ft, [6.75, 7.2]));
    if (lv < 1) {
      const lid = faded(q, 1 - lv);
      c.save();
      c.translate(744 + 120 * lu + 114 * lv, 850 - 180 * lu + 60 * lv);
      c.rotate(rad(18 * lu + 14 * lv));
      const lg = c.createLinearGradient(0, -72, 0, 0);
      lg.addColorStop(0, col(lid, [43, 54, 105], 1));
      lg.addColorStop(1, col(lid, [26, 35, 79], 1));
      c.beginPath();
      rr(c, -408, -72, 408, 72, 9);
      c.fillStyle = lg;
      c.fill();
      c.strokeStyle = col(lid, CHAMP, 0.5);
      c.stroke();
      c.fillStyle = col(lid, CHAMP, 1);
      c.fillRect(-228, -72, 42, 72);
      c.restore();
    }
    // the bow unties at midnight
    const bu = ease.in(seg(ft, [MIDNIGHT, 6.0]));
    if (bu < 1) {
      const bow = faded(q, 1 - bu);
      c.lineWidth = 9;
      c.strokeStyle = col(bow, CHAMP, 1);
      for (const side of [-1, 1]) {
        c.save();
        c.translate((side < 0 ? 537 : 543) + side * 42 * bu, 781 + 18 * bu);
        c.rotate(rad(side * lerp(18, 60, bu)));
        c.scale(lerp(1, 0.2, bu), lerp(1, 0.2, bu));
        c.beginPath();
        c.ellipse(side * 39, -27, 34.5, 22.5, 0, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }
      const knot = ease.in(seg(ft, [5.65, 6.0]));
      c.save();
      c.translate(540, 770.5);
      c.scale(lerp(1, 0.3, knot), lerp(1, 0.3, knot));
      c.fillStyle = col(faded(q, 1 - knot), CHAMP, 1);
      c.beginPath();
      rr(c, -18, -13.5, 36, 27, 9);
      c.fill();
      c.restore();
    }
    c.restore();
  },
};

// ——— 10 Moon Arch: the year in an arched window; the logo rises there like the moon ———

const WIN = { x0: 270, x1: 810, top: 310, bottom: 1090 };
const MOON_STARS = Array.from({ length: 14 }, (_, i) => {
  const r = mulberry32(i * 977 + 31);
  return [300 + r() * 480, 330 + r() * 720, r() < 0.3 ? 3 : 2, r() * Math.PI * 2] as const;
});
/** The water in the window's foot, which the moon rises out of. */
const WATER = 962;
const moonWindow = (c: CanvasRenderingContext2D) => arch(c, WIN.x0, WIN.x1, WIN.top, WIN.bottom);
/** The window above the water: the moon is never drawn below it. */
const moonSky = (c: CanvasRenderingContext2D) => {
  arch(c, WIN.x0, WIN.x1, WIN.top, WATER);
  c.closePath();
};
/** Until midnight, two banks of cloud across the window; at midnight they part. */
const CLOUD_BANKS: ReadonlyArray<readonly [number, number, number]> = [
  // y, half-width, how far apart they start
  [560, 230, 90],
  [720, 260, 140],
];

const moon: FilmStyle = {
  year: { x: 540, y: 580, size: 88 },
  yearOut: [6.0, 6.5],
  glow: { x: 540, y: 640, r: 560 },
  // the moon rises out of the water in the window and waxes to full, the logo on its face
  reveal: { holder: "moon", land: 6.9, room: { size: 130, w: 165, h: 160 } },
  badge(ft) {
    const a = seg(ft, [6.2, 8.0]);
    return {
      x: 540,
      y: lerp(1080, 580, 1 - Math.pow(1 - a, 2.4)),
      r: BADGE_R,
      R: BADGE_R,
      shown: a > 0 ? 1 : 0,
      lift: 1,
      rot: 0,
      tone: "cream",
      clip: moonSky,
    };
  },
  back(p, ft) {
    const { c } = p;
    const q = faded(p, ease.out(seg(ft, [0.45, 1.6])));
    const pose = moon.badge(ft);
    const risen = p.logo ? pose.shown * ease.out(seg(ft, [6.4, 8.0])) : 0;
    radial(p, 540, 590, 520, [
      [0, CREAM, 0.07 * risen],
      [1, CREAM, 0],
    ]);
    // the glass: a lighter night, a few stars, clouds
    c.save();
    c.beginPath();
    moonWindow(c);
    c.closePath();
    c.clip();
    const g = c.createLinearGradient(0, WIN.top, 0, WIN.bottom);
    g.addColorStop(0, col(q, [34, 48, 106], 1));
    g.addColorStop(0.55, col(q, [23, 32, 83], 1));
    g.addColorStop(1, col(q, [17, 26, 68], 1));
    c.fillStyle = g;
    c.fillRect(WIN.x0, WIN.top, WIN.x1 - WIN.x0, WIN.bottom - WIN.top);
    MOON_STARS.forEach(([x, y, r, ph]) => {
      if (y > WATER - 10) return;
      c.fillStyle = col(q, CREAM, 0.45 + 0.4 * Math.sin(p.t * 1.8 + ph));
      c.fillRect(x - r / 2, y - r / 2, r, r);
    });
    // midnight: the banks of cloud drift apart
    const part = ease.inOut(seg(ft, [MIDNIGHT, 6.9]));
    for (const [y, w, gap] of CLOUD_BANKS) {
      for (const side of [-1, 1]) {
        const x = 540 + side * (gap + w * 0.55 + 330 * part);
        oval(q, x, y, w, 48, PALE, 0.16 * (1 - 0.5 * part));
        oval(q, x - side * 60, y + 26, w * 0.7, 30, PALE, 0.1 * (1 - 0.5 * part));
      }
    }
    // then thin clouds drift past
    const drift = ease.out(seg(ft, [7.4, 8.6]));
    for (const [period, delay, y, w, a] of [
      [9, 3, 691, 390, 0.2],
      [12, 8, 835, 480, 0.16],
    ] as const) {
      const k = loop(p.t, -delay, period);
      oval(q, lerp(WIN.x0 - w / 2, WIN.x1 + w / 2, k), y, w / 2, 33, DIM, a * drift);
    }
    // the water: darker, a fine line at its edge, ripples, and the moon's light shimmering in it
    const water = c.createLinearGradient(0, WATER, 0, WIN.bottom);
    water.addColorStop(0, col(q, [12, 20, 56], 1));
    water.addColorStop(1, col(q, [8, 14, 40], 1));
    c.fillStyle = water;
    c.fillRect(WIN.x0, WATER, WIN.x1 - WIN.x0, WIN.bottom - WATER);
    c.fillStyle = col(q, CHAMP, 0.3);
    c.fillRect(WIN.x0, WATER - 1, WIN.x1 - WIN.x0, 2);
    c.lineCap = "round";
    for (let j = 0; j < 9; j++) {
      const y = WATER + 10 + j * 13;
      const shift = ((j * 53 + p.t * (8 + j)) % 300) - 150;
      c.strokeStyle = col(q, CREAM, 0.07);
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(WIN.x0 + 40 + ((shift + 300) % 300), y);
      c.lineTo(WIN.x0 + 110 + ((shift + 300) % 300), y);
      c.moveTo(WIN.x1 - 160 - ((shift + 300) % 300) * 0.6, y + 5);
      c.lineTo(WIN.x1 - 100 - ((shift + 300) % 300) * 0.6, y + 5);
      c.stroke();
      if (risen > 0) {
        const w = (46 + j * 9) * (0.6 + 0.4 * Math.sin(p.t * 2.1 + j * 1.3));
        const sway = 6 * Math.sin(p.t * 1.4 + j);
        c.strokeStyle = col(q, PALE, risen * 0.62 * (1 - j / 11));
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(540 - w / 2 + sway, y);
        c.lineTo(540 + w / 2 + sway, y);
        c.stroke();
      }
    }
    c.restore();
    // the frame
    c.lineWidth = 3;
    c.strokeStyle = col(q, CHAMP, 0.3);
    c.beginPath();
    arch(c, WIN.x0 - 24, WIN.x1 + 24, WIN.top - 24, WIN.bottom);
    c.stroke();
    c.lineWidth = 4.5;
    c.strokeStyle = col(q, CHAMP, 1);
    c.beginPath();
    moonWindow(c);
    c.stroke();
    c.fillStyle = col(q, CHAMP, 1);
    c.fillRect(WIN.x0 - 36, WIN.bottom - 2, WIN.x1 - WIN.x0 + 72, 4.5);
  },
};

/** The styles other than the mandala, which the renderer draws itself. */
export const FILM_STYLE_SCENES: Partial<Record<FilmStyleId, FilmStyle>> = {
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
