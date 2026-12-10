/**
 * What a business's logo arrives in (the user's choice, 10 Dec 2026). Each film sets the logo
 * in something from its own world, where before every style shared one spark signature:
 * - medallion: the mandala's heart, a burnished plate with engraved ticks;
 * - bubble: a glass bubble lifting out of the toast;
 * - doorway: the doorway's light itself, a silhouette first, then lit from the front;
 * - neon: a rooftop sign whose cyan and magenta tubes trace themselves, then flicker on;
 * - lantern: a great paper lantern, the logo glowing through its paper;
 * - chart: the logo's own constellation, joined dot to dot, then a plate in starlight;
 * - crown: twelve embers settling as jewels round a ring, with a crown on top;
 * - seal: a wax seal pressed onto the calendar's new page;
 * - tag: an ivory gift tag hanging on a ribbon from the box;
 * - moon: the moon's face, waxing from a crescent to full.
 *
 * Everything is drawn in frame units about the plate's centre: the renderer sets the
 * transform (the pose's place, turn and scale). It is pure in time: `ft` (the film's clock)
 * times the arrival, and `t` only the loops that keep going on the held last frame (the
 * sheen, a breathing glow, the turning ticks, a flame's flicker).
 */
import type { LogoArt } from "../greeting/logo.ts";
import { STAGE_T, clamp01, seg, type Rgb } from "./timeline.ts";
import { RIM, platePerimeter, platePoint, plateReach, tracePlate, type Plate } from "./plate.ts";
import type { FilmPalette } from "./palettes.ts";
import type { BadgePose, Holder } from "./styles.ts";

export interface HolderScene {
  c: CanvasRenderingContext2D;
  holder: Holder;
  /** Canvas pixels per unit of the transform, for shadows (which the transform doesn't scale). */
  px: number;
  art: LogoArt;
  plate: Plate;
  pose: BadgePose;
  pal: FilmPalette;
  /** The style's palette on a colour: its night-blue solids become the style's own. */
  tint: (rgb: Rgb) => Rgb;
  /** Free-running seconds, and the film's clock. */
  t: number;
  ft: number;
  /** When the logo has arrived (Reveal.land). */
  land: number;
  /** The maker's stage: everything at rest. */
  stage: boolean;
  /** Where a fixed point of the frame is, in the plate's own units (the box's top, the tower's). */
  local: (x: number, y: number) => readonly [number, number];
}

/** How far the plate has come in, beat by beat (each 0 to 1). */
interface Beat {
  /** The plate's ground. */
  fill: number;
  /** The logo on it. */
  resolve: number;
  /** The engraved ticks, lit in one sweep (the medallion). */
  ticks: number;
  /** A sweep of light across it; outside 0 to 1, none. */
  sheen: number;
}

const ease = {
  out: (x: number) => 1 - Math.pow(1 - x, 3),
  inOut: (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
  back: (x: number) => 1 + 2.1 * Math.pow(x - 1, 3) + 1.1 * Math.pow(x - 1, 2),
};
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const rgba = ([r, g, b]: Rgb, a: number) => `rgba(${r},${g},${b},${a < 0 ? 0 : a > 1 ? 1 : a})`;
const mix = (a: Rgb, b: Rgb, k: number): Rgb => [Math.round(lerp(a[0], b[0], k)), Math.round(lerp(a[1], b[1], k)), Math.round(lerp(a[2], b[2], k))];
const WHITE: Rgb = [255, 255, 255];
const IVORY: Rgb = [250, 245, 233];
const IVORY_DEEP: Rgb = [234, 223, 201];
/** A dark against the light (a silhouette, a hole, a lantern's cap): night blue, which the palette recolours. */
const NIGHT: Rgb = [26, 20, 46];
/** The moon window's glass, for the shadow that waxes off the moon. */
const GLASS: Rgb = [23, 32, 83];

/** Draw the holder: what is behind the logo, the plate and the logo, then what is in front. */
export function drawHolder(h: HolderScene) {
  const beat = beatOf(h);
  switch (h.holder) {
    case "medallion":
      halo(h, h.pal.glow, beat.fill);
      plateFace(h, beat, "hard");
      burnished(h, beat.fill, h.pal.glow);
      ticks(h, beat);
      hairline(h, beat.fill, h.pal.line);
      return;
    case "bubble":
      bubble(h, beat);
      return;
    case "doorway":
      doorway(h);
      return;
    case "neon":
      neon(h);
      return;
    case "lantern":
      lantern(h, beat);
      return;
    case "chart":
      chart(h, beat);
      return;
    case "crown":
      crown(h, beat);
      return;
    case "seal":
      seal(h, beat);
      return;
    case "tag":
      tag(h, beat);
      return;
    case "moon":
      moon(h, beat);
      return;
  }
}

/** The beats every holder shares; the ones with their own timing work them out themselves. */
function beatOf(h: HolderScene): Beat {
  const { ft, land: L, t, pose } = h;
  // the sheen crosses once as the logo is in, then every 6 s on the held last frame
  const sheen = (from: number) => (t < from ? -1 : ((t - from) % 6) / 0.7);
  if (h.stage) return { fill: pose.shown, resolve: pose.shown, ticks: 1, sheen: h.holder === "medallion" || h.holder === "crown" ? sheen(STAGE_T.year[1] + 0.3) : -1 };
  switch (h.holder) {
    case "medallion":
      return { fill: ease.out(seg(ft, [L, L + 0.45])), resolve: ease.out(seg(ft, [L + 0.1, L + 0.55])), ticks: seg(ft, [L + 0.25, L + 0.9]), sheen: sheen(L + 0.7) };
    case "crown":
    case "chart":
      return { fill: ease.out(seg(ft, [L, L + 0.45])), resolve: ease.out(seg(ft, [L + 0.1, L + 0.6])), ticks: 0, sheen: h.holder === "crown" ? sheen(L + 0.8) : -1 };
    case "bubble":
      return { fill: ease.out(seg(ft, [L - 0.1, L + 0.6])), resolve: 1, ticks: 0, sheen: -1 };
    case "seal":
      return { fill: pose.shown, resolve: ease.out(seg(ft, [L - 0.05, L + 0.35])), ticks: 0, sheen: -1 };
    default:
      return { fill: pose.shown, resolve: ease.out(seg(ft, [L, L + 0.6])), ticks: 0, sheen: -1 };
  }
}

// ——— The plate and its rims ———

function shape(h: HolderScene, grow = 0) {
  h.c.beginPath();
  tracePlate(h.c, h.plate, grow);
}

/** The glow the plate sits in, shaped like it, breathing. */
function halo(h: HolderScene, tone: Rgb, a: number) {
  if (a <= 0) return;
  const { c, plate, t } = h;
  const u = plate.unit;
  const breathe = 0.85 + 0.15 * Math.sin(t * 1.3);
  c.save();
  c.globalCompositeOperation = "lighter";
  c.scale(plate.hw + 0.9 * u, plate.hh + 0.9 * u);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0.3, rgba(tone, 0.34 * a * breathe));
  g.addColorStop(0.62, rgba(tone, 0.1 * a * breathe));
  g.addColorStop(1, rgba(tone, 0));
  c.fillStyle = g;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}

