/**
 * The business film styles (the user's request, 9 Dec 2026): nine more centrepieces
 * for the Midnight film, besides its own clockwork mandala. Each keeps the film's
 * order and its clock (timeline.ts): the scene draws itself, "2026" shows, the 6 rolls
 * over to a 7 at midnight, then the business's logo takes the year's place (a badge,
 * drawn by the renderer at the pose a style gives it), and the name, the wish and the
 * sign-off follow exactly as in the mandala film.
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

/** A business's logo takes the year's place once midnight has struck. */
export const LOGO_IN: Span = [6.9, 7.9];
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
}

export type BadgeTone = "gold" | "cream" | "warm";

/**
 * The spark signature (the user's choice, 9 Dec 2026), the way a business's logo arrives:
 * 1. The year breaks into sparks.
 * 2. The sparks fly to points on the logo's own edges and trace it in light.
 * 3. The logo lands on a plate shaped to fit it (plate.ts).
 * 4. The rim lights, and one sweep of light crosses it.
 * The renderer draws it. A style says when, from where, and how much room the plate has.
 */
export interface Signature {
  /** When the year breaks into sparks. */
  from: number;
  /** When the sparks have reached the logo's edges, and the plate starts to fill from its centre. */
  land: number;
  /** Where the sparks come from, if not the style's year: the calendar's own page. */
  origin?: { x: number; y: number; size: number };
  /** The plate's room at the badge's place, at rest. */
  room: PlateRoom;
}

/** The mandala's signature: from the 2027 at the dial's heart, the plate within the hour ticks. */
export const MANDALA_SIGN: Signature = { from: 6.6, land: 7.45, room: { size: 190, w: 290, h: 205 } };