/**
 * The plate's ground and the logo on it. "hard": a plate with an edge, filling from its centre
 * (with a warm wash that gives way to the logo). "soft": a ground whose edge melts away, for a
 * logo that sits straight on the thing that holds it (a moon, a lantern's paper, a bubble).
 */
function plateFace(h: HolderScene, beat: Beat, edge: "hard" | "soft", sheenRgb: Rgb = WHITE) {
  const { c, art, plate, pose, px } = h;
  const { fill } = beat;
  if (fill <= 0) return;
  const u = plate.unit;
  const base = c.globalAlpha;
  const box = (pad: number) => [-plate.hw - pad, -plate.hh - pad, 2 * (plate.hw + pad), 2 * (plate.hh + pad)] as const;
  if (edge === "soft") {
    c.save();
    c.globalAlpha = base * fill;
    c.fillStyle = art.disc;
    c.shadowColor = art.disc;
    c.shadowBlur = 0.2 * u * px;
    shape(h);
    c.fill();
    c.fill();
    c.restore();
  }
  c.save();
  shape(h);
  c.clip();
  if (edge === "hard" && fill < 1) {
    c.beginPath();
    c.arc(0, 0, fill * Math.hypot(plate.hw, plate.hh) + 1, 0, Math.PI * 2);
    c.clip();
  }
  if (edge === "soft") c.globalAlpha = base * fill;
  c.fillStyle = art.disc;
  if (art.ground) {
    // a background that shades: the same shading, lined up with the logo's own top and foot
    const { y, h: lh } = plate.logo;
    const fh = lh * pose.lift;
    const top = y - fh / 2 - (art.crop.y / art.crop.h) * fh;
    const foot = top + (art.height / art.crop.h) * fh;
    const g = c.createLinearGradient(0, top, 0, foot);
    g.addColorStop(0, art.ground.top);
    g.addColorStop(1, art.ground.bottom);
    c.fillStyle = g;
  }
  if (edge === "hard" || art.ground) c.fillRect(...box(2));
  c.globalAlpha = base;
  // enamel: a touch lighter at the top, a touch deeper at the foot (a hard plate only)
  const enamel = c.createLinearGradient(0, -plate.hh, 0, plate.hh);
  enamel.addColorStop(0, "rgba(255,255,255,0.10)");
  enamel.addColorStop(0.5, "rgba(255,255,255,0)");
  enamel.addColorStop(1, "rgba(0,0,0,0.10)");
  // A logo on a background of its own is the plate's whole face: the plate is that colour, the
  // logo's edges melt into it (its feathered face), and the enamel lies over both, so no box shows.
  if (edge === "hard" && !art.solid) {
    c.fillStyle = enamel;
    c.fillRect(...box(2));
  }
  drawLogo(h, beat.resolve * (edge === "soft" ? fill : 1));
  if (edge === "hard" && art.solid) {
    c.fillStyle = enamel;
    c.fillRect(...box(2));
  }
  // the light it lands in, a warm wash giving way to the logo
  const flash = edge === "hard" ? fill * (1 - beat.resolve) : 0;
  if (flash > 0.01) {
    const R0 = Math.hypot(plate.hw, plate.hh);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, R0);
    g.addColorStop(0, rgba(h.pal.white, 0.5 * flash));
    g.addColorStop(0.6, rgba(h.pal.glow, 0.35 * flash));
    g.addColorStop(1, rgba(h.pal.glow, 0.2 * flash));
    c.fillStyle = g;
    c.fillRect(...box(2));
  }
  if (beat.sheen > 0 && beat.sheen < 1) sweep(h, beat.sheen, sheenRgb, 0.45);
  c.restore();
}

/** The logo in its box on the plate. */
function drawLogo(h: HolderScene, a: number) {
  if (a <= 0) return;
  const { c, art, plate, pose } = h;
  const { x, y, w, h: lh } = plate.logo;
  const lift = pose.lift;
  c.save();
  c.globalAlpha *= clamp01(a);
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = "high";
  const { crop } = art;
  if (art.face) c.drawImage(art.face, x - (w * lift) / 2, y - (lh * lift) / 2, w * lift, lh * lift);
  else c.drawImage(art.image, crop.x, crop.y, crop.w, crop.h, x - (w * lift) / 2, y - (lh * lift) / 2, w * lift, lh * lift);
  c.restore();
}

/** One band of light across the plate (already clipped to it), `k` of the way over. */
function sweep(h: HolderScene, k: number, rgb: Rgb, a: number) {
  const { c, plate } = h;
  const u = plate.unit;
  const reach = plate.hw + plate.hh;
  const x = lerp(-reach, reach, ease.inOut(k));
  const band = 0.16 * u + 0.08 * plate.hw;
  c.save();
  c.rotate((24 * Math.PI) / 180);
  const g = c.createLinearGradient(x - band, 0, x + band, 0);
  g.addColorStop(0, rgba(rgb, 0));
  g.addColorStop(0.5, rgba(rgb, a));
  g.addColorStop(1, rgba(rgb, 0));
  c.fillStyle = g;
  c.fillRect(x - band, -2 * reach, band * 2, 4 * reach);
  c.restore();
}

/** The burnished rim: one line, white at the top left, the palette's light, its warm edge. */
function burnished(h: HolderScene, a: number, glow: Rgb) {
  if (a <= 0) return;
  const { c, plate, pal, px } = h;
  const u = plate.unit;
  const ring = c.createLinearGradient(-plate.hw, -plate.hh, plate.hw, plate.hh);
  ring.addColorStop(0, rgba(pal.white, a));
  ring.addColorStop(0.45, rgba(glow, a));
  ring.addColorStop(1, rgba(pal.edge, a));
  c.save();
  c.shadowColor = rgba(glow, 0.7 * a);
  c.shadowBlur = 0.11 * u * px;
  c.strokeStyle = ring;
  c.lineWidth = 0.03 * u;
  shape(h, RIM.line * u);
  c.stroke();
  c.restore();
}

/** Engraved ticks, every fifth longer like a clock's, lit in one sweep, turning once a minute, a glint going round. */
function ticks(h: HolderScene, beat: Beat) {
  const { c, plate, t } = h;
  const u = plate.unit;
  const at0 = RIM.ticks * u;
  const count = Math.max(24, Math.round((platePerimeter(plate, at0) * 60) / (Math.PI * 2 * (u + at0))));
  const glint = (t / 7) % 1;
  c.save();
  c.lineWidth = 0.016 * u;
  c.lineCap = "butt";
  for (let j = 0; j < count; j++) {
    const q = j / count;
    const at = q + t / 60;
    const lit = clamp01((beat.ticks * 1.25 - q) / 0.25);
    const off = ((((at - glint) % 1) + 1.5) % 1) - 0.5;
    const near = Math.max(0, 1 - Math.abs(off) * 8);
    const p = platePoint(plate, at, at0);
    const len = (j % 5 === 0 ? 0.045 : 0.028) * u;
    c.strokeStyle = rgba(h.pal.line, beat.fill * (0.26 + 0.5 * lit + 0.24 * near));
    c.beginPath();
    c.moveTo(p.x - p.nx * len, p.y - p.ny * len);
    c.lineTo(p.x + p.nx * len, p.y + p.ny * len);
    c.stroke();
  }
  c.restore();
}

function hairline(h: HolderScene, a: number, rgb: Rgb) {
  if (a <= 0) return;
  const { c, plate } = h;
  c.save();
  c.strokeStyle = rgba(rgb, 0.55 * a);
  c.lineWidth = 0.012 * plate.unit;
  shape(h, RIM.hair * plate.unit);
  c.stroke();
  c.restore();
}

/** The radius of a circle round the whole plate, with `pad` to spare. */
function around(plate: Plate, pad: number) {
  return (plate.shape === "arch" ? Math.hypot(plate.hw, plate.hh) : Math.max(plate.hw, plate.hh)) + pad;
}

// ——— Champagne Toast: a glass bubble ———