/** Where the badge is, and how far in, at a moment of the film. */
export interface BadgePose {
  x: number;
  y: number;
  /** Its radius now, in frame units. */
  r: number;
  /** The radius it settles at (the outward ring starts from it). */
  R: number;
  /** How far it has appeared. The maker's stage uses it; in the film the spark signature times the plate. */
  shown: number;
  /** The logo's own lift inside the disc. */
  lift: number;
  rot: number;
  /** The one outward ring's progress (0 to 1) on the maker's stage; -1 for no ring at all. In the film the signature times it. */
  pulse: number;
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
  /** Where midnight's ring of light breaks from, and its first radius. */
  chime: { x: number; y: number; r: number };
  /** The warmth on the sky behind the scene. */
  glow: { x: number; y: number; r: number };
  badge(ft: number): BadgePose;
  /** How the logo is written in sparks, and the room its plate has. */
  sign: Signature;
  back(p: Paint, ft: number): void;
  front?(p: Paint, ft: number): void;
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

/** A four-point star, `size` across. */
function star4(p: Paint, x: number, y: number, size: number, rot: number, rgb: Rgb, a: number) {
  if (size <= 0 || a <= 0) return;
  const { c } = p;
  const k = size / 40;
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(k, k);
  c.translate(-20, -20);
  c.beginPath();
  c.moveTo(20, 0);
  c.lineTo(23, 17);
  c.lineTo(40, 20);
  c.lineTo(23, 23);
  c.lineTo(20, 40);
  c.lineTo(17, 23);
  c.lineTo(0, 20);
  c.lineTo(17, 17);
  c.closePath();
  c.shadowColor = col(p, GOLD, 0.9 * a);
  c.shadowBlur = 18 * p.s;
  c.fillStyle = col(p, rgb, a);
  c.fill();
  c.restore();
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
    pulse: seg(ft, [span[0] + 0.25, span[0] + 1.5]),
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

const toast: FilmStyle = {
  year: { x: 540, y: 430, size: 88 },
  yearOut: [6.55, 7.1],
  chime: { x: 540, y: 686, r: 30 },
  glow: { x: 540, y: 600, r: 560 },
  sign: { from: 6.6, land: 7.45, room: { size: 165, w: 300, h: 190 } },
  badge: (ft) => scaleIn(540, 430, ft, LOGO_IN),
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
    flute(q, 399 - off, rad(deg), false, 0, lit);
    flute(q, 681 + off, rad(deg), true, 0.5, lit);
    // the clink: a flash, a ring, bubbles lifting off it
    const fl = seg(ft, [5.58, 6.25]);
    if (fl > 0 && fl < 1) star4(p, 540, 686, 120 * (fl < 0.2 ? 1.25 * ease.out(fl / 0.2) : 1.25 * (1 - ease.inOut((fl - 0.2) / 0.8))), rad(45 * fl), GOLD, 1);
    const ring = seg(ft, [MIDNIGHT, 6.6]);
    if (ring > 0 && ring < 1) {
      c.strokeStyle = col(p, GOLD, 0.8 * (1 - ring));
      c.lineWidth = 4.5;
      c.beginPath();
      c.arc(540, 686, lerp(14, 170, ease.out(ring)), 0, Math.PI * 2);
      c.stroke();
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

const doors: FilmStyle = {
  year: { x: 540, y: 730, size: 88 },
  yearOut: [6.0, 6.45],
  yearOnTop: true,
  yearInk: (ft) => ease.inOut(seg(ft, [6.55, 7.3])),
  chime: { x: 540, y: 730, r: 240 },
  glow: { x: 540, y: 712, r: 560 },
  sign: { from: 6.05, land: 7.3, room: { size: 165, w: 212, h: 240 } },
  badge: (ft) => scaleIn(540, 730, ft, LOGO_IN, "cream"),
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
const windowAt = (turn: number) => lerp(3.5, MIDNIGHT, (turn - 1) / 6);

const windows: FilmStyle = {
  year: { x: 540, y: 334, size: 88 },
  yearOut: [6.55, 7.1],
  chime: { x: 540, y: 334, r: 70 },
  glow: { x: 540, y: 420, r: 520 },
  sign: { from: 6.6, land: 7.45, room: { size: 160, w: 300, h: 180 } },
  badge: (ft) => scaleIn(540, 334, ft, LOGO_IN),
  back(p, ft) {
    const { c } = p;
    const rise = ease.out(seg(ft, [0.45, 1.6]));
    const q = faded(p, rise);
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
        const on = turn ? clamp01((ft - windowAt(turn)) / 0.12) : 0;
        c.fillStyle = col(q, turn ? [38, 48, 94] : [29, 37, 80], 1);
        c.fillRect(x, y, 42, 36);
        if (on > 0) lit.push([x, y, on]);
      });
    }
    // the lit windows in one glowing pass; at midnight, all of them flare
    const flare = 1 - seg(ft, [MIDNIGHT, 6.3]);
    c.shadowColor = col(q, GOLD, 0.55 + 0.35 * flare * (ft >= MIDNIGHT ? 1 : 0));
    c.shadowBlur = (12 + (ft >= MIDNIGHT ? 22 * flare : 0)) * p.s;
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
  chime: { x: 540, y: 670, r: 120 },
  glow: { x: 540, y: 660, r: 560 },
  sign: { from: 6.45, land: 7.45, room: { size: 160, w: 280, h: 200 } },
  badge(ft) {
    const a = seg(ft, [6.7, 8.0]);
    const bob = -8 * Math.sin((ft - 8.0) * 1.3) * seg(ft, [8.0, 8.7]);
    return {
      x: 540,
      y: lerp(1000, 670, ease.back(a)) + bob,
      r: BADGE_R * lerp(0.85, 1, ease.out(a)),
      R: BADGE_R,
      shown: ease.out(seg(ft, [6.7, 7.2])),
      lift: 1,
      rot: 0,
      pulse: seg(ft, [7.8, 9.0]),
      tone: "warm",
    };
  },
  back(p, ft) {
    const { c } = p;
    const warm = ease.out(seg(ft, [MIDNIGHT, 7.0]));
    radial(p, 540, 660, 380, [
      [0, LANTERN_GLOW, 0.3 * warm],
      [0.45, LANTERN_GLOW, 0.08 * warm],
      [1, LANTERN_GLOW, 0],
    ]);
    const q = faded(p, ease.out(seg(ft, [0.45, 1.8])));
    c.save();
    c.beginPath();
    c.rect(p.left, 0, p.right - p.left, LANTERN_FROM - 8);
    c.clip();
    LANTERNS.forEach(([left, w, path, period, phase, dim], i) => {
      const k = loop(p.t, -phase, period);
      const dx = path === 0 ? (k < 0.5 ? lerp(0, 36, k * 2) : lerp(36, -12, (k - 0.5) * 2)) : k < 0.5 ? lerp(0, -30, k * 2) : lerp(-30, 18, (k - 0.5) * 2);
      const a = (k < 0.08 ? k / 0.08 : lerp(1, 0.15, (k - 0.08) / 0.92)) * (1 - seg(k, [0.86, 1]));
      lantern(q, left * 3 + w * 1.5 + dx, LANTERN_FROM - 1020 * k, w * 3, a * (0.9 + 0.1 * Math.sin(p.t * 6 + i * 1.7)) * (dim ? 0.82 : 1));
    });
    // midnight lets a whole flight of them go
    MIDNIGHT_LANTERNS.forEach(([x, w], i) => {
      const start = MIDNIGHT + i * 0.22;
      const k = seg(ft, [start, start + 7.5]);
      if (k <= 0 || k >= 1) return;
      lantern(p, x + 24 * Math.sin(k * 5 + i), LANTERN_FROM - 980 * k, w, clamp01(k / 0.06) * (1 - seg(k, [0.7, 1])) * (0.9 + 0.1 * Math.sin(p.t * 6 + i)));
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
const SPOKES: ReadonlyArray<readonly [number, number, number, number]> = [
  [666, 467, 615, 555],
  [792, 685, 690, 685],
  [666, 903, 615, 815],
  [414, 903, 465, 815],
  [288, 685, 390, 685],
  [414, 467, 465, 555],
];
const STAR_C = { x: 540, y: 685 };
const STAR_LEGS = STARS.map(([x, y], i) => {
  const [nx, ny] = STARS[(i + 1) % STARS.length];
  return Math.hypot(nx - x, ny - y);
});
const STAR_LOOP = STAR_LEGS.reduce((a, b) => a + b, 0);
const HOURS = hourTimes();

const constellation: FilmStyle = {
  year: { x: STAR_C.x, y: STAR_C.y, size: 80 },
  yearOut: [6.55, 7.1],
  chime: { x: STAR_C.x, y: STAR_C.y, r: 150 },
  glow: { x: STAR_C.x, y: STAR_C.y, r: 520 },
  sign: { from: 6.6, land: 7.45, room: { size: 170, w: 300, h: 200 } },
  badge: (ft) => scaleIn(STAR_C.x, STAR_C.y, ft, LOGO_IN),
  back(p, ft) {
    const { c } = p;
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
    // at midnight: spokes in towards the year, and a ring round it
    const spokes = ease.out(seg(ft, [MIDNIGHT, 6.3]));
    if (spokes > 0) {
      c.beginPath();
      for (const [x, y, ix, iy] of SPOKES) {
        c.moveTo(x, y);
        c.lineTo(lerp(x, ix, spokes), lerp(y, iy, spokes));
      }
      c.strokeStyle = col(p, CHAMP, 0.42);
      c.lineWidth = 2.7;
      c.stroke();
    }
    const ring = ease.inOut(seg(ft, [5.75, 6.6]));
    if (ring > 0) {
      c.beginPath();
      c.arc(STAR_C.x, STAR_C.y, 150, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ring);
      c.strokeStyle = col(p, CHAMP, 0.55);
      c.lineWidth = 3;
      c.stroke();
    }
    // the stars: they come out round the ring, then light hour by hour; twelve o'clock is midnight
    STARS.forEach(([x, y], i) => {
      const appear = ease.out(clamp01((ft - lerp(0.45, 2.0, i / 11)) / 0.35));
      if (appear <= 0) return;
      const at = HOURS[(i === 0 ? 12 : i) - 1];
      const lit = clamp01((ft - at) / 0.12);
      const flare = lit > 0 ? Math.max(0, 1 - (ft - at) / 0.6) : 0;
      const big = i % 2 === 0;
      const r = (big ? 9.6 : 6.9) * (1 + 0.35 * lit + 0.6 * flare);
      if (lit > 0)
        radial(p, x, y, 40 * (1 + flare), [
          [0, GOLD, 0.45 * lit],
          [1, GOLD, 0],
        ]);
      const twinkle = 0.75 + 0.25 * Math.sin(p.t * 2.2 + i * 1.3);
      c.fillStyle = lit > 0 ? col(p, mix(CREAM, p.tint(big ? GOLD : CREAM), lit), appear) : col(p, CREAM, 0.55 * appear * twinkle);
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    });
    // a cross of light on the top and bottom stars
    const cross = ease.out(seg(ft, [5.7, 6.3]));
    if (cross > 0) {
      c.beginPath();
      for (const [x, y] of [STARS[0], STARS[6]]) {
        c.moveTo(x, y - 27);
        c.lineTo(x, y + 27);
        c.moveTo(x - 27, y);
        c.lineTo(x + 27, y);
      }
      c.strokeStyle = col(p, GOLD, 0.8 * cross);
      c.lineWidth = 3;
      c.stroke();
    }
    // a shooting star or two while the words settle
    for (const t0 of [9.0, 12.6]) {
      const k = seg(ft, [t0, t0 + 0.6]);
      if (k <= 0 || k >= 1) continue;
      const hx = 750 - 450 * k;
      const hy = 250 + 240 * k;
      const g = c.createLinearGradient(hx, hy, hx + 185, hy - 99);
      g.addColorStop(0, col(p, CREAM, k < 0.2 ? k / 0.2 : 1 - (k - 0.2) / 0.8));
      g.addColorStop(1, col(p, CREAM, 0));
      c.strokeStyle = g;
      c.lineWidth = 4.5;
      c.beginPath();
      c.moveTo(hx, hy);
      c.lineTo(hx + 185, hy - 99);
      c.stroke();
    }
  },
};

// ——— 07 Firework Crown: after midnight a rocket bursts into a crown round the logo ———

const CROWN = { x: 540, y: 670 };
const CROWN_BURST = 6.55;

const crown: FilmStyle = {
  year: { x: CROWN.x, y: CROWN.y, size: 88 },
  yearOut: [6.0, 6.4],
  chime: { x: CROWN.x, y: CROWN.y, r: 120 },
  glow: { x: CROWN.x, y: CROWN.y, r: 560 },
  sign: { from: 6.05, land: 7.1, room: { size: 175, w: 280, h: 200 } },
  badge: (ft) => scaleIn(CROWN.x, CROWN.y, ft, [6.6, 7.5]),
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
    // the burst: a flash, sixteen streaks out to the crown's points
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
    const u = seg(ft, [CROWN_BURST + 0.03, CROWN_BURST + 0.9]);
    const streak = 1 - seg(ft, [7.25, 7.6]);
    c.lineCap = "round";
    for (let i = 0; i < 16; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 8;
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      if (u > 0 && streak > 0) {
        const r = 336 * ease.out(u);
        const len = 84 * (u < 0.7 ? lerp(0.2, 1, u / 0.7) : lerp(1, 0.4, (u - 0.7) / 0.3));
        const g = c.createLinearGradient(x + cos * (r - len), y + sin * (r - len), x + cos * r, y + sin * r);
        g.addColorStop(0, col(p, GOLD, 0));
        g.addColorStop(1, col(p, GOLD, streak));
        c.strokeStyle = g;
        c.lineWidth = 6;
        c.beginPath();
        c.moveTo(x + cos * Math.max(0, r - len), y + sin * Math.max(0, r - len));
        c.lineTo(x + cos * r, y + sin * r);
        c.stroke();
      }
      // the crown's points: dim from the start, lit by the burst
      const big = i % 2 === 0;
      const R0 = big ? 345 : 324;
      const px = x + cos * R0;
      const py = y + sin * R0;
      const dim = ease.out(clamp01((ft - (0.8 + i * 0.1)) / 0.4));
      const lit = seg(ft, [7.2 + (i % 4) * 0.03, 7.45 + (i % 4) * 0.03]);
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

const calendar: FilmStyle = {
  year: null,
  yearOut: [6.55, 7.1],
  chime: { x: 540, y: 760, r: 260 },
  glow: { x: 540, y: 715, r: 560 },
  // the sparks lift off the new page's 2027 (its baseline at y 842, 162 px)
  sign: { from: 6.45, land: 7.35, origin: { x: 540, y: 787, size: 162 }, room: { size: 128, w: 200, h: 108 } },
  badge(ft) {
    const k = seg(ft, [6.9, 7.6]);
    const first = ease.inOut(clamp01(k / 0.6));
    const settle = ease.out(clamp01((k - 0.6) / 0.4));
    return {
      x: 768,
      y: 970,
      r: BADGE_R * (k < 0.6 ? lerp(1.7, 0.94, first) : lerp(0.94, 1, settle)),
      R: BADGE_R,
      shown: k > 0 ? ease.out(clamp01(k / 0.6)) : 0,
      lift: 1,
      rot: rad(k < 0.6 ? lerp(-14, -4, first) : lerp(-4, 0, settle)),
      pulse: seg(ft, [7.3, 8.1]),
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
    oval(q, 540, 1051, 225, 21, [0, 0, 0], 0.45);
    c.save();
    c.translate(0, 30 * (1 - rise));
    // underneath: the new year's first page
    c.save();
    c.translate(540, CAL.page);
    calendarPage(q, [20, 28, 66], 0.45, "1 JANUARY", "2027", CHAMP, lit);
    c.restore();
    // on top: the last page of 2026, lifting a little as midnight nears, then flipping up and over
    const tease = 10 * ease.out(seg(ft, [4.9, 5.2])) - 4 * ease.inOut(seg(ft, [5.2, 5.4]));
    const phi = rad(lerp(tease, 178, ease.inOut(seg(ft, [MIDNIGHT, 6.3]))));
    if (Math.cos(phi) > 0.01) {
      c.save();
      c.translate(540, CAL.page);
      c.scale(1 + 0.1 * Math.sin(phi), Math.cos(phi));
      calendarPage(q, [26, 35, 79], 0.35, "31 DECEMBER", "2026", DIM, 0);
      if (phi > 0) {
        c.fillStyle = col(q, [255, 255, 255], 0.08 * Math.sin(phi));
        c.beginPath();
        rr(c, -CAL.w / 2, 0, CAL.w, CAL.h, [0, 0, 42, 42]);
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
    // sparkles as the new page lights
    const k = seg(ft, [6.2, 7.2]);
    if (k > 0 && k < 1) {
      const size = k < 0.36 ? ease.out(k / 0.36) : 1 - ease.in((k - 0.36) / 0.64);
      for (const [x, y, w, rgb] of [
        [216, 490, 48, GOLD],
        [858, 484, 36, CREAM],
        [213, 853, 30, GOLD],
      ] as const)
        star4(p, x, y, w * size, rad(60 * k), rgb, 1);
    }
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
  chime: { x: 540, y: 520, r: 110 },
  glow: { x: 540, y: 700, r: 560 },
  sign: { from: 6.05, land: 7.3, room: { size: 160, w: 290, h: 190 } },
  badge(ft) {
    const a = seg(ft, [6.5, 7.6]);
    return {
      x: 540,
      y: lerp(880, 520, ease.back(a)),
      r: BADGE_R * lerp(0.5, 1, ease.out(a)),
      R: BADGE_R,
      shown: ease.out(seg(ft, [6.5, 6.8])),
      lift: 1,
      rot: 0,
      pulse: seg(ft, [7.5, 8.7]),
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
    // glitter lifting out of it
    for (const [dx0, size, rgb, drift, period, delay] of [
      [-30, 3, GOLD, -18, 2.4, 0.4],
      [-12, 2.5, CREAM, -6, 2.1, 1.2],
      [6, 3, GOLD, 8, 2.6, 1.9],
      [24, 2.5, CHAMP, 20, 2.2, 0.8],
      [40, 2, CREAM, 26, 2.5, 1.5],
      [-44, 2, CHAMP, -26, 2.3, 2.0],
    ] as const) {
      const start = 6.6 + delay * 0.5;
      if (ft < start) continue;
      const k = loop(p.t, start, period);
      c.fillStyle = col(p, rgb, k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85);
      c.beginPath();
      c.arc(540 + dx0 * 3 + drift * 3 * k, 838 - 360 * k, size * 1.5, 0, Math.PI * 2);
      c.fill();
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
const moonWindow = (c: CanvasRenderingContext2D) => arch(c, WIN.x0, WIN.x1, WIN.top, WIN.bottom);

const moon: FilmStyle = {
  year: { x: 540, y: 580, size: 88 },
  yearOut: [6.0, 6.5],
  chime: { x: 540, y: 580, r: 150 },
  glow: { x: 540, y: 640, r: 560 },
  sign: { from: 6.05, land: 7.6, room: { size: 170, w: 225, h: 210 } },
  badge(ft) {
    const a = seg(ft, [6.3, 8.1]);
    const bob = -6 * Math.sin((ft - 8.1) * 1.2) * seg(ft, [8.1, 8.8]);
    return {
      x: 540,
      y: lerp(1210, 580, 1 - Math.pow(1 - a, 2.4)) + bob,
      r: BADGE_R,
      R: BADGE_R,
      shown: a > 0 ? 1 : 0,
      lift: 1,
      rot: 0,
      pulse: -1,
      tone: "cream",
      clip: moonWindow,
    };
  },
  back(p, ft) {
    const { c } = p;
    const q = faded(p, ease.out(seg(ft, [0.45, 1.6])));
    const night = ease.out(seg(ft, [6.3, 7.8]));
    radial(p, 540, 590, 520, [
      [0, CREAM, 0.07 * night],
      [1, CREAM, 0],
    ]);
    // the glass: a lighter night, a few stars, clouds drifting across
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
      c.fillStyle = col(q, CREAM, 0.45 + 0.4 * Math.sin(p.t * 1.8 + ph));
      c.fillRect(x - r / 2, y - r / 2, r, r);
    });
    if (p.logo) {
      const pose = moon.badge(ft);
      if (pose.shown > 0)
        radial(q, pose.x, pose.y, 300, [
          [0, CREAM, 0.32],
          [0.38, CREAM, 0.1],
          [0.68, CREAM, 0],
        ]);
    }
    for (const [period, delay, y, w, a] of [
      [9, 3, 691, 390, 0.2],
      [12, 8, 835, 480, 0.16],
    ] as const) {
      const k = loop(p.t, -delay, period);
      oval(q, lerp(WIN.x0 - w / 2, WIN.x1 + w / 2, k), y, w / 2, 33, DIM, a);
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
  front(p, ft) {
    const { c } = p;
    const q = faded(p, ease.out(seg(ft, [0.45, 1.6])));
    // the transom and the mullion below it, which the moon rises behind
    c.fillStyle = col(q, [12, 18, 48], 1);
    c.fillRect(WIN.x0, 877, WIN.x1 - WIN.x0, 9);
    c.fillRect(534, 886, 9, WIN.bottom - 886);
    c.fillStyle = col(q, CHAMP, 0.35);
    c.fillRect(WIN.x0, 877, WIN.x1 - WIN.x0, 3);
    c.fillStyle = col(q, CHAMP, 0.25);
    c.fillRect(534, 886, 3, WIN.bottom - 886);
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