function bubble(h: HolderScene, beat: Beat) {
  const { c, plate, pal, px, t } = h;
  const u = plate.unit;
  const R = around(plate, 0.3 * u);
  // the bubble itself is there from the moment it lifts off the glasses; the logo grows clear inside it
  const a = h.stage ? h.pose.shown : 1;
  if (h.pose.shown <= 0) return;
  c.save();
  // the bubble's body: clear in the middle, brighter towards its skin
  c.globalCompositeOperation = "lighter";
  const body = c.createRadialGradient(-0.2 * R, -0.25 * R, 0, 0, 0, R);
  body.addColorStop(0, rgba(pal.white, 0.07 * a));
  body.addColorStop(0.72, rgba(pal.line, 0.05 * a));
  body.addColorStop(0.95, rgba(pal.line, 0.2 * a));
  body.addColorStop(1, rgba(pal.line, 0));
  c.fillStyle = body;
  c.beginPath();
  c.arc(0, 0, R, 0, Math.PI * 2);
  c.fill();
  c.restore();
  c.save();
  c.globalAlpha = 0.92;
  plateFace(h, beat, "soft");
  c.restore();
  // its skin, and the light on it
  c.save();
  c.lineCap = "round";
  c.shadowColor = rgba(pal.glow, 0.6 * a);
  c.shadowBlur = 0.1 * u * px;
  c.strokeStyle = rgba(pal.line, 0.78 * a);
  c.lineWidth = 0.016 * u;
  c.beginPath();
  c.arc(0, 0, R, 0, Math.PI * 2);
  c.stroke();
  c.shadowBlur = 0;
  // a window's highlight, top left, and a smaller one opposite; turning a little as it floats
  const turn = 0.08 * Math.sin(t * 0.9);
  c.strokeStyle = rgba(WHITE, 0.62 * a);
  c.lineWidth = 0.05 * R;
  c.beginPath();
  c.arc(0, 0, 0.83 * R, Math.PI * 1.14 + turn, Math.PI * 1.36 + turn);
  c.stroke();
  c.fillStyle = rgba(WHITE, 0.8 * a);
  c.beginPath();
  c.arc(Math.cos(Math.PI * 1.45 + turn) * 0.74 * R, Math.sin(Math.PI * 1.45 + turn) * 0.74 * R, 0.035 * R, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = rgba(WHITE, 0.2 * a);
  c.lineWidth = 0.025 * R;
  c.beginPath();
  c.arc(0, 0, 0.86 * R, Math.PI * 0.12 + turn, Math.PI * 0.42 + turn);
  c.stroke();
  c.restore();
}

// ——— Golden Doors: the doorway's own light ———

const silhouettes = new WeakMap<LogoArt, { colour: string; canvas: HTMLCanvasElement }>();

/** The logo cut out in one dark colour, once per logo. */
function silhouetteOf(art: LogoArt, colour: string): HTMLCanvasElement | null {
  const known = silhouettes.get(art);
  if (known && known.colour === colour) return known.canvas;
  if (typeof document === "undefined") return null;
  const scale = Math.min(1, 512 / Math.max(art.crop.w, art.crop.h));
  const w = Math.max(1, Math.round(art.crop.w * scale));
  const hgt = Math.max(1, Math.round(art.crop.h * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = hgt;
  const g = canvas.getContext("2d");
  if (!g) return null;
  if (art.face) g.drawImage(art.face, 0, 0, w, hgt);
  else g.drawImage(art.image, art.crop.x, art.crop.y, art.crop.w, art.crop.h, 0, 0, w, hgt);
  g.globalCompositeOperation = "source-in";
  g.fillStyle = colour;
  g.fillRect(0, 0, w, hgt);
  silhouettes.set(art, { colour, canvas });
  return canvas;
}

function doorway(h: HolderScene) {
  const { c, plate, pal, px, ft, land: L, pose } = h;
  const u = plate.unit;
  // it stands in the light as a dark shape, edged with the light behind it; then the light comes round to its face
  const stand = h.stage ? pose.shown : ease.out(seg(ft, [L - 0.15, L + 0.3]));
  const face = h.stage ? pose.shown : ease.inOut(seg(ft, [L + 0.55, L + 1.3]));
  if (stand <= 0) return;
  plateFace(h, { fill: face, resolve: 1, ticks: 0, sheen: -1 }, "soft");
  const dark = 1 - face;
  if (dark > 0.01) {
    const { x, y, w, h: lh } = plate.logo;
    const sil = silhouetteOf(h.art, rgba(h.tint(NIGHT), 1));
    c.save();
    c.globalAlpha = stand * dark;
    c.shadowColor = rgba(pal.white, 0.9);
    c.shadowBlur = 0.12 * u * px;
    if (sil) c.drawImage(sil, x - w / 2, y - lh / 2, w, lh);
    c.restore();
  }
  // the light coming round: one warm band across its face as it turns lit
  if (face > 0 && face < 1) {
    c.save();
    shape(h, 0.1 * u);
    c.clip();
    c.globalCompositeOperation = "lighter";
    sweep(h, face, pal.glow, 0.35 * Math.sin(Math.PI * face));
    c.restore();
  }
}

// ——— City Windows: a neon sign ———

/** A neon sign lighting: off, a stutter, then on (seconds since it was switched on). */
function flicker(x: number) {
  if (x < 0) return 0;
  for (const [a, b] of [
    [0.06, 0.12],
    [0.19, 0.23],
    [0.31, 0.34],
  ]) {
    if (x >= a && x < b) return 0.12;
  }
  return x < 0.45 ? 0.8 : 1;
}

function neon(h: HolderScene) {
  const { c, plate, pal, px, ft, land: L, t } = h;
  const u = plate.unit;
  const trace = h.stage ? h.pose.shown : ease.inOut(seg(ft, [L - 0.8, L - 0.05]));
  if (trace <= 0) return;
  const on = h.stage ? h.pose.shown : flicker(ft - L);
  const hum = 0.94 + 0.06 * Math.sin(t * 2.3);
  // the struts down to the tower's roof, and the sign's dark board
  const [, roof] = h.local(540, 466);
  const board = 0.22 * u;
  const foot = plate.hh + board;
  c.save();
  c.strokeStyle = rgba(pal.line, 0.4 * trace);
  c.lineWidth = 0.02 * u;
  c.beginPath();
  for (const x of [-0.45 * plate.hw, 0.45 * plate.hw]) {
    c.moveTo(x, foot);
    c.lineTo(x, Math.max(foot, roof));
  }
  c.stroke();
  c.fillStyle = rgba(h.tint([12, 14, 34]), 0.9 * trace);
  shape(h, board);
  c.fill();
  c.restore();
  // the sign lights: its glow on the night, the plate and the logo, flickering on together
  if (on > 0) {
    c.save();
    c.globalCompositeOperation = "lighter";
    c.scale(plate.hw + 1.1 * u, plate.hh + 1.1 * u);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0.35, rgba(pal.edge, 0.16 * on * hum));
    g.addColorStop(0.7, rgba(pal.glow, 0.06 * on * hum));
    g.addColorStop(1, rgba(pal.glow, 0));
    c.fillStyle = g;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
    c.save();
    c.globalAlpha = on;
    plateFace(h, { fill: 1, resolve: 1, ticks: 0, sheen: -1 }, "hard");
    c.restore();
  }
  // two tubes, cyan outside and magenta in, tracing themselves round the board
  const tube = (grow: number, rgb: Rgb, k: number) => {
    const len = platePerimeter(plate, grow);
    c.save();
    c.lineCap = "round";
    c.lineJoin = "round";
    if (trace < 1) c.setLineDash([len * k, len * 2]);
    const lit = (trace < 1 ? 0.9 : 1) * (on > 0 ? lerp(0.75, 1, on) * hum : 0.9);
    c.shadowColor = rgba(rgb, 0.95 * lit);
    c.shadowBlur = 0.16 * u * px;
    c.strokeStyle = rgba(rgb, 0.55 * lit);
    c.lineWidth = 0.05 * u;
    shape(h, grow);
    c.stroke();
    c.shadowBlur = 0;
    c.strokeStyle = rgba(mix(rgb, WHITE, 0.6), lit);
    c.lineWidth = 0.017 * u;
    shape(h, grow);
    c.stroke();
    c.restore();
  };
  tube(0.17 * u, pal.glow, trace);
  tube(0.07 * u, pal.edge, clamp01(trace * 1.08 - 0.08));
}

// ——— Sky Lanterns: a great paper lantern ———

function lanternPath(c: CanvasRenderingContext2D, w: number, top: number, bottom: number) {
  const H = bottom - top;
  c.beginPath();
  c.moveTo(-w, top + H * 0.3);
  c.quadraticCurveTo(-w, top, 0, top);
  c.quadraticCurveTo(w, top, w, top + H * 0.3);
  c.lineTo(w, bottom - H * 0.26);
  c.quadraticCurveTo(w * 0.96, bottom, w * 0.56, bottom);
  c.lineTo(-w * 0.56, bottom);
  c.quadraticCurveTo(-w * 0.96, bottom, -w, bottom - H * 0.26);
  c.closePath();
}

function lantern(h: HolderScene, beat: Beat) {
  const { c, plate, pal, px, ft, land: L, t } = h;
  const u = plate.unit;
  const a = beat.fill;
  if (a <= 0) return;
  const w = Math.max(plate.hw, plate.hh * 0.82) + 0.42 * u;
  const top = -plate.hh - 0.55 * u;
  const bottom = plate.hh + 0.62 * u;
  // its flame grows as it rises into place, and flickers
  const flame = (h.stage ? 1 : 0.72 + 0.28 * ease.out(seg(ft, [L - 0.4, L + 0.7]))) * (0.96 + 0.04 * Math.sin(t * 7.3) * Math.sin(t * 3.1));
  const warm = mix(pal.lit, WHITE, 0.25);
  // its light on the night
  c.save();
  c.globalCompositeOperation = "lighter";
  const R0 = 2.1 * w;
  const glow = c.createRadialGradient(0, bottom * 0.3, 0, 0, bottom * 0.3, R0);
  glow.addColorStop(0, rgba(pal.glow, 0.32 * a * flame));
  glow.addColorStop(0.5, rgba(pal.glow, 0.08 * a * flame));
  glow.addColorStop(1, rgba(pal.glow, 0));
  c.fillStyle = glow;
  c.fillRect(-R0, bottom * 0.3 - R0, 2 * R0, 2 * R0);
  c.restore();
  // the paper, lit from its flame at the foot
  c.save();
  c.globalAlpha = a;
  lanternPath(c, w, top, bottom);
  const paper = c.createRadialGradient(0, bottom - 0.3 * u, 0, 0, bottom - 0.3 * u, bottom - top);
  paper.addColorStop(0, rgba(mix(warm, WHITE, 0.5), 1));
  paper.addColorStop(0.45, rgba(mix(warm, pal.glow, 0.3 * flame), 1));
  paper.addColorStop(1, rgba(mix(pal.glow, pal.edge, 0.55), 1));
  c.fillStyle = paper;
  c.shadowColor = rgba(pal.glow, 0.8);
  c.shadowBlur = 0.3 * u * px;
  c.fill();
  c.shadowBlur = 0;
  // its ribs
  c.clip();
  c.strokeStyle = rgba(pal.edge, 0.22);
  c.lineWidth = 0.014 * u;
  for (const k of [-0.62, -0.25, 0.25, 0.62]) {
    c.beginPath();
    c.moveTo(k * w * 0.55, top);
    c.quadraticCurveTo(k * w * 1.25, (top + bottom) / 2, k * w * 0.62, bottom);
    c.stroke();
  }
  c.restore();
  // the logo on its paper, and the paper's warmth over it: it glows through
  plateFace(h, beat, "soft");
  c.save();
  c.globalAlpha = a;
  c.globalCompositeOperation = "multiply";
  shape(h, 0.2 * u);
  c.fillStyle = rgba(mix(warm, WHITE, 0.35), 0.45);
  c.fill();
  c.restore();
  // its cap and the ring at its mouth, and the flame showing through the mouth
  c.save();
  c.globalAlpha = a;
  const cap = rgba(h.tint(NIGHT), 0.85);
  c.fillStyle = cap;
  c.beginPath();
  c.ellipse(0, top + 0.02 * u, w * 0.22, 0.05 * u, 0, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = cap;
  c.lineWidth = 0.03 * u;
  c.beginPath();
  c.moveTo(-w * 0.56, bottom);
  c.lineTo(w * 0.56, bottom);
  c.stroke();
  c.globalCompositeOperation = "lighter";
  const fl = c.createRadialGradient(0, bottom, 0, 0, bottom, 0.32 * u);
  fl.addColorStop(0, rgba(WHITE, 0.9 * flame));
  fl.addColorStop(0.3, rgba(pal.lit, 0.7 * flame));
  fl.addColorStop(1, rgba(pal.glow, 0));
  c.fillStyle = fl;
  c.fillRect(-0.32 * u, bottom - 0.32 * u, 0.64 * u, 0.64 * u);
  c.restore();
}

// ——— Constellation: the logo written in stars ———

function chart(h: HolderScene, beat: Beat) {
  const { c, plate, pal, px, ft, land: L, art, pose } = h;
  const u = plate.unit;
  // the plate, in starlight, once the stars have drawn the logo
  halo(h, pal.glow, 0.6 * beat.fill);
  plateFace(h, beat, "hard");
  if (beat.fill > 0) {
    c.save();
    c.shadowColor = rgba(pal.glow, 0.8 * beat.fill);
    c.shadowBlur = 0.1 * u * px;
    c.strokeStyle = rgba(pal.line, 0.8 * beat.fill);
    c.lineWidth = 0.014 * u;
    shape(h, RIM.line * u);
    c.stroke();
    c.restore();
  }
  // the stars come out on the logo's outline, round it from the top; lines join them as they come
  const gone = h.stage ? 1 : ease.out(seg(ft, [L + 0.15, L + 0.7]));
  if (gone >= 1 || !art.outline.length) return;
  const pts = art.outline.filter((_, i) => i % 3 === 0).map(([x, y]) => [plate.logo.x + x * plate.logo.w * pose.lift, plate.logo.y + y * plate.logo.h * pose.lift] as const);
  const n = pts.length;
  const at = (i: number) => L - 0.95 + 0.62 * (i / n);
  const reach = 0.5 * Math.max(plate.logo.w, plate.logo.h);
  c.save();
  c.globalCompositeOperation = "lighter";
  c.lineCap = "round";
  c.strokeStyle = rgba(pal.line, 0.75 * (1 - gone));
  c.lineWidth = 0.011 * u;
  c.beginPath();
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    if (j === 0 && ft < at(n - 1) + 0.2) continue;
    const k = seg(ft, [at(j), at(j) + 0.12]);
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[j];
    if (k <= 0 || Math.hypot(x1 - x0, y1 - y0) > reach) continue;
    c.moveTo(x0, y0);
    c.lineTo(lerp(x0, x1, k), lerp(y0, y1, k));
  }
  c.stroke();
  for (let i = 0; i < n; i++) {
    const show = clamp01((ft - at(i)) / 0.1);
    if (show <= 0) continue;
    const flare = Math.max(0, 1 - (ft - at(i)) / 0.35);
    const r = (0.05 + 0.05 * flare) * u * (i % 4 === 0 ? 1.3 : 1);
    const [x, y] = pts[i];
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(pal.white, show * (1 - gone)));
    g.addColorStop(0.35, rgba(pal.glow, 0.6 * show * (1 - gone)));
    g.addColorStop(1, rgba(pal.glow, 0));
    c.fillStyle = g;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  c.restore();
}

// ——— Firework Crown: a jewelled ring with a crown ———

function crown(h: HolderScene, beat: Beat) {
  const { c, plate, pal, px, ft, land: L, t } = h;
  const u = plate.unit;
  const jewels = (pal.fireworks ?? [pal.edge, pal.lit, pal.line]).slice(0, 3);
  const J = (RIM.hair + 0.03) * u;
  halo(h, pal.glow, beat.fill);
  plateFace(h, beat, "hard");
  burnished(h, beat.fill, pal.glow);
  hairline(h, beat.fill, pal.line);
  // the burst's twelve embers: out from the heart, then down onto the ring as its jewels
  const out: [number, number] = [L - 0.72, L - 0.35];
  const home: [number, number] = [L - 0.35, L];
  c.save();
  for (let j = 0; j < 12; j++) {
    const a = -Math.PI / 2 + (j * Math.PI) / 6;
    const far = 240 + (j % 2 ? 0 : 30);
    const fx = Math.cos(a) * far;
    const fy = Math.sin(a) * far;
    const p = platePoint(plate, j / 12, J);
    const big = j % 3 === 0;
    const where = (f: number): [number, number] => {
      if (h.stage || f >= home[1]) return [p.x, p.y];
      if (f < home[0]) {
        const e = ease.out(seg(f, out));
        return [fx * e, fy * e];
      }
      // home along a curve, swinging a little the way the crown turns
      const e = ease.inOut(seg(f, home));
      const cx = (fx + p.x) / 2 + Math.cos(a + Math.PI / 2) * 60;
      const cy = (fy + p.y) / 2 + Math.sin(a + Math.PI / 2) * 60;
      return [(1 - e) * (1 - e) * fx + 2 * (1 - e) * e * cx + e * e * p.x, (1 - e) * (1 - e) * fy + 2 * (1 - e) * e * cy + e * e * p.y];
    };
    if (!h.stage && ft < out[0]) continue;
    const [x, y] = where(ft);
    const flying = !h.stage && ft < home[1];
    c.globalCompositeOperation = "lighter";
    if (flying) {
      // its trail
      const [tx, ty] = where(Math.max(out[0], ft - 0.07));
      const g = c.createLinearGradient(tx, ty, x, y);
      g.addColorStop(0, rgba(jewels[j % 3], 0));
      g.addColorStop(1, rgba(mix(jewels[j % 3], WHITE, 0.5), 0.9));
      c.strokeStyle = g;
      c.lineWidth = 0.03 * u;
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(tx, ty);
      c.lineTo(x, y);
      c.stroke();
    }
    const landed = h.stage ? 1 : clamp01((ft - home[1]) / 0.25);
    const flash = h.stage ? 0 : ft >= home[1] ? 1 - landed : 0.6;
    const R0 = (0.1 + 0.12 * flash) * u;
    const g = c.createRadialGradient(x, y, 0, x, y, R0);
    g.addColorStop(0, rgba(WHITE, 0.9 * (0.4 + 0.6 * flash)));
    g.addColorStop(0.35, rgba(jewels[j % 3], 0.55));
    g.addColorStop(1, rgba(jewels[j % 3], 0));
    c.fillStyle = g;
    c.fillRect(x - R0, y - R0, 2 * R0, 2 * R0);
    c.globalCompositeOperation = "source-over";
    if (landed > 0) {
      // a cut jewel, set on the ring
      const s = (big ? 0.062 : 0.045) * u * lerp(0.4, 1, ease.back(landed));
      c.save();
      c.translate(x, y);
      c.rotate(a + Math.PI / 2);
      const gem = c.createLinearGradient(-s, -s, s, s);
      gem.addColorStop(0, rgba(mix(jewels[j % 3], WHITE, 0.65), landed));
      gem.addColorStop(0.5, rgba(jewels[j % 3], landed));
      gem.addColorStop(1, rgba(mix(jewels[j % 3], [0, 0, 0], 0.35), landed));
      c.fillStyle = gem;
      c.beginPath();
      c.moveTo(0, -s * 1.25);
      c.lineTo(s, 0);
      c.lineTo(0, s * 1.25);
      c.lineTo(-s, 0);
      c.closePath();
      c.fill();
      c.strokeStyle = rgba(pal.white, 0.6 * landed);
      c.lineWidth = 0.006 * u;
      c.stroke();
      c.restore();
    }
  }
  c.restore();
  // the crown on top, set as the jewels land
  const k = h.stage ? 1 : ease.back(seg(ft, [L, L + 0.5]));
  if (k <= 0) return;
  const top = platePoint(plate, 0, J + 0.05 * u);
  const cw = Math.min(0.5 * u, 0.42 * plate.hw + 0.2 * u);
  const ch = 0.36 * u;
  c.save();
  c.translate(top.x, top.y);
  c.scale(k, k);
  c.beginPath();
  c.moveTo(-cw, 0);
  c.lineTo(cw, 0);
  c.lineTo(cw * 1.08, -ch * 0.72);
  c.lineTo(cw * 0.55, -ch * 0.38);
  c.lineTo(0, -ch * 1.05);
  c.lineTo(-cw * 0.55, -ch * 0.38);
  c.lineTo(-cw * 1.08, -ch * 0.72);
  c.closePath();
  const gold = c.createLinearGradient(0, -ch, 0, 0);
  gold.addColorStop(0, rgba(pal.white, 1));
  gold.addColorStop(0.45, rgba(pal.lit, 1));
  gold.addColorStop(1, rgba(mix(pal.lit, pal.edge, 0.45), 1));
  c.shadowColor = rgba(pal.glow, 0.8);
  c.shadowBlur = 0.14 * u * px;
  c.fillStyle = gold;
  c.fill();
  c.shadowBlur = 0;
  c.strokeStyle = rgba(mix(pal.lit, [0, 0, 0], 0.35), 0.7);
  c.lineWidth = 0.008 * u;
  c.stroke();
  // its band and the three stones at its points
  c.fillStyle = rgba(mix(pal.lit, [0, 0, 0], 0.25), 0.8);
  c.fillRect(-cw, -0.07 * u, 2 * cw, 0.07 * u);
  for (const [x, y, i] of [
    [-cw * 1.08, -ch * 0.72, 1],
    [0, -ch * 1.05, 0],
    [cw * 1.08, -ch * 0.72, 2],
  ] as const) {
    const tw = 0.85 + 0.15 * Math.sin(t * 3 + i * 2);
    c.fillStyle = rgba(jewels[i % jewels.length], 1);
    c.beginPath();
    c.arc(x, y, 0.035 * u, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = rgba(WHITE, 0.7 * tw);
    c.beginPath();
    c.arc(x - 0.01 * u, y - 0.01 * u, 0.012 * u, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

// ——— Calendar Flip: a wax seal ———

function seal(h: HolderScene, beat: Beat) {
  const { c, plate, pal, px, pose } = h;
  const u = plate.unit;
  const a = beat.fill;
  if (a <= 0) return;
  // the wax: the palette's red, pooled unevenly round the plate
  const waxHi = mix(pal.edge, WHITE, 0.18);
  const wax = mix(pal.edge, pal.body ?? [110, 24, 28], 0.3);
  const waxLo = mix(pal.edge, pal.body ?? [110, 24, 28], 0.72);
  const blob = () => {
    c.beginPath();
    for (let i = 0; i <= 72; i++) {
      const th = -Math.PI / 2 + (i / 72) * Math.PI * 2;
      const r = plateReach(plate, th, 0.24 * u) + 0.035 * u * Math.sin(5 * th + 0.7) + 0.02 * u * Math.sin(9 * th + 2.1) + 0.012 * u * Math.sin(17 * th);
      const x = Math.cos(th) * r;
      const y = Math.sin(th) * r;
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.closePath();
  };
  // high above the page as it drops, its shadow wide and soft; tight as it presses
  const height = clamp01((pose.r / pose.R - 0.95) / 0.8);
  c.save();
  c.globalAlpha = a;
  c.shadowColor = `rgba(0,0,0,${0.45 - 0.15 * height})`;
  c.shadowBlur = (0.12 + 0.35 * height) * u * px;
  c.shadowOffsetY = (0.06 + 0.5 * height) * u * px;
  blob();
  const g = c.createRadialGradient(-0.3 * plate.hw, -0.35 * plate.hh, 0, 0, 0, around(plate, 0.3 * u));
  g.addColorStop(0, rgba(waxHi, 1));
  g.addColorStop(0.55, rgba(wax, 1));
  g.addColorStop(1, rgba(waxLo, 1));
  c.fillStyle = g;
  c.fill();
  c.restore();
  // the ring the stamp pressed in: a groove, lit on its lower lip
  c.save();
  c.globalAlpha = a;
  c.lineWidth = 0.035 * u;
  c.strokeStyle = rgba(waxLo, 0.85);
  shape(h, 0.1 * u);
  c.stroke();
  c.lineWidth = 0.012 * u;
  c.strokeStyle = rgba(waxHi, 0.55);
  c.save();
  c.translate(0, 0.016 * u);
  shape(h, 0.12 * u);
  c.stroke();
  c.restore();
  c.restore();
  // the logo, pressed into it
  plateFace(h, beat, "hard");
  c.save();
  shape(h);
  c.clip();
  c.globalAlpha = a;
  c.shadowColor = "rgba(0,0,0,0.5)";
  c.shadowBlur = 0.08 * u * px;
  c.shadowOffsetY = 0.02 * u * px;
  c.strokeStyle = rgba(waxLo, 0.9);
  c.lineWidth = 0.06 * u;
  shape(h, 0.03 * u);
  c.stroke();
  c.restore();
}

// ——— Gift Unwrap: an ivory tag on a ribbon ———

function tag(h: HolderScene, beat: Beat) {
  const { c, plate, pal, px } = h;
  const u = plate.unit;
  const a = beat.fill;
  if (a <= 0) return;
  const tw = plate.hw + 0.3 * u;
  const top = -plate.hh - 0.62 * u;
  const bottom = plate.hh + 0.28 * u;
  const notch = 0.24 * u;
  const hole = { x: 0, y: top + 0.24 * u, r: 0.07 * u };
  const ribbon = rgba(pal.line, a);
  // the ribbon: through the hole, both ends falling back into the box
  c.save();
  c.lineCap = "round";
  c.strokeStyle = ribbon;
  c.lineWidth = 0.04 * u;
  for (const side of [-1, 1]) {
    const [bx, by] = h.local(540 + side * 16, 852);
    c.beginPath();
    c.moveTo(hole.x + side * 0.02 * u, hole.y);
    c.bezierCurveTo(side * 0.5 * u, hole.y - 0.35 * u, side * (tw + 0.25 * u), (hole.y + by) / 2, bx, by);
    c.stroke();
  }
  c.restore();
  // the tag, a little shadow under it
  const path = () => {
    c.beginPath();
    c.moveTo(-tw + notch, top);
    c.lineTo(tw - notch, top);
    c.lineTo(tw, top + notch);
    c.arcTo(tw, bottom, 0, bottom, 0.06 * u);
    c.arcTo(-tw, bottom, -tw, top + notch, 0.06 * u);
    c.lineTo(-tw, top + notch);
    c.closePath();
  };
  c.save();
  c.globalAlpha = a;
  c.shadowColor = "rgba(0,0,0,0.4)";
  c.shadowBlur = 0.18 * u * px;
  c.shadowOffsetY = 0.07 * u * px;
  path();
  const g = c.createLinearGradient(0, top, 0, bottom);
  g.addColorStop(0, rgba(IVORY, 1));
  g.addColorStop(1, rgba(IVORY_DEEP, 1));
  c.fillStyle = g;
  c.fill();
  c.restore();
  // a printed border, and the punched hole with its ring
  c.save();
  c.globalAlpha = a;
  c.save();
  path();
  c.clip();
  c.strokeStyle = rgba(mix(pal.lit, [0, 0, 0], 0.2), 0.55);
  c.lineWidth = 0.012 * u;
  c.beginPath();
  const i = 0.07 * u;
  c.moveTo(-tw + notch + i * 0.4, top + i);
  c.lineTo(tw - notch - i * 0.4, top + i);
  c.lineTo(tw - i, top + notch + i * 0.4);
  c.lineTo(tw - i, bottom - i);
  c.lineTo(-tw + i, bottom - i);
  c.lineTo(-tw + i, top + notch + i * 0.4);
  c.closePath();
  c.stroke();
  c.restore();
  c.fillStyle = rgba(h.tint(NIGHT), 1);
  c.beginPath();
  c.arc(hole.x, hole.y, hole.r, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = rgba(mix(pal.lit, [0, 0, 0], 0.15), 0.8);
  c.lineWidth = 0.02 * u;
  c.beginPath();
  c.arc(hole.x, hole.y, hole.r + 0.025 * u, 0, Math.PI * 2);
  c.stroke();
  // the ribbon's loop over the top of the tag, through the hole
  c.strokeStyle = ribbon;
  c.lineWidth = 0.04 * u;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(hole.x - 0.02 * u, hole.y);
  c.quadraticCurveTo(0, top - 0.3 * u, hole.x + 0.02 * u, hole.y);
  c.stroke();
  c.restore();
  // the logo, printed on it
  plateFace(h, beat, "hard");
  if (a > 0) {
    c.save();
    c.strokeStyle = rgba(mix(pal.lit, [0, 0, 0], 0.2), 0.45 * a);
    c.lineWidth = 0.01 * u;
    shape(h, 0.02 * u);
    c.stroke();
    c.restore();
  }
}

// ——— Moon Arch: the moon's face ———

const CRATERS: ReadonlyArray<readonly [number, number, number]> = [
  [-0.42, -0.18, 0.16],
  [0.38, 0.32, 0.12],
  [0.12, -0.52, 0.09],
  [-0.28, 0.5, 0.1],
  [0.56, -0.2, 0.07],
];

function moon(h: HolderScene, beat: Beat) {
  const { c, plate, pal, px, ft, land: L, t } = h;
  const u = plate.unit;
  const a = beat.fill;
  if (a <= 0) return;
  const R = around(plate, 0.3 * u);
  const shade = mix(pal.glow, pal.edge, 0.45);
  // it waxes from a crescent to full as it rises
  const wax = h.stage ? 1 : ease.inOut(seg(ft, [L - 0.7, L + 0.9]));
  // its light on the night, breathing, fuller as it fills
  c.save();
  c.globalCompositeOperation = "lighter";
  const R0 = 2 * R;
  const glow = c.createRadialGradient(0, 0, R * 0.8, 0, 0, R0);
  glow.addColorStop(0, rgba(pal.glow, 0.22 * a * (0.35 + 0.65 * wax) * (0.9 + 0.1 * Math.sin(t * 0.8))));
  glow.addColorStop(1, rgba(pal.glow, 0));
  c.fillStyle = glow;
  c.fillRect(-R0, -R0, 2 * R0, 2 * R0);
  c.restore();
  // the disc, lit from the top left, a few soft seas
  c.save();
  c.globalAlpha = a;
  c.beginPath();
  c.arc(0, 0, R, 0, Math.PI * 2);
  const g = c.createRadialGradient(-0.3 * R, -0.3 * R, 0, 0, 0, R);
  g.addColorStop(0, rgba(pal.white, 1));
  g.addColorStop(0.6, rgba(pal.glow, 1));
  g.addColorStop(1, rgba(shade, 1));
  c.fillStyle = g;
  c.shadowColor = rgba(pal.glow, 0.9);
  c.shadowBlur = 0.2 * u * px;
  c.fill();
  c.restore();
  c.save();
  c.globalAlpha = a;
  for (const [x, y, r] of CRATERS) {
    c.fillStyle = rgba(shade, 0.18);
    c.beginPath();
    c.arc(x * R, y * R, r * R, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
  plateFace(h, beat, "soft");
  // the night's shadow slides off it
  if (wax < 1) {
    c.save();
    c.beginPath();
    c.arc(0, 0, R + 1, 0, Math.PI * 2);
    c.clip();
    c.fillStyle = rgba(h.tint(GLASS), 0.95);
    c.shadowColor = rgba(h.tint(GLASS), 0.95);
    c.shadowBlur = 0.08 * u * px;
    c.beginPath();
    c.arc(-lerp(0.2, 2.15, wax) * R, 0, R * 1.03, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
}
