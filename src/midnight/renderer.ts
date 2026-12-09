/**
 * The Midnight film: the last minute of 2026 turning over for one name.
 *
 * A clockwork star-mandala draws itself in champagne light over a night sky, an
 * hour bead runs the dial, the 6 rolls over to a 7, a chime ring breaks outward and
 * the sky answers in fireworks; then the name blooms, the wish rises line by line,
 * and everything settles into the sign-off.
 *
 * `draw(t)` is a pure function of the greeting and the time (every particle is
 * scheduled by index and seeded), so the maker's preview, the greeting page, the
 * replay and the exported MP4 are the same frames. Composition happens in a
 * 1080×1920 frame; the sky and its stars run to every edge of the canvas.
 */
import { MARK_PATH, MARK_VIEWBOX } from "../greeting/brand.ts";
import { mulberry32 } from "../greeting/random.ts";
import { containRect, type Rect, type RenderMode, type SceneData } from "../greeting/frame.ts";
import type { FilmRenderer } from "../greeting/film.ts";
import { logoNow, type LogoArt } from "../greeting/logo.ts";
import {
  AMBER,
  CHAMPAGNE,
  DURATION,
  IDLE_EVERY,
  MIDNIGHT,
  PHYSICS,
  ROCKET_FROM,
  ROCKET_RISE,
  STAGE_SETTLE,
  STAGE_T,
  T,
  beadTurn,
  clamp01,
  filmBursts,
  hourTimes,
  idleBurst,
  seg,
  sparkAt,
  type Burst,
  type Rgb,
} from "./timeline.ts";
import { filmStyleOf, type FilmStyleId } from "../../shared/filmStyles.ts";
import { drawAmbience, isNightLook, nightStyleOf } from "./ambience.ts";
import { FILM_STYLE_SCENES, LOGO_IN, MANDALA_SIGN, STYLE_REST, scaleIn, CHAMP as SCENE_CHAMP, GOLD as SCENE_GOLD, PALE as SCENE_PALE, type BadgePose, type FilmStyle, type Paint, type Signature } from "./styles.ts";
import { RIM, plateFor, platePerimeter, platePoint, plateReach, tracePlate, type Plate } from "./plate.ts";
import { hexRgb, makeTint, paletteOf, type FilmPalette } from "./palettes.ts";

export { DURATION, STAGE_SETTLE, STILL_FRAME } from "./timeline.ts";

export const FRAME_W = 1080;
export const FRAME_H = 1920;

/** The look that asks for the quiet sky behind an expired greeting. */
export const FADED_LOOK = "sky:faded";


/** The closing invitation. A video on someone's Status carries no link, so the address is spelled out. */
export const SITE_HOST = "diwali2026.interioring.com";
const INVITE_LINE = "Make a video like this for your family, friends or customers";
const INVITE_SITE = `Free at ${SITE_HOST}`;
export const CLOSING_TITLE = "Happy New Year 2027";
export const CLOSING_LINE = "May your lives and homes shine brighter.";
/** A business's greeting signs off as the business, with Interioring's mark kept small. */
const BUSINESS_FROM = "Warm New Year wishes from";
const CREATED_WITH = "Created with Interioring";

/** A business's logo takes the dial's centre from the 2027 once midnight has struck (LOGO_IN, styles.ts). */
const YEAR_OUT: readonly [number, number] = [6.55, 7.1];
/** The mandala's year, in frame units. */
const MANDALA_YEAR = { x: 540, y: 700, size: 84 };
/** The logo's rays and ring of light stop short of this (frame units): the words are below. */
const WORDS_TOP = 1100;
/** A year turned to a silhouette against light (the Golden Doors with no logo). */
const SILHOUETTE: Rgb = [26, 20, 46];
const CREAM: Rgb = [251, 248, 241];
const LANTERN_GLOW: Rgb = [255, 190, 90];
/** The champagne bubbles' rim on the midnight sky (a style's palette gives its own line). */
const BUBBLE: Rgb = [255, 236, 190];

const FONT_DISPLAY = '"Bodoni Moda", Eczar, Georgia, serif';
const FONT_UI = '"Anek Latin", Eczar, system-ui, sans-serif';

// The mandala, in frame units.
const C = { x: 540, y: 700 };
const R = { out: 352, out2: 334, tick: 324, tickMinor: 313, tickHour: 297, jewel: 384, rose: 212, roseR: 96, inner: 124, inner2: 115, orbit: 420 };
const ORBIT_DOTS = 72;
/** The rosette turns slowly, the outer orbit of dots the other way. */
const TURN = 0.05;

// The maker page's stage: the box from the orbit's top to the name's baseline.
const STAGE_BOX = { x: 90, y: 262, w: 900, h: 1030 };
const STAGE_NAME_Y = 1250;

const ease = {
  out: (x: number) => 1 - Math.pow(1 - x, 3),
  expo: (x: number) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x)),
  inOut: (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
};
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const rgba = ([r, g, b]: Rgb, a: number) => `rgba(${r},${g},${b},${a < 0 ? 0 : a > 1 ? 1 : a})`;

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

function ctx2d(c: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D is not available");
  return ctx;
}

/** Where the spark signature is, beat by beat (each 0 to 1). */
interface Beat {
  /** The plate filling from its centre. */
  fill: number;
  /** The logo showing on it. */
  resolve: number;
  /** The crown of rays: 1 at its flare, a third at rest. */
  rays: number;
  /** The rim's ticks, lit in one sweep. */
  ticks: number;
  /** The ring of light breaking outward; -1 for none. */
  pulse: number;
  /** The sheen's sweep across it; outside 0 to 1, none. */
  sheen: number;
}

interface Star {
  x: number;
  y: number;
  r: number;
  a: number;
  w: number;
  ph: number;
  /** Drift, in frame units per second: nearer stars move faster. */
  v: number;
  glint: boolean;
}

interface TextLines {
  lines: string[];
  size: number;
}

/** How far each part of the mandala has drawn itself. */
interface Build {
  dial: number;
  ticks: number;
  rose: number[];
  inner: number;
  orbit: number;
  year: number;
  complete: boolean;
}

export class MidnightRenderer implements FilmRenderer {
  showInvite = false;
  /** The invitation to make one, in the video only, and never on a business's video (the user's request, 8 Dec 2026): that video is the business's own. */
  private get invite(): boolean {
    return this.showInvite && !this.businessText;
  }
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly mode: RenderMode;
  private data: SceneData = { recipientName: "", message: "", seed: 1 };
  private W = 2;
  private H = 2;
  private s = 1;
  private ox = 0;
  private oy = 0;
  /** Each style's sky, drawn once per size (the studio's backdrop crossfades two of them). */
  private skies = new Map<FilmStyleId, HTMLCanvasElement>();
  /** The style whose colours the film is in (palettes.ts): the mandala's night for every personal greeting. */
  private palStyle: FilmStyleId = "mandala";
  private pal: FilmPalette = paletteOf("mandala");
  private tint: (rgb: Rgb) => Rgb = (rgb) => rgb;
  /** In stage mode, the box the page gave (canvas pixels). */
  private region: Rect = { x: 0, y: 0, w: 0, h: 0 };
  /** The backdrop's style, and the one it is fading from since `at` (set on the next frame). */
  private ambience: { style: FilmStyleId; from: FilmStyleId | null; at: number; pending: boolean; drawn: boolean } = {
    style: "mandala",
    from: null,
    at: 0,
    pending: false,
    drawn: false,
  };
  private stars: Star[] = [];
  /** The spark signature's workings: each logo's plate per style, the year's figures, a spark's head. */
  private plates = new WeakMap<Signature, { art: LogoArt; plate: Plate }>();
  private glyphs: ReadonlyArray<readonly [number, number]> | null = null;
  private sprite: { style: FilmStyleId; canvas: HTMLCanvasElement } | null = null;
  private dialSprite: HTMLCanvasElement | null = null;
  private roseSprite: HTMLCanvasElement | null = null;
  private orbitSprite: HTMLCanvasElement | null = null;
  private bursts: Burst[] = [];
  private nameText: TextLines | null = null;
  private wishText: TextLines | null = null;
  private senderText: { prefix: string; name: string; size: number } | null = null;
  private closingText: TextLines = { lines: [CLOSING_LINE], size: 32 };
  /** A business's greeting: its name for the sign-off, and its email (only if it chose to show it). */
  private businessText: TextLines | null = null;
  private emailText: { text: string; size: number } | null = null;
  private readonly markPath: Path2D | null;
  private readonly hours = hourTimes();

  constructor(canvas: HTMLCanvasElement, mode: RenderMode) {
    this.canvas = canvas;
    this.ctx = ctx2d(canvas);
    this.mode = mode;
    let mark: Path2D | null = null;
    try {
      mark = new Path2D(MARK_PATH);
    } catch {
      mark = null;
    }
    this.markPath = mark;
  }

  private get faded() {
    return this.data.look === FADED_LOOK;
  }

  /** The studio's backdrop: the night alone, dressed for a film style (ambience.ts). */
  private get bare() {
    return isNightLook(this.data.look);
  }

  /** A business's film style, if it chose one other than the mandala (shared/filmStyles.ts). */
  private get style(): FilmStyle | null {
    return this.faded ? null : (FILM_STYLE_SCENES[filmStyleOf(this.data.look)] ?? null);
  }

  setData(data: SceneData) {
    const seedChanged = data.seed !== this.data.seed || this.bursts.length === 0;
    this.data = { ...data };
    if (this.bare) {
      const amb = this.ambience;
      const style = nightStyleOf(data.look);
      if (style !== amb.style) {
        amb.from = amb.drawn ? amb.style : null;
        amb.style = style;
        amb.pending = amb.drawn;
      }
    }
    // the colours: the studio's backdrop takes the style being shown, an expired greeting the quiet night
    const palStyle = this.bare ? nightStyleOf(data.look) : this.faded ? "mandala" : filmStyleOf(data.look);
    const palChanged = palStyle !== this.palStyle;
    if (palChanged) {
      this.palStyle = palStyle;
      this.pal = paletteOf(palStyle);
      this.tint = makeTint(this.pal, SCENE_GOLD, SCENE_CHAMP, SCENE_PALE);
    }
    if (seedChanged || palChanged) this.bursts = filmBursts(data.seed).map((b, i) => this.colourBurst(b, i));
    if (seedChanged) this.buildStars();
    this.layoutText();
  }

  /** A burst in the palette's colours: each takes the next of them, its inner shell the one after. */
  private colourBurst(b: Burst, i: number): Burst {
    const fw = this.pal.fireworks;
    if (!fw || fw.length < 2) return b;
    return { ...b, colors: [fw[i % fw.length], fw[(i + 1) % fw.length]] };
  }

  /**
   * Size the renderer. In play mode `region` is the 9:16 frame (contain-fit by
   * default); in stage mode it is the box the mandala and the name should fill.
   */
  resize(width: number, height: number, region?: Rect) {
    this.W = Math.max(2, Math.round(width));
    this.H = Math.max(2, Math.round(height));
    this.canvas.width = this.W;
    this.canvas.height = this.H;
    if (this.mode === "play") {
      const r = region ?? containRect(this.W, this.H, FRAME_W / FRAME_H);
      this.s = r.w / FRAME_W;
      this.ox = r.x;
      this.oy = r.y;
    } else {
      const r = region && region.w > 4 && region.h > 4 ? region : { x: 0, y: 0, w: this.W, h: this.H };
      this.region = region && region.w > 4 && region.h > 4 ? region : { x: 0, y: 0, w: 0, h: 0 };
      this.s = Math.min(r.w / STAGE_BOX.w, r.h / STAGE_BOX.h);
      this.ox = r.x + (r.w - STAGE_BOX.w * this.s) / 2 - STAGE_BOX.x * this.s;
      this.oy = r.y + (r.h - STAGE_BOX.h * this.s) / 2 - STAGE_BOX.y * this.s;
    }
    this.skies.clear();
    this.dialSprite = this.roseSprite = this.orbitSprite = null;
    this.buildStars();
    this.layoutText();
  }

  private X(x: number) {
    return this.ox + x * this.s;
  }
  private Y(y: number) {
    return this.oy + y * this.s;
  }

  // ——— The sky ———

  /** A style's sky, drawn once per size; only the ones on screen are kept. */
  private skyFor(style: FilmStyleId): HTMLCanvasElement {
    let sky = this.skies.get(style);
    if (!sky) {
      const keep = new Set<FilmStyleId>([style, this.palStyle, this.ambience.style, ...(this.ambience.from ? [this.ambience.from] : [])]);
      for (const k of [...this.skies.keys()]) if (!keep.has(k)) this.skies.delete(k);
      sky = this.buildSky(paletteOf(style));
      this.skies.set(style, sky);
    }
    return sky;
  }

  /** The night itself: the palette's sky deepening upward, a faint warm haze at the foot. */
  private buildSky(pal: FilmPalette): HTMLCanvasElement {
    const { W, H } = this;
    const sky = makeCanvas(W, H);
    const c = ctx2d(sky);
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, pal.sky[0]);
    g.addColorStop(0.45, pal.sky[1]);
    g.addColorStop(0.8, pal.sky[2]);
    g.addColorStop(1, pal.sky[3]);
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    // Veils of deeper colour, so the sky has distance rather than a flat fill.
    const rand = mulberry32(2027);
    for (let i = 0; i < 3; i++) {
      const x = W * (0.15 + rand() * 0.7);
      const y = H * (0.1 + rand() * 0.5);
      const r = Math.max(W, H) * (0.35 + rand() * 0.25);
      const v = c.createRadialGradient(x, y, 0, x, y, r);
      v.addColorStop(0, rgba(pal.veil, 0.16 + rand() * 0.08));
      v.addColorStop(1, rgba(pal.veil, 0));
      c.fillStyle = v;
      c.fillRect(0, 0, W, H);
    }
    const haze = c.createLinearGradient(0, H * 0.82, 0, H);
    haze.addColorStop(0, rgba(pal.haze, 0));
    haze.addColorStop(1, rgba(pal.haze, pal.hazeA));
    c.fillStyle = haze;
    c.fillRect(0, H * 0.82, W, H * 0.18);
    // A whisper of grain keeps the gradient from banding in the video.
    try {
      const img = c.getImageData(0, 0, W, H);
      const d = img.data;
      const n = mulberry32(91);
      for (let i = 0; i < d.length; i += 4) {
        const k = (n() - 0.5) * 3;
        d[i] += k;
        d[i + 1] += k;
        d[i + 2] += k;
      }
      c.putImageData(img, 0, 0);
    } catch {
      // a tainted or oversized canvas just goes without grain
    }
    return sky;
  }

  /** Stars across the whole canvas, in three depths, placed once per greeting and size. */
  private buildStars() {
    if (this.W < 4) return;
    const { W, H, s } = this;
    const rand = mulberry32(this.data.seed * 7 + 2027);
    const area = (W * H) / (s * s);
    const count = Math.round(Math.min(720, Math.max(140, area / 5200)));
    this.stars = Array.from({ length: count }, (_, i) => {
      const depth = rand();
      const near = depth > 0.9;
      const mid = depth > 0.6;
      return {
        x: rand() * W,
        y: rand() * H,
        r: near ? 1.5 + rand() * 1.0 : mid ? 1.0 + rand() * 0.6 : 0.6 + rand() * 0.5,
        a: near ? 0.65 + rand() * 0.35 : mid ? 0.4 + rand() * 0.4 : 0.22 + rand() * 0.35,
        w: 0.6 + rand() * 2.4,
        ph: rand() * Math.PI * 2,
        v: near ? 15 : mid ? 8 : 3.5,
        glint: near && i % 9 === 0,
      };
    });
  }

  private drawStars(c: CanvasRenderingContext2D, t: number) {
    const { H, s } = this;
    const stage = this.mode === "stage";
    const dim = this.faded ? 0.55 : 1;
    // A slow tilt up into the sky as the film opens; on the page, a lazy drift.
    const travel = stage ? t * 0.6 : t + 4 * ease.out(clamp01(t / 5));
    const fade = stage ? ease.out(seg(t, STAGE_T.sky)) : ease.out(seg(t, T.sky));
    if (fade <= 0) return;
    c.save();
    c.globalCompositeOperation = "lighter";
    for (const st of this.stars) {
      let y = (st.y + travel * st.v * s) % H;
      if (y < 0) y += H;
      const tw = 0.62 + 0.38 * Math.sin(t * st.w * (this.faded ? 0.5 : 1) + st.ph);
      const a = st.a * tw * fade * dim;
      const r = Math.max(0.55, st.r * s);
      c.fillStyle = rgba(this.pal.star, a);
      if (r < 1.3) c.fillRect(st.x - r, y - r, r * 2, r * 2);
      else {
        c.beginPath();
        c.arc(st.x, y, r, 0, Math.PI * 2);
        c.fill();
      }
      if (st.glint) {
        // a four-point glint on the brightest few
        const L = r * (5 + 3 * tw);
        c.strokeStyle = rgba(this.pal.white, a * 0.55);
        c.lineWidth = Math.max(0.6, 0.7 * s);
        c.beginPath();
        c.moveTo(st.x - L, y);
        c.lineTo(st.x + L, y);
        c.moveTo(st.x, y - L);
        c.lineTo(st.x, y + L);
        c.stroke();
      }
    }
    c.restore();
  }

  // ——— The mandala ———

  private build(t: number): Build {
    if (this.faded) return { dial: 1, ticks: 1, rose: Array(12).fill(1), inner: 1, orbit: 1, year: 1, complete: true };
    const S = this.mode === "stage" ? STAGE_T : T;
    const [ra, rb] = S.rosette;
    const step = this.mode === "stage" ? 0.1 : 0.13;
    const dur = rb - ra - 11 * step;
    const rose = Array.from({ length: 12 }, (_, k) => ease.inOut(clamp01((t - ra - k * step) / dur)));
    const b = {
      dial: ease.inOut(seg(t, S.dial)),
      ticks: seg(t, S.ticks),
      rose,
      inner: ease.inOut(seg(t, S.inner)),
      orbit: seg(t, S.orbit),
      year: ease.out(seg(t, S.year)),
    };
    return { ...b, complete: b.dial >= 1 && b.ticks >= 1 && rose[11] >= 1 && b.inner >= 1 && b.orbit >= 1 };
  }

  /** A line of light: a soft wide wash under a fine bright core. */
  private glow(c: CanvasRenderingContext2D, path: () => void, lw: number, a = 1) {
    c.lineCap = "round";
    c.strokeStyle = `rgba(255,196,104,${0.12 * a})`;
    c.lineWidth = lw * 4.4;
    c.beginPath();
    path();
    c.stroke();
    c.strokeStyle = `rgba(255,231,170,${0.92 * a})`;
    c.lineWidth = lw;
    c.beginPath();
    path();
    c.stroke();
  }

  /** The bright head of a line that is still being drawn. */
  private head(c: CanvasRenderingContext2D, x: number, y: number, s: number, a = 1) {
    const r = 16 * s;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255,250,232,${0.95 * a})`);
    g.addColorStop(0.3, `rgba(255,216,107,${0.45 * a})`);
    g.addColorStop(1, "rgba(255,216,107,0)");
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }

  /** The dial: two rings, sixty ticks, and the double ring that frames the year. Fixed, like a clock face. */
  private drawDial(c: CanvasRenderingContext2D, cx: number, cy: number, s: number, b: Build) {
    const top = -Math.PI / 2;
    const arc = (r: number, p: number, lw: number) => {
      if (p <= 0) return;
      this.glow(c, () => c.arc(cx, cy, r * s, top, top + Math.PI * 2 * p), lw * s);
      if (p < 1) this.head(c, cx + Math.cos(top + Math.PI * 2 * p) * r * s, cy + Math.sin(top + Math.PI * 2 * p) * r * s, s);
    };
    arc(R.out, b.dial, 2.6);
    arc(R.out2, clamp01(b.dial * 1.15 - 0.15), 1.2);
    const shown = b.ticks * 60;
    for (let i = 0; i < 60; i++) {
      const a = clamp01(shown - i);
      if (a <= 0) break;
      const hour = i % 5 === 0;
      const ang = top + (i * Math.PI) / 30;
      const r1 = R.tick * s;
      const r2 = (hour ? R.tickHour : R.tickMinor) * s;
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      this.glow(
        c,
        () => {
          c.moveTo(cx + cos * r1, cy + sin * r1);
          c.lineTo(cx + cos * r2, cy + sin * r2);
        },
        (hour ? 3 : 1.5) * s,
        a * (hour ? 1 : 0.75),
      );
    }
    arc(R.inner, b.inner, 2.2);
    arc(R.inner2, clamp01(b.inner * 1.2 - 0.2), 1.1);
  }

  /** Twelve circles round the year, overlapping into petals; it turns slowly once drawn. */
  private drawRosette(c: CanvasRenderingContext2D, cx: number, cy: number, s: number, b: Build, rot: number) {
    for (let k = 0; k < 12; k++) {
      const p = b.rose[k];
      if (p <= 0) continue;
      const phi = -Math.PI / 2 + (k * Math.PI) / 6 + rot;
      const x = cx + Math.cos(phi) * R.rose * s;
      const y = cy + Math.sin(phi) * R.rose * s;
      const start = phi + Math.PI; // from the point nearest the year
      const end = start + Math.PI * 2 * p;
      this.glow(c, () => c.arc(x, y, R.roseR * s, start, end), 1.7 * s, 0.9);
      if (p < 1) this.head(c, x + Math.cos(end) * R.roseR * s, y + Math.sin(end) * R.roseR * s, s, 0.8);
    }
  }

  /** An outer orbit of starlight dots, turning against the rosette. */
  private drawOrbit(c: CanvasRenderingContext2D, cx: number, cy: number, s: number, p: number, rot: number) {
    if (p <= 0) return;
    c.fillStyle = "rgba(246,241,231,0.55)";
    const shown = p * ORBIT_DOTS;
    c.beginPath();
    for (let i = 0; i < ORBIT_DOTS; i++) {
      const a = clamp01(shown - i);
      if (a <= 0) break;
      const ang = -Math.PI / 2 + (i * Math.PI * 2) / ORBIT_DOTS + rot;
      const r = (i % 6 === 0 ? 2.6 : 1.6) * s * a;
      const x = cx + Math.cos(ang) * R.orbit * s;
      const y = cy + Math.sin(ang) * R.orbit * s;
      c.moveTo(x + r, y);
      c.arc(x, y, r, 0, Math.PI * 2);
    }
    c.fill();
  }

  /** Once drawn, the mandala's parts are kept as sprites and only turned. */
  private buildSprites() {
    const s = this.s;
    const size = Math.ceil(2 * (R.orbit + 40) * s);
    const full: Build = { dial: 1, ticks: 1, rose: Array(12).fill(1), inner: 1, orbit: 1, year: 1, complete: true };
    const make = (paint: (c: CanvasRenderingContext2D, m: number) => void) => {
      const cv = makeCanvas(size, size);
      const c = ctx2d(cv);
      c.globalCompositeOperation = "lighter";
      paint(c, size / 2);
      return cv;
    };
    this.dialSprite = make((c, m) => this.drawDial(c, m, m, s, full));
    this.roseSprite = make((c, m) => this.drawRosette(c, m, m, s, full, 0));
    this.orbitSprite = make((c, m) => this.drawOrbit(c, m, m, s, 1, 0));
  }

  private drawMandala(c: CanvasRenderingContext2D, t: number, b: Build, level: number) {
    const s = this.s;
    const cx = this.X(C.x);
    const cy = this.Y(C.y);
    const rot = t * TURN;
    c.save();
    c.globalCompositeOperation = "lighter";
    c.globalAlpha = level;
    if (b.complete) {
      if (!this.dialSprite) this.buildSprites();
      const half = this.dialSprite!.width / 2;
      c.drawImage(this.dialSprite!, cx - half, cy - half);
      for (const [sprite, angle] of [
        [this.roseSprite!, rot],
        [this.orbitSprite!, -rot * 0.6],
      ] as const) {
        c.save();
        c.translate(cx, cy);
        c.rotate(angle);
        c.drawImage(sprite, -half, -half);
        c.restore();
      }
    } else {
      this.drawDial(c, cx, cy, s, b);
      this.drawRosette(c, cx, cy, s, b, rot);
      this.drawOrbit(c, cx, cy, s, b.orbit, -rot * 0.6);
    }
    c.restore();
  }

  /** A glint that slowly orbits the dial once the hour has struck: the clockwork, alive. */
  private drawGlint(c: CanvasRenderingContext2D, t: number, a: number) {
    if (a <= 0) return;
    const s = this.s;
    const cx = this.X(C.x);
    const cy = this.Y(C.y);
    const g = -Math.PI / 2 + t * 0.7;
    c.save();
    c.globalCompositeOperation = "lighter";
    for (let i = 0; i < 6; i++) {
      const k = 1 - i / 6;
      this.glow(c, () => c.arc(cx, cy, R.out * s, g - (i + 1) * 0.09, g - i * 0.09), 2.6 * s, 0.55 * a * k);
    }
    c.restore();
  }

  /** The twelve hour jewels round the dial: dim until the bead lights them. */
  private drawJewels(c: CanvasRenderingContext2D, t: number, appear: number) {
    if (appear <= 0) return;
    const s = this.s;
    const stage = this.mode === "stage";
    const cx = this.X(C.x);
    const cy = this.Y(C.y);
    c.save();
    c.globalCompositeOperation = "lighter";
    for (let i = 0; i < 12; i++) {
      // i = 0 is twelve o'clock; it lights last, at midnight.
      const hour = i === 0 ? 12 : i;
      let lit: number;
      if (this.faded) lit = 0;
      else if (stage) {
        const [a, b] = STAGE_T.jewels;
        lit = clamp01((t - (a + ((hour - 1) / 11) * (b - a))) / 0.25);
      } else lit = clamp01((t - this.hours[hour - 1]) / 0.12);
      const ang = -Math.PI / 2 + (i * Math.PI) / 6;
      const x = cx + Math.cos(ang) * R.jewel * s;
      const y = cy + Math.sin(ang) * R.jewel * s;
      const flare = lit > 0 && !stage ? Math.max(0, 1 - (t - this.hours[hour - 1]) / 0.6) : lit > 0 && lit < 1 ? 1 - lit : 0;
      const size = (i === 0 ? 15 : 11) * s * (1 + flare * 0.8);
      if (lit > 0) {
        const R0 = (i === 0 ? 70 : 40) * s * (1 + flare);
        const g = c.createRadialGradient(x, y, 0, x, y, R0);
        g.addColorStop(0, rgba(CHAMPAGNE, 0.5 * lit * appear));
        g.addColorStop(1, rgba(CHAMPAGNE, 0));
        c.fillStyle = g;
        c.fillRect(x - R0, y - R0, R0 * 2, R0 * 2);
      }
      // a four-point star: long on the radius, narrow across
      c.save();
      c.translate(x, y);
      c.rotate(ang + Math.PI / 2);
      c.beginPath();
      c.moveTo(0, -size);
      c.quadraticCurveTo(size * 0.16, -size * 0.16, size * 0.55, 0);
      c.quadraticCurveTo(size * 0.16, size * 0.16, 0, size);
      c.quadraticCurveTo(-size * 0.16, size * 0.16, -size * 0.55, 0);
      c.quadraticCurveTo(-size * 0.16, -size * 0.16, 0, -size);
      c.closePath();
      c.fillStyle = lit > 0 ? rgba(lerpRgb([200, 190, 170], [255, 236, 180], lit), (0.35 + 0.65 * lit) * appear) : `rgba(246,241,231,${0.3 * appear})`;
      c.fill();
      c.restore();
    }
    c.restore();
  }

  /** The hour bead running the dial, with a comet's tail. */
  private drawBead(c: CanvasRenderingContext2D, t: number) {
    if (this.mode === "stage" || this.faded) return;
    if (t < T.count[0] || t > MIDNIGHT + 0.05) return;
    const s = this.s;
    const cx = this.X(C.x);
    const cy = this.Y(C.y);
    const th = -Math.PI / 2 + Math.PI * 2 * beadTurn(t);
    const tail = 0.9 * clamp01((t - T.count[0]) / 0.4);
    c.save();
    c.globalCompositeOperation = "lighter";
    for (let i = 0; i < 12; i++) {
      const k = 1 - i / 12;
      this.glow(c, () => c.arc(cx, cy, R.out * s, th - ((i + 1) * tail) / 12, th - (i * tail) / 12), 3.4 * s, 0.7 * k * k);
    }
    const x = cx + Math.cos(th) * R.out * s;
    const y = cy + Math.sin(th) * R.out * s;
    const r = 30 * s;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "rgba(255,252,240,1)");
    g.addColorStop(0.25, "rgba(255,226,150,0.7)");
    g.addColorStop(1, "rgba(255,216,107,0)");
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
    c.restore();
  }

  /** The business's logo, once it has loaded. */
  private logo(): LogoArt | null {
    const url = this.data.branding?.logoUrl;
    return url ? (logoNow(url) ?? null) : null;
  }

  /**
   * The year: 2026 until midnight, when the 6 rolls over to a 7. At the heart of the dial,
   * or where a film style puts it. `ink` turns it to a silhouette against light behind it.
   */
  private drawYear(c: CanvasRenderingContext2D, t: number, appear: number, at = MANDALA_YEAR, out: readonly [number, number] = YEAR_OUT, ink = 0) {
    // A business's logo takes the year's place: after midnight in the film, from the start on the maker's stage.
    if (this.logo()) appear *= this.mode === "stage" ? 0 : 1 - ease.out(seg(t, out));
    if (appear <= 0) return;
    const s = this.s;
    const stage = this.mode === "stage";
    const roll = stage || this.faded ? 1 : ease.inOut(seg(t, T.roll));
    const lit = this.faded ? 0 : stage ? 1 : ease.out(seg(t, [MIDNIGHT, MIDNIGHT + 0.5]));
    const size = at.size * s;
    const cx = this.X(at.x);
    const base = this.Y(at.y) + size * 0.34;
    c.save();
    c.font = `600 ${size}px ${FONT_DISPLAY}`;
    c.textBaseline = "alphabetic";
    c.textAlign = "left";
    const w202 = c.measureText("202").width;
    const w6 = c.measureText("6").width;
    const w7 = c.measureText("7").width;
    const total = w202 + lerp(w6, w7, roll);
    const left = cx - total / 2;
    const pal = this.pal;
    const color = rgba(lerpRgb(lerpRgb(hexRgb(pal.ink), hexRgb(pal.name), lit), this.tint(SILHOUETTE), ink), (this.faded ? 0.3 : lerp(0.86 + 0.14 * lit, 1, ink)) * appear);
    if (ink > 0) {
      c.shadowColor = rgba(pal.white, 0.6 * ink * appear);
      c.shadowBlur = 34 * s;
    } else if (lit > 0) {
      c.shadowColor = rgba(pal.glow, 0.55 * lit * appear);
      c.shadowBlur = 26 * s;
    }
    c.fillStyle = color;
    c.fillText("202", left, base);
    // the last digit, in its own window, rolling up
    c.beginPath();
    c.rect(left + w202 - 4 * s, base - size * 0.86, Math.max(w6, w7) + 12 * s, size * 1.08);
    c.clip();
    if (roll < 1) {
      c.globalAlpha = 1 - roll;
      c.fillText("6", left + w202, base - roll * size * 0.9);
    }
    if (roll > 0) {
      c.globalAlpha = roll;
      c.fillText("7", left + w202, base + (1 - roll) * size * 0.9);
    }
    c.restore();
  }

  /** Where the badge is: the mandala's centre, or wherever and however a film style brings it in. */
  private badgePose(t: number, ft: number): BadgePose {
    const stage = this.mode === "stage";
    const st = this.style;
    if (!st) return scaleIn(C.x, C.y, t, stage ? STAGE_T.year : LOGO_IN);
    const pose = st.badge(ft);
    if (!stage) return pose;
    // on the maker's stage it rests in its place, growing in as the year would
    const ap = seg(t, STAGE_T.year);
    return {
      ...pose,
      r: pose.r * lerp(0.55, 1, ease.expo(ap)),
      shown: pose.shown * ease.out(clamp01(ap * 1.5)),
      pulse: pose.pulse < 0 ? -1 : seg(t, [STAGE_T.year[0] + 0.25, STAGE_T.year[0] + 1.5]),
    };
  }

  /**
   * The business's logo, written in sparks: the spark signature (Signature, styles.ts).
   * The year breaks into sparks. They trace the logo's own edges, and the logo lands on a
   * plate shaped to fit it (plate.ts). The rays flare and the rim's ticks light in one
   * sweep, then one sweep of light crosses the plate. On the maker's stage the plate simply
   * rests, with no sparks.
   */
  private drawBadge(c: CanvasRenderingContext2D, pose: BadgePose, t: number, ft: number) {
    const art = this.logo();
    if (!art || this.faded) return;
    const st = this.style;
    const sign = st ? st.sign : MANDALA_SIGN;
    const plate = this.plateOf(art, sign);
    const stage = this.mode === "stage";
    const L = sign.land;
    // the sheen crosses once as the logo lands, then every 6 s on the held last frame
    const sheen = (from: number) => (t < from ? 0 : ((t - from) % 6) / 0.7);
    let beat: Beat;
    if (stage) {
      if (pose.shown <= 0) return;
      beat = { fill: pose.shown, resolve: pose.shown, rays: 0.32 * pose.shown, ticks: 1, pulse: pose.pulse, sheen: sheen(STAGE_T.year[1] + 0.3) };
    } else {
      const up = seg(ft, [L + 0.3, L + 0.5]);
      beat = {
        fill: ease.out(seg(ft, [L + 0.05, L + 0.45])),
        resolve: ease.out(seg(ft, [L + 0.12, L + 0.5])),
        rays: up < 1 ? ease.out(up) : lerp(1, 0.32, ease.inOut(seg(ft, [L + 0.6, L + 1.5]))),
        ticks: seg(ft, [L + 0.3, L + 0.95]),
        pulse: pose.pulse < 0 ? -1 : seg(ft, [L + 0.3, L + 1.3]),
        sheen: sheen(L + 0.65),
      };
    }
    c.save();
    if (pose.clip) {
      // a window it rises inside (the path is in frame units)
      c.save();
      c.translate(this.ox, this.oy);
      c.scale(this.s, this.s);
      c.beginPath();
      pose.clip(c);
      c.restore();
      c.clip();
    }
    if (beat.fill > 0) this.drawPlate(c, art, plate, pose, beat, t);
    if (!stage) {
      const origin = sign.origin ?? st?.year ?? MANDALA_YEAR;
      const poseAt = st ? (f: number) => st.badge(f) : (f: number) => scaleIn(C.x, C.y, f, LOGO_IN);
      this.drawSparks(c, art, plate, sign, origin, poseAt, ft);
    }
    c.restore();
  }

  /** The plate for this logo in this style's room, worked out once. */
  private plateOf(art: LogoArt, sign: Signature): Plate {
    const known = this.plates.get(sign);
    if (known && known.art === art) return known.plate;
    const plate = plateFor(art.crop.w, art.crop.h, sign.room);
    this.plates.set(sign, { art, plate });
    return plate;
  }

  /**
   * The plate, from the back: its glow, the crown of rays, the plate itself filling from
   * its centre, the logo, the sheen, then the rim (a burnished line, engraved ticks that
   * turn once a minute, a hairline) and the ring of light that breaks outward as it lands.
   * Drawn in frame units about the plate's centre, turned and scaled with the pose.
   */
  private drawPlate(c: CanvasRenderingContext2D, art: LogoArt, plate: Plate, pose: BadgePose, beat: Beat, t: number) {
    const s = this.s;
    const k = pose.r / pose.R;
    const pal = this.pal;
    const cream = pose.tone === "cream";
    const tone = cream ? CREAM : pose.tone === "warm" ? LANTERN_GLOW : pal.glow;
    const line = cream ? CREAM : pal.line;
    const u = plate.unit;
    const { fill } = beat;
    const shape = (grow = 0) => {
      c.beginPath();
      tracePlate(c, plate, grow);
    };
    c.save();
    c.translate(this.X(pose.x), this.Y(pose.y));
    if (pose.rot) c.rotate(pose.rot);
    c.scale(s * k, s * k);

    // the glow it sits in, shaped like the plate, breathing
    c.globalCompositeOperation = "lighter";
    const breathe = 0.85 + 0.15 * Math.sin(t * 1.3);
    c.save();
    c.scale(plate.hw + 0.9 * u, plate.hh + 0.9 * u);
    const halo = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    halo.addColorStop(0.3, rgba(tone, 0.34 * fill * breathe));
    halo.addColorStop(0.62, rgba(tone, 0.1 * fill * breathe));
    halo.addColorStop(1, rgba(tone, 0));
    c.fillStyle = halo;
    c.fillRect(-1, -1, 2, 2);
    c.restore();

    // the crown: twelve rays, long and short, flaring as it lands, then resting at a third.
    // They stop short of the words (WORDS_TOP), as the ring of light does.
    const room = (WORDS_TOP - pose.y) / k;
    if (beat.rays > 0.01) {
      c.lineCap = "round";
      c.lineWidth = 0.022 * u;
      for (let j = 0; j < 12; j++) {
        const a = -Math.PI / 2 + (j * Math.PI) / 6;
        const r0 = plateReach(plate, a, (RIM.hair + 0.09) * u);
        const cos = Math.cos(a);
        const sin = Math.sin(a);
        let r1 = r0 + (j % 2 ? 0.36 : 0.52) * u * (0.75 + 0.25 * beat.rays);
        if (sin > 0.01) r1 = Math.min(r1, room / sin);
        if (r1 - r0 < 0.15 * u) continue;
        const g = c.createLinearGradient(cos * r0, sin * r0, cos * r1, sin * r1);
        g.addColorStop(0, rgba(tone, 0.85 * beat.rays * fill));
        g.addColorStop(1, rgba(tone, 0));
        c.strokeStyle = g;
        c.beginPath();
        c.moveTo(cos * r0, sin * r0);
        c.lineTo(cos * r1, sin * r1);
        c.stroke();
      }
    }
    c.globalCompositeOperation = "source-over";

    if (pose.drop) {
      // pressed on like a seal
      c.save();
      c.shadowColor = `rgba(0,0,0,${0.4 * fill})`;
      c.shadowBlur = 42 * s * k;
      c.shadowOffsetY = 18 * s * k;
      c.globalAlpha = fill;
      c.fillStyle = art.disc;
      shape();
      c.fill();
      c.restore();
    }

    // the plate, filling from its centre, and the logo on it
    c.save();
    shape();
    c.clip();
    if (fill < 1) {
      c.beginPath();
      c.arc(0, 0, fill * Math.hypot(plate.hw, plate.hh) + 1, 0, Math.PI * 2);
      c.clip();
    }
    const box = (pad: number) => [-plate.hw - pad, -plate.hh - pad, 2 * (plate.hw + pad), 2 * (plate.hh + pad)] as const;
    c.fillStyle = art.disc;
    if (art.ground) {
      // a background that shades: the same shading, lined up with the logo's own top and foot
      const { y, h } = plate.logo;
      const fh = h * pose.lift;
      const top = y - fh / 2 - (art.crop.y / art.crop.h) * fh;
      const foot = top + (art.height / art.crop.h) * fh;
      const g = c.createLinearGradient(0, top, 0, foot);
      g.addColorStop(0, art.ground.top);
      g.addColorStop(1, art.ground.bottom);
      c.fillStyle = g;
    }
    c.fillRect(...box(2));
    // enamel: a touch lighter at the top, a touch deeper at the foot
    const enamel = c.createLinearGradient(0, -plate.hh, 0, plate.hh);
    enamel.addColorStop(0, "rgba(255,255,255,0.10)");
    enamel.addColorStop(0.5, "rgba(255,255,255,0)");
    enamel.addColorStop(1, "rgba(0,0,0,0.10)");
    // A logo on a background of its own is the plate's whole face: the plate is that colour, the
    // logo's edges melt into it (its feathered face), and the enamel lies over both, so no box shows.
    if (!art.solid) {
      c.fillStyle = enamel;
      c.fillRect(...box(2));
    }
    if (beat.resolve > 0) {
      const { x, y, w, h } = plate.logo;
      const lift = pose.lift;
      c.globalAlpha = beat.resolve;
      c.imageSmoothingEnabled = true;
      c.imageSmoothingQuality = "high";
      const { crop } = art;
      if (art.face) c.drawImage(art.face, x - (w * lift) / 2, y - (h * lift) / 2, w * lift, h * lift);
      else c.drawImage(art.image, crop.x, crop.y, crop.w, crop.h, x - (w * lift) / 2, y - (h * lift) / 2, w * lift, h * lift);
      c.globalAlpha = 1;
    }
    if (art.solid) {
      c.fillStyle = enamel;
      c.fillRect(...box(2));
    }
    // the light it lands in, a warm wash giving way to the logo
    const flash = fill * (1 - beat.resolve);
    if (flash > 0.01) {
      const R0 = Math.hypot(plate.hw, plate.hh);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, R0);
      g.addColorStop(0, rgba(pal.white, 0.5 * flash));
      g.addColorStop(0.6, rgba(tone, 0.35 * flash));
      g.addColorStop(1, rgba(tone, 0.2 * flash));
      c.fillStyle = g;
      c.fillRect(...box(2));
    }
    // one sweep of light across it
    if (beat.sheen > 0 && beat.sheen < 1) {
      const reach = plate.hw + plate.hh;
      const x = lerp(-reach, reach, ease.inOut(beat.sheen));
      const band = 0.16 * u + 0.08 * plate.hw;
      c.rotate((24 * Math.PI) / 180);
      const g = c.createLinearGradient(x - band, 0, x + band, 0);
      g.addColorStop(0, "rgba(255,255,255,0)");
      g.addColorStop(0.5, "rgba(255,255,255,0.45)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = g;
      c.fillRect(x - band, -2 * reach, band * 2, 4 * reach);
    }
    c.restore();

    // the rim: a burnished line, burnished champagne (or moonlight)
    let ring: string | CanvasGradient;
    if (cream) ring = rgba(CREAM, fill);
    else {
      ring = c.createLinearGradient(-plate.hw, -plate.hh, plate.hw, plate.hh);
      ring.addColorStop(0, rgba(pal.white, fill));
      ring.addColorStop(0.45, rgba(pal.glow, fill));
      ring.addColorStop(1, rgba(pal.edge, fill));
    }
    c.save();
    c.shadowColor = rgba(tone, 0.7 * fill);
    c.shadowBlur = 18 * s * k;
    c.strokeStyle = ring;
    c.lineWidth = 0.03 * u;
    shape(RIM.line * u);
    c.stroke();
    c.restore();
    // engraved ticks, every fifth longer like a clock's, lit in one sweep, turning once a minute, a glint going round
    const tickAt = RIM.ticks * u;
    const count = Math.max(24, Math.round((platePerimeter(plate, tickAt) * 60) / (Math.PI * 2 * (u + tickAt))));
    const glint = (t / 7) % 1;
    c.lineWidth = 0.016 * u;
    c.lineCap = "butt";
    for (let j = 0; j < count; j++) {
      const q = j / count;
      const at = q + t / 60;
      const lit = clamp01((beat.ticks * 1.25 - q) / 0.25);
      const off = ((((at - glint) % 1) + 1.5) % 1) - 0.5;
      const near = Math.max(0, 1 - Math.abs(off) * 8);
      const p = platePoint(plate, at, tickAt);
      const len = (j % 5 === 0 ? 0.045 : 0.028) * u;
      c.strokeStyle = rgba(line, fill * (0.26 + 0.5 * lit + 0.24 * near));
      c.beginPath();
      c.moveTo(p.x - p.nx * len, p.y - p.ny * len);
      c.lineTo(p.x + p.nx * len, p.y + p.ny * len);
      c.stroke();
    }
    c.strokeStyle = rgba(line, 0.55 * fill);
    c.lineWidth = 0.012 * u;
    shape(RIM.hair * u);
    c.stroke();

    // one ring of light breaks outward as it lands (where there is room above the words)
    const pulse = beat.pulse;
    const far = Math.min(1.2 * u, room - plate.hh);
    if (pulse > 0 && pulse < 1 && far > (RIM.hair + 0.15) * u) {
      c.globalCompositeOperation = "lighter";
      c.strokeStyle = rgba(tone, 0.6 * (1 - pulse));
      c.lineWidth = Math.max(0.006 * u, 0.025 * u * (1 - pulse));
      shape(lerp(RIM.hair * u, far, ease.out(pulse)));
      c.stroke();
    }
    c.restore();
  }

  /**
   * The year's sparks. Each breaks from a point of the year's figures and flies out, then
   * home to its own point on the logo's edge, following the badge if it moves. It lands
   * with a flash and holds there, so the logo is traced in light, until the logo itself
   * shows. They land in order round the logo, in one sweep.
   */
  private drawSparks(
    c: CanvasRenderingContext2D,
    art: LogoArt,
    plate: Plate,
    sign: Signature,
    origin: { x: number; y: number; size: number },
    poseAt: (ft: number) => BadgePose,
    ft: number,
  ) {
    const L = sign.land;
    const pts = art.outline;
    const n = pts.length;
    if (ft < sign.from || !n) return;
    const hold = 1 - ease.out(seg(ft, [L + 0.3, L + 0.8]));
    if (hold <= 0) return;
    const s = this.s;
    const glyphs = this.yearGlyphs();
    const sprite = this.sparkSprite();
    const target = (i: number, f: number): [number, number] => {
      const pose = poseAt(f);
      const k = pose.r / pose.R;
      const lx = (plate.logo.x + pts[i][0] * plate.logo.w * pose.lift) * k;
      const ly = (plate.logo.y + pts[i][1] * plate.logo.h * pose.lift) * k;
      const cos = Math.cos(pose.rot);
      const sin = Math.sin(pose.rot);
      return [pose.x + lx * cos - ly * sin, pose.y + lx * sin + ly * cos];
    };
    c.save();
    c.globalCompositeOperation = "lighter";
    c.lineCap = "round";
    c.lineJoin = "round";
    for (let i = 0; i < n; i++) {
      const rnd = mulberry32(i * 7919 + this.data.seed * 31 + 11);
      const [gx, gy] = glyphs[Math.floor(rnd() * glyphs.length) % glyphs.length];
      const ox = origin.x + gx * origin.size;
      const oy = origin.y + gy * origin.size;
      const t0 = sign.from + 0.04 + 0.2 * rnd();
      const t1 = L - 0.3 + 0.42 * (i / n) + 0.06 * rnd();
      const fan = Math.atan2(gy * 2.2, gx) + (rnd() - 0.5) * 2.2;
      const out = 280 + 300 * rnd();
      if (ft < t0) continue;
      // out from the year, fanned, a little towards home; never down among the words
      const [fx, fy] = target(i, t1);
      const cx = Math.min(1040, Math.max(40, lerp(ox + Math.cos(fan) * out, (ox + fx) / 2, 0.15)));
      const cy = Math.min(1060, Math.max(40, lerp(oy + Math.sin(fan) * out, (oy + fy) / 2, 0.15)));
      const at = (f: number): [number, number] => {
        if (f >= t1) return target(i, f);
        const e = 1 - Math.pow(1 - clamp01((f - t0) / (t1 - t0)), 2.2);
        const [tx, ty] = target(i, f);
        const a = (1 - e) * (1 - e);
        const b = 2 * (1 - e) * e;
        const d = e * e;
        return [a * ox + b * cx + d * tx, a * oy + b * cy + d * ty];
      };
      const twinkle = 0.8 + 0.2 * Math.sin(ft * 11 + i * 1.7);
      if (ft < t1 + 0.09) {
        // its trail
        c.beginPath();
        for (let j = 0; j < 6; j++) {
          const f = ft - j * 0.018;
          if (f < t0) break;
          const [x, y] = at(f);
          if (j === 0) c.moveTo(this.X(x), this.Y(y));
          else c.lineTo(this.X(x), this.Y(y));
        }
        c.strokeStyle = rgba(this.pal.glow, 0.5 * hold);
        c.lineWidth = 2.6 * s;
        c.stroke();
      }
      const [hx, hy] = at(ft);
      const flash = ft >= t1 ? 1 - clamp01((ft - t1) / 0.22) : 0;
      const r = (ft < t1 ? 12 : 9 + 14 * flash) * s;
      c.globalAlpha = clamp01(hold * twinkle);
      c.drawImage(sprite, this.X(hx) - r, this.Y(hy) - r, r * 2, r * 2);
      c.globalAlpha = 1;
    }
    c.restore();
  }

  /** Where the sparks start: points of the year's figures, in ems from where drawYear anchors it. */
  private yearGlyphs(): ReadonlyArray<readonly [number, number]> {
    if (this.glyphs) return this.glyphs;
    const font = `600 100px ${FONT_DISPLAY}`;
    const pts: Array<[number, number]> = [];
    try {
      const W = 320;
      const H = 150;
      const base = 115;
      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const g = canvas.getContext("2d", { willReadFrequently: true });
      if (g) {
        g.font = font;
        g.textAlign = "center";
        g.textBaseline = "alphabetic";
        g.fillStyle = "#fff";
        g.fillText("2027", W / 2, base);
        const { data } = g.getImageData(0, 0, W, H);
        for (let y = 0; y < H; y += 3) for (let x = 0; x < W; x += 3) if (data[(y * W + x) * 4 + 3] > 140) pts.push([(x - W / 2) / 100, (y - base) / 100 + 0.34]);
      }
    } catch {
      // no canvas to read: they start from the year's middle
    }
    if (!pts.length) return [[0, 0]];
    // kept once the display face has loaded (until then these are a stand-in's figures)
    if (typeof document === "undefined" || !document.fonts || document.fonts.check(font)) this.glyphs = pts;
    return pts;
  }

  /** A spark's head: a white-hot core in the palette's light, drawn once per palette. */
  private sparkSprite(): HTMLCanvasElement {
    if (this.sprite?.style === this.palStyle) return this.sprite.canvas;
    const N = 64;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = N;
    const g = canvas.getContext("2d");
    if (g) {
      const grad = g.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2);
      grad.addColorStop(0, rgba(this.pal.white, 1));
      grad.addColorStop(0.16, rgba(this.pal.white, 0.95));
      grad.addColorStop(0.34, rgba(this.pal.glow, 0.42));
      grad.addColorStop(1, rgba(this.pal.glow, 0));
      g.fillStyle = grad;
      g.fillRect(0, 0, N, N);
    }
    this.sprite = { style: this.palStyle, canvas };
    return canvas;
  }

  /** Midnight: a ring of light breaks outward from the dial (or the style's centre), and the sky blinks gold. */
  private drawChime(c: CanvasRenderingContext2D, t: number, at = { x: C.x, y: C.y, r: R.out }) {
    if (this.mode === "stage" || this.faded) return;
    const u = seg(t, T.chime);
    if (u <= 0 || u >= 1) return;
    const s = this.s;
    const cx = this.X(at.x);
    const cy = this.Y(at.y);
    c.save();
    c.globalCompositeOperation = "lighter";
    // The dial blinks gold, warm at its edge; the sky beyond stays night (pale gold over indigo reads grey).
    const wash = Math.pow(1 - seg(t, [MIDNIGHT, MIDNIGHT + 0.7]), 2);
    if (wash > 0) {
      const R0 = 680 * s;
      const g = c.createRadialGradient(cx, cy, at.r * 0.6 * s, cx, cy, R0);
      g.addColorStop(0, rgba(this.pal.glow, 0.13 * wash));
      g.addColorStop(0.45, rgba(this.pal.edge, 0.06 * wash));
      g.addColorStop(1, rgba(this.pal.edge, 0));
      c.fillStyle = g;
      c.fillRect(0, 0, this.W, this.H);
    }
    for (const [delay, weight] of [
      [0, 1],
      [0.12, 0.55],
    ] as const) {
      const k = clamp01((u - delay) / (1 - delay));
      if (k <= 0) continue;
      const r = (at.r + 1500 * ease.out(k)) * s;
      const a = 0.85 * weight * Math.pow(1 - k, 1.5);
      c.strokeStyle = rgba(this.pal.white, a);
      c.lineWidth = Math.max(1, (14 - 11 * k) * s * weight);
      c.beginPath();
      c.arc(cx, cy, r, 0, Math.PI * 2);
      c.stroke();
      c.strokeStyle = rgba(this.pal.edge, a * 0.22);
      c.lineWidth = Math.max(2, (30 - 20 * k) * s * weight);
      c.stroke();
    }
    c.restore();
  }

  // ——— Fireworks, confetti, bubbles ———

  private drawBurst(c: CanvasRenderingContext2D, b: Burst, t: number) {
    const s = this.s;
    const p = PHYSICS[b.kind];
    const age = t - b.at;
    // The rocket: up from behind the words, a fading trail of sparks below it.
    if (b.rocket && age < 0 && age > -ROCKET_RISE) {
      const u = 1 + age / ROCKET_RISE;
      for (let i = 0; i < 9; i++) {
        const uu = u - i * 0.035;
        if (uu <= 0) continue;
        const y = lerp(ROCKET_FROM, b.y, ease.out(uu));
        const x = b.x + Math.sin(uu * 5 + b.at) * 6 * (1 - uu);
        const show = clamp01((ROCKET_FROM - y) / 120) * b.strength;
        const r = (i === 0 ? 4.2 : 2.6 - i * 0.2) * s;
        c.fillStyle = i === 0 ? `rgba(255,248,226,${show})` : rgba(this.pal.edge, show * (1 - i / 9) * 0.8);
        c.beginPath();
        c.arc(this.X(x), this.Y(y), Math.max(0.6, r), 0, Math.PI * 2);
        c.fill();
      }
      return;
    }
    if (age < 0 || age > p.life) return;
    const k = age / p.life;
    const [outer, inner] = b.colors;
    // The burst lights the sky around it.
    const skyA = 0.22 * b.strength * Math.pow(1 - k, 2);
    if (skyA > 0.003) {
      const R0 = b.radius * 2.4 * s;
      const g = c.createRadialGradient(this.X(b.x), this.Y(b.y), 0, this.X(b.x), this.Y(b.y), R0);
      g.addColorStop(0, rgba(outer, skyA));
      g.addColorStop(1, rgba(outer, 0));
      c.fillStyle = g;
      c.fillRect(this.X(b.x) - R0, this.Y(b.y) - R0, R0 * 2, R0 * 2);
    }
    if (age < 0.3) {
      const f = 1 - age / 0.3;
      const R0 = 150 * s * (0.5 + age * 2);
      const g = c.createRadialGradient(this.X(b.x), this.Y(b.y), 0, this.X(b.x), this.Y(b.y), R0);
      g.addColorStop(0, `rgba(255,252,240,${0.9 * f * b.strength})`);
      g.addColorStop(0.35, rgba(outer, 0.35 * f * b.strength));
      g.addColorStop(1, rgba(outer, 0));
      c.fillStyle = g;
      c.fillRect(this.X(b.x) - R0, this.Y(b.y) - R0, R0 * 2, R0 * 2);
    }
    // Sparks, batched by shell and by glitter: a streak along its path and a hot star at its head.
    const hot = clamp01(1 - age / 0.2);
    const fade = b.strength * Math.pow(1 - k, 1.25);
    const late = k > 0.5;
    const frame = Math.floor(age * 24);
    const paths = [new Path2D(), new Path2D(), new Path2D(), new Path2D()]; // outer bright, outer dim, inner bright, inner dim
    const heads = [new Path2D(), new Path2D()]; // outer, inner
    const flashes = new Path2D();
    let anyFlash = false;
    for (let j = 0; j < b.count; j++) {
      const sp = sparkAt(b, j, age, this.data.seed);
      if (!sp) continue;
      let dim = false;
      if (late) dim = mulberry32(j * 131 + frame * 7 + b.count)() < 0.45;
      const path = paths[(sp.inner ? 2 : 0) + (dim ? 1 : 0)];
      const hx = this.X(sp.x);
      const hy = this.Y(sp.y);
      path.moveTo(this.X(sp.tx), this.Y(sp.ty));
      path.lineTo(hx, hy);
      if (!dim) {
        const head = heads[sp.inner ? 1 : 0];
        head.moveTo(hx, hy);
        head.lineTo(hx + 0.01, hy);
      }
      if (b.kind === "crackle" && k > 0.55) {
        const rnd = mulberry32(j * 977 + Math.round(b.at * 100));
        for (let n = 0; n < 2; n++) {
          const when = 0.55 + rnd() * 0.45;
          if (Math.abs(k - when) * p.life < 0.035) {
            const r = (2.4 + rnd() * 2.2) * s;
            const fx = this.X(sp.x + (rnd() - 0.5) * 18);
            const fy = this.Y(sp.y + (rnd() - 0.5) * 18);
            flashes.moveTo(fx + r, fy);
            flashes.arc(fx, fy, r, 0, Math.PI * 2);
            anyFlash = true;
          }
        }
      }
    }
    c.lineCap = "round";
    const thin = b.kind === "willow" ? 0.75 : 1;
    paths.forEach((path, i) => {
      const color = lerpRgb(i < 2 ? outer : inner, [255, 252, 240], hot);
      const a = fade * (i % 2 ? 0.35 : 1);
      c.strokeStyle = rgba(color, a * 0.18);
      c.lineWidth = Math.max(3, 13 * s * thin);
      c.stroke(path);
      c.strokeStyle = rgba(color, a);
      c.lineWidth = Math.max(1, 3.6 * s * thin * (1 - k * 0.45));
      c.stroke(path);
    });
    // The stars themselves, white-hot and fading to their colour.
    heads.forEach((head, i) => {
      const color = lerpRgb(i === 0 ? outer : inner, [255, 252, 240], 0.55 + 0.45 * hot);
      c.strokeStyle = rgba(color, fade);
      c.lineWidth = Math.max(1.6, 6.2 * s * thin * (1 - k * 0.5));
      c.stroke(head);
    });
    if (anyFlash) {
      c.fillStyle = `rgba(255,252,240,${0.95 * b.strength})`;
      c.fill(flashes);
    }
  }

  private drawFireworks(c: CanvasRenderingContext2D, t: number) {
    if (this.faded) return;
    c.save();
    c.globalCompositeOperation = "lighter";
    if (this.mode === "stage") {
      if (t >= STAGE_SETTLE) {
        const k = Math.floor((t - STAGE_SETTLE - 0.4) / IDLE_EVERY);
        for (const n of [k - 1, k]) if (n >= 0) this.drawBurst(c, this.colourBurst(idleBurst(n), n), t);
      }
    } else {
      for (const b of this.bursts) this.drawBurst(c, b, t);
    }
    c.restore();
  }

  /** Gold confetti drifting down after midnight; it thins out before it reaches the words. */
  private drawConfetti(c: CanvasRenderingContext2D, t: number) {
    if (this.mode === "stage" || this.faded) return;
    const s = this.s;
    const colors = this.pal.confetti;
    for (let i = 0; i < 54; i++) {
      const birth = 6.35 + i * 0.075;
      const age = t - birth;
      if (age < 0) break;
      const rnd = mulberry32(i * 4099 + this.data.seed);
      const x0 = 40 + rnd() * 1000;
      const v = 95 + rnd() * 70;
      const amp = 30 + rnd() * 34;
      const fq = 1.3 + rnd();
      const spin = 4 + rnd() * 5;
      const ph = rnd() * Math.PI * 2;
      const col = colors[Math.floor(rnd() * colors.length)];
      const y = -30 + v * age;
      if (y > 1140) continue;
      const a = 0.9 * (1 - seg(y, [960, 1140])) * clamp01(age / 0.3);
      if (a <= 0) continue;
      const x = x0 + amp * Math.sin(fq * age + ph);
      c.save();
      c.translate(this.X(x), this.Y(y));
      c.rotate(Math.sin(age * 1.7 + ph) * 0.9);
      c.scale(Math.cos(spin * age + ph), 1);
      c.fillStyle = rgba(col, a);
      c.fillRect(-5.5 * s, -10 * s, 11 * s, 20 * s);
      c.restore();
    }
  }

  /** Champagne bubbles rising up the sides of the frame. */
  private drawBubbles(c: CanvasRenderingContext2D, t: number) {
    if (this.mode === "stage" || this.faded) return;
    const s = this.s;
    c.save();
    c.globalCompositeOperation = "lighter";
    c.lineWidth = Math.max(0.7, 1.4 * s);
    for (let i = 0; i < 40; i++) {
      const birth = 6.1 + i * 0.16;
      const age = t - birth;
      if (age < 0) break;
      const rnd = mulberry32(i * 6151 + 7);
      const side = rnd() < 0.5;
      const x0 = side ? 30 + rnd() * 160 : 890 + rnd() * 160;
      const v = 110 + rnd() * 90;
      const y = 1960 - v * age - 14 * age * age;
      if (y < 880) continue;
      const a = 0.38 * (1 - seg(y, [1150, 880])) * clamp01(age / 0.4);
      if (a <= 0) continue;
      const x = x0 + Math.sin(age * 3 + i) * 9;
      const r = (3 + rnd() * 6) * s;
      c.strokeStyle = rgba(this.palStyle === "mandala" ? BUBBLE : this.pal.line, a);
      c.beginPath();
      c.arc(this.X(x), this.Y(y), r, 0, Math.PI * 2);
      c.stroke();
      c.fillStyle = rgba(this.pal.white, a * 1.4);
      c.fillRect(this.X(x) - r * 0.45, this.Y(y) - r * 0.55, Math.max(0.8, r * 0.35), Math.max(0.8, r * 0.35));
    }
    c.restore();
  }

  /** On the maker page: gold motes drifting up through the dial, slowly. */
  private drawMotes(c: CanvasRenderingContext2D, t: number) {
    if (this.mode !== "stage" || this.faded) return;
    const s = this.s;
    const appear = ease.out(seg(t, [0.8, 2.4]));
    if (appear <= 0) return;
    c.save();
    c.globalCompositeOperation = "lighter";
    const span = 1000;
    for (let i = 0; i < 26; i++) {
      const rnd = mulberry32(i * 3121 + 5);
      const x = 120 + rnd() * 840 + Math.sin(t * 0.4 + i) * 14;
      const v = 10 + rnd() * 16;
      const y = 1260 - ((rnd() * span + t * v) % span);
      const r = (1.6 + rnd() * 1.6) * s;
      const a = (0.2 + rnd() * 0.35) * (0.6 + 0.4 * Math.sin(t * (0.8 + rnd()) + i)) * appear * Math.min(seg(y, [262, 380]), 1 - seg(y, [1150, 1260]));
      if (a <= 0) continue;
      const R0 = r * 4;
      const g = c.createRadialGradient(this.X(x), this.Y(y), 0, this.X(x), this.Y(y), R0);
      g.addColorStop(0, rgba(this.pal.glow, a));
      g.addColorStop(0.25, rgba(this.pal.glow, a * 0.4));
      g.addColorStop(1, rgba(this.pal.glow, 0));
      c.fillStyle = g;
      c.fillRect(this.X(x) - R0, this.Y(y) - R0, R0 * 2, R0 * 2);
    }
    c.restore();
  }

  /** Behind an expired greeting: the last embers of the fireworks, drifting down and going out. */
  private drawEmbers(c: CanvasRenderingContext2D, t: number) {
    if (!this.faded) return;
    const { s, H } = this;
    c.save();
    c.globalCompositeOperation = "lighter";
    c.lineCap = "round";
    for (let i = 0; i < 34; i++) {
      const rnd = mulberry32(i * 2713 + 3);
      const x = rnd() * this.W + Math.sin(t * 0.5 + i) * 10 * s;
      const v = (18 + rnd() * 26) * s;
      const y = ((rnd() * H + t * v) % (H + 40 * s)) - 20 * s;
      const life = (Math.sin(t * (0.5 + rnd() * 0.6) + i * 1.7) + 1) / 2;
      const a = 0.55 * life * life;
      if (a < 0.02) continue;
      c.strokeStyle = rgba(AMBER, a * 0.5);
      c.lineWidth = Math.max(0.8, 2 * s);
      c.beginPath();
      c.moveTo(x, y - 10 * s);
      c.lineTo(x, y);
      c.stroke();
      c.fillStyle = `rgba(255,226,170,${a})`;
      c.fillRect(x - 1.4 * s, y - 1.4 * s, 2.8 * s, 2.8 * s);
    }
    c.restore();
  }

  // ——— Words ———

  private layoutText() {
    if (this.W < 4) return;
    const ctx = this.ctx;
    ctx.save();
    const name = this.data.recipientName.trim();
    if (name) {
      let size = 140;
      ctx.font = `700 ${size}px ${FONT_DISPLAY}`;
      while (size > 80 && ctx.measureText(name).width > 920) {
        size -= 4;
        ctx.font = `700 ${size}px ${FONT_DISPLAY}`;
      }
      this.nameText = ctx.measureText(name).width > 920 ? { lines: wrap(ctx, name, 920, 2), size } : { lines: [name], size };
    } else this.nameText = null;
    const msg = this.data.message.trim();
    if (msg) {
      let size = 50;
      let lines: string[] = [];
      for (; size >= 36; size -= 2) {
        ctx.font = `420 ${size}px ${FONT_UI}`;
        lines = wrap(ctx, msg, 880, 99);
        if (lines.length <= 3 || (size <= 38 && lines.length <= 4)) break;
      }
      // the narrowest measure that keeps the same line count, so no line ends on a lone word
      for (let w = 840; w >= 600 && lines.length > 1; w -= 20) {
        const tighter = wrap(ctx, msg, w, 99);
        if (tighter.length !== lines.length) break;
        lines = tighter;
      }
      this.wishText = { lines: lines.slice(0, 4), size };
    } else this.wishText = null;
    const sender = (this.data.senderName ?? "").trim();
    // A business's closing already signs off with its name, so "With love, <business>" would say it twice:
    // the line stays only when someone else signs it, e.g. "Rahul and the team" (the user's request, 8 Dec 2026).
    const same = (a: string, b: string) => a.toLowerCase().replace(/\s+/g, " ") === b.toLowerCase().replace(/\s+/g, " ");
    const businessName = this.data.branding?.businessName.trim();
    if (sender && !(businessName && same(sender, businessName))) {
      let size = 42;
      ctx.font = `600 ${size}px ${FONT_UI}`;
      while (size > 28 && ctx.measureText(`With love, ${sender}`).width > 900) {
        size -= 2;
        ctx.font = `600 ${size}px ${FONT_UI}`;
      }
      this.senderText = { prefix: "With love, ", name: sender, size };
    } else this.senderText = null;
    ctx.font = `400 32px ${FONT_UI}`;
    this.closingText = { lines: wrap(ctx, CLOSING_LINE, 900, 2), size: 32 };
    const business = this.data.branding?.businessName.trim();
    if (business) {
      let size = 48;
      ctx.font = `600 ${size}px ${FONT_DISPLAY}`;
      while (size > 34 && ctx.measureText(business).width > 900) {
        size -= 2;
        ctx.font = `600 ${size}px ${FONT_DISPLAY}`;
      }
      this.businessText = { lines: ctx.measureText(business).width > 900 ? wrap(ctx, business, 900, 2) : [business], size };
      const email = this.data.branding?.businessEmail?.trim();
      let esize = 28;
      if (email) {
        ctx.font = `400 ${esize}px ${FONT_UI}`;
        while (esize > 20 && ctx.measureText(email).width > 900) {
          esize -= 1;
          ctx.font = `400 ${esize}px ${FONT_UI}`;
        }
      }
      this.emailText = email ? { text: email, size: esize } : null;
    } else {
      this.businessText = null;
      this.emailText = null;
    }
    ctx.restore();
  }

  /** Where the name sits while the film plays, in frame units. */
  private nameBase() {
    return this.nameText && this.nameText.lines.length > 1 ? 1236 : 1300;
  }

  /** The maker page: the typed name glowing under the dial. */
  private drawStageName(c: CanvasRenderingContext2D) {
    if (!this.nameText || this.faded) return;
    const { lines, size } = this.nameText;
    const s = this.s;
    c.save();
    c.textAlign = "center";
    c.font = `700 ${size * s}px ${FONT_DISPLAY}`;
    c.shadowColor = rgba(this.pal.glow, 0.55);
    c.shadowBlur = 30 * s;
    c.fillStyle = this.pal.name;
    lines.forEach((line, i) => c.fillText(line, this.X(540), this.Y(STAGE_NAME_Y + (i - (lines.length - 1)) * size * 0.95)));
    c.restore();
  }

  private drawPlayText(c: CanvasRenderingContext2D, t: number) {
    const s = this.s;
    const cp = ease.out(seg(t, T.closing));
    const L = this.closingLayout();
    // the words in the style's colours: the wish and sign-off, the quieter lines, the lit name
    const { ink: INK, inkDim: INK_DIM, name: GOLD, nameHi: NAME_HI, glow: GLOW } = this.pal;
    c.textAlign = "center";
    c.textBaseline = "alphabetic";
    const shadow = (on: boolean) => {
      c.shadowColor = this.pal.shadow;
      c.shadowBlur = on ? 16 * s : 0;
      c.shadowOffsetY = on ? 3 * s : 0;
    };

    // The opening title, so the film's first frame (and its thumbnail) says who it is for.
    const title = 1 - ease.out(seg(t, T.title));
    if (this.nameText && title > 0) {
      shadow(true);
      c.globalAlpha = title;
      c.font = `400 ${40 * s}px ${FONT_UI}`;
      c.fillStyle = INK_DIM;
      c.fillText("A New Year greeting for", this.X(540), this.Y(1290));
      c.font = `600 ${Math.min(96, this.nameText.size * 0.8) * s}px ${FONT_DISPLAY}`;
      c.fillStyle = INK;
      c.fillText(this.data.recipientName.trim(), this.X(540), this.Y(1392));
      const business = this.data.branding?.businessName.trim();
      if (business) {
        const label = `from ${business}`;
        let px = 38;
        c.font = `400 ${px * s}px ${FONT_UI}`;
        while (px > 24 && c.measureText(label).width > 920 * s) c.font = `400 ${(px -= 2) * s}px ${FONT_UI}`;
        c.fillStyle = INK_DIM;
        c.fillText(label, this.X(540), this.Y(1462));
      }
      c.globalAlpha = 1;
    }

    // The name blooms: in from a soft golden aura, a shimmer crossing it once.
    let wishTop = 1384;
    if (this.nameText) {
      const { lines, size } = this.nameText;
      const base = this.nameBase();
      wishTop = base + (lines.length - 1) * size * 0.95 + 84;
      const bloom = seg(t, T.name);
      if (bloom > 0) {
        const sz = lerp(size, L.nameSize, cp) * lerp(1.12, 1, ease.expo(bloom));
        const y0 = lerp(base, L.nameBase, cp);
        const fontPx = sz * s;
        c.font = `700 ${fontPx}px ${FONT_DISPLAY}`;
        const sh = seg(t, T.shimmer);
        const aura = 1 - ease.out(bloom);
        c.save();
        c.globalAlpha = ease.out(clamp01(bloom * 1.4));
        c.shadowColor = rgba(GLOW, 0.5 + 0.4 * aura);
        c.shadowBlur = (18 + 60 * aura) * s;
        lines.forEach((line, i) => {
          const y = this.Y(y0 + i * sz * 0.95);
          const w = c.measureText(line).width;
          if (sh > 0 && sh < 1) {
            const x0 = this.X(540) - w / 2;
            const g = c.createLinearGradient(x0, 0, x0 + w, 0);
            const p = lerp(-0.25, 1.25, ease.inOut(sh));
            const stops: Array<[number, string]> = [
              [p - 0.22, GOLD],
              [p, NAME_HI],
              [p + 0.22, GOLD],
            ];
            g.addColorStop(0, GOLD);
            for (const [o, col] of stops) if (o > 0 && o < 1) g.addColorStop(o, col);
            g.addColorStop(1, GOLD);
            c.fillStyle = g;
          } else c.fillStyle = GOLD;
          c.fillText(line, this.X(540), y);
        });
        c.restore();
        this.drawGlitter(c, t, lines, sz, y0);
      }
    }

    // The wish, line by line, rising into place; it stays to the end, because it is the gift.
    shadow(true);
    let wishBottom = wishTop;
    if (this.wishText) {
      const { lines, size } = this.wishText;
      const sz = lerp(size, L.wishSize, cp);
      const y0 = lerp(wishTop, L.wishTop, cp);
      c.font = `420 ${sz * s}px ${FONT_UI}`;
      c.fillStyle = INK;
      lines.forEach((line, i) => {
        const a = T.wish[0] + i * 0.22;
        const wp = ease.out(clamp01((t - a) / 0.8));
        if (wp <= 0) return;
        c.globalAlpha = wp * 0.95;
        c.fillText(line, this.X(540), this.Y(y0 + i * sz * 1.32 + (1 - wp) * 22));
      });
      c.globalAlpha = 1;
      wishBottom = wishTop + (lines.length - 1) * size * 1.32;
    }

    // signed by the sender, under the wish
    const sp = ease.out(seg(t, T.sender));
    if (this.senderText && sp > 0) {
      const { prefix, name, size } = this.senderText;
      const sz = lerp(size, L.senderSize, cp);
      const y = this.Y(lerp(wishBottom + 92 + (1 - sp) * 16, L.senderY, cp));
      c.globalAlpha = sp;
      c.font = `400 ${sz * s}px ${FONT_UI}`;
      const pw = c.measureText(prefix).width;
      c.font = `650 ${sz * s}px ${FONT_UI}`;
      const nw = c.measureText(name).width;
      const left = this.X(540) - (pw + nw) / 2;
      c.textAlign = "left";
      c.font = `400 ${sz * s}px ${FONT_UI}`;
      c.fillStyle = INK_DIM;
      c.fillText(prefix, left, y);
      c.font = `650 ${sz * s}px ${FONT_UI}`;
      c.fillStyle = INK;
      c.fillText(name, left + pw, y);
      c.textAlign = "center";
      c.globalAlpha = 1;
    }

    // the maker's mark, discreet, until the sign-off takes over
    shadow(false);
    const mm = ease.out(seg(t, [1.2, 2.4])) * (1 - seg(t, [T.closing[0] - 0.1, T.closing[0] + 0.3]));
    if (mm > 0) {
      c.globalAlpha = mm * 0.62;
      c.font = `500 ${27 * s}px ${FONT_UI}`;
      // In the video the footer also carries the address, so it's readable for most of the film.
      const made = this.businessText ? CREATED_WITH : "Made with love by Interioring";
      const label = this.invite ? `${made} · ${SITE_HOST}` : made;
      const tw = c.measureText(label).width;
      const iconW = 34 * s;
      const gap = 10 * s;
      const left = this.X(540) - (iconW + gap + tw) / 2;
      this.drawMark(c, left, this.Y(1872) - 27 * s, iconW, INK);
      c.textAlign = "left";
      c.fillStyle = INK;
      c.fillText(label, left + iconW + gap, this.Y(1872));
      c.textAlign = "center";
      c.globalAlpha = 1;
    }

    // the sign-off, smaller, once the gift has settled
    const bp = ease.out(seg(t, [T.closing[0] + 0.45, T.closing[1] + 0.45]));
    if (bp > 0) {
      const lift = (1 - bp) * 20;
      shadow(true);
      c.globalAlpha = bp;
      c.font = `600 ${54 * s}px ${FONT_DISPLAY}`;
      c.fillStyle = INK;
      c.fillText(CLOSING_TITLE, this.X(540), this.Y(L.titleY + lift));
      c.font = `400 ${this.closingText.size * s}px ${FONT_UI}`;
      c.fillStyle = INK;
      this.closingText.lines.forEach((line, i) => c.fillText(line, this.X(540), this.Y(L.taglineY + i * 42 + lift)));
      const lp = ease.out(seg(t, [T.closing[0] + 0.6, T.closing[1] + 0.6]));
      if (this.businessText) {
        // A business signs off as itself: "Warm New Year wishes from", its name, its email if shown.
        const rise = (1 - lp) * 10;
        shadow(false);
        const ruleW = 120 * s * ease.out(lp);
        const rg = c.createLinearGradient(this.X(540) - ruleW / 2, 0, this.X(540) + ruleW / 2, 0);
        rg.addColorStop(0, rgba(GLOW, 0));
        rg.addColorStop(0.5, rgba(GLOW, 0.55));
        rg.addColorStop(1, rgba(GLOW, 0));
        c.globalAlpha = lp;
        c.fillStyle = rg;
        c.fillRect(this.X(540) - ruleW / 2, this.Y(L.ruleY) - 1 * s, ruleW, 2 * s);
        shadow(true);
        c.font = `400 ${30 * s}px ${FONT_UI}`;
        c.fillStyle = INK_DIM;
        c.fillText(BUSINESS_FROM, this.X(540), this.Y(L.fromY + rise));
        const { lines, size } = this.businessText;
        c.font = `600 ${size * s}px ${FONT_DISPLAY}`;
        c.fillStyle = INK;
        lines.forEach((line, i) => c.fillText(line, this.X(540), this.Y(L.businessY + i * size * 1.05 + rise)));
        if (this.emailText) {
          c.globalAlpha = lp * 0.7;
          c.font = `400 ${this.emailText.size * s}px ${FONT_UI}`;
          c.fillStyle = INK_DIM;
          c.fillText(this.emailText.text, this.X(540), this.Y(L.emailY + rise));
        }
        // Interioring's mark, small: "Created with Interioring", unless the business is Interioring itself
        shadow(false);
        if (lines.join(" ").trim().toLowerCase() !== "interioring") {
        c.globalAlpha = lp * 0.6;
        c.font = `500 ${24 * s}px ${FONT_UI}`;
        const tw = c.measureText(CREATED_WITH).width;
        const iconW = 30 * s;
        const gap = 9 * s;
        const left = this.X(540) - (iconW + gap + tw) / 2;
        const baseY = this.Y(L.lockupY + rise);
        this.drawMark(c, left, baseY - 24 * s, iconW, INK);
        c.textAlign = "left";
        c.fillStyle = INK;
        c.fillText(CREATED_WITH, left + iconW + gap, baseY);
        c.textAlign = "center";
        }
      } else {
        // the Interioring lockup: official mark + wordmark
        shadow(false);
        c.globalAlpha = lp * 0.88;
        setWordmarkFont(c, 28 * s);
        const word = "Interioring";
        const ww = c.measureText(word).width;
        const iconW = 37 * s;
        const gap = 8 * s;
        const left = this.X(540) - (iconW + gap + ww) / 2;
        const baseY = this.Y(L.lockupY + (1 - lp) * 10);
        this.drawMark(c, left, baseY - 29 * s, iconW, INK);
        c.textAlign = "left";
        c.fillStyle = INK;
        c.fillText(word, left + iconW + gap, baseY);
        resetFontStretch(c);
        c.textAlign = "center";
      }
      // In the video only: how to make one. A video on someone's Status carries no link.
      if (this.invite && lp > 0) {
        const y = L.inviteY + (1 - lp) * 10;
        shadow(true);
        c.globalAlpha = lp;
        c.font = `400 ${28 * s}px ${FONT_UI}`;
        c.fillStyle = INK_DIM;
        c.fillText(INVITE_LINE, this.X(540), this.Y(y));
        c.font = `650 ${34 * s}px ${FONT_UI}`;
        c.fillStyle = INK;
        c.fillText(INVITE_SITE, this.X(540), this.Y(y + 44));
      }
    }
    c.globalAlpha = 1;
    shadow(false);
  }

  /** As the name blooms, glitter lifts off it and goes out. */
  private drawGlitter(c: CanvasRenderingContext2D, t: number, lines: string[], size: number, y0: number) {
    const s = this.s;
    const start = T.name[0];
    if (t < start || t > start + 1.8) return;
    c.save();
    c.globalCompositeOperation = "lighter";
    c.shadowBlur = 0;
    c.lineCap = "round";
    c.font = `700 ${size * s}px ${FONT_DISPLAY}`;
    const w = Math.max(...lines.map((l) => c.measureText(l).width)) / s;
    const span = (lines.length - 1) * size * 0.95;
    for (let i = 0; i < 46; i++) {
      const birth = start + i * 0.012;
      const age = t - birth;
      if (age < 0 || age > 1.1) continue;
      const rnd = mulberry32(i * 1543 + this.data.seed);
      const x = 540 + (rnd() - 0.5) * w;
      const yBase = y0 - size * 0.38 + rnd() * span + (rnd() - 0.5) * size * 0.5;
      const ang = rnd() * Math.PI * 2;
      const dist = (40 + rnd() * 90) * ease.out(age / 1.1);
      const px = this.X(x + Math.cos(ang) * dist);
      const py = this.Y(yBase + Math.sin(ang) * dist - 30 * age);
      const a = Math.sin((Math.PI * age) / 1.1) * 0.9;
      const L = (5 + rnd() * 7) * s * (0.6 + 0.4 * Math.sin(age * 20 + i));
      c.strokeStyle = rgba(this.pal.white, a);
      c.lineWidth = Math.max(0.6, 1.4 * s);
      c.beginPath();
      c.moveTo(px - L, py);
      c.lineTo(px + L, py);
      c.moveTo(px, py - L);
      c.lineTo(px, py + L);
      c.stroke();
    }
    c.restore();
  }

  /**
   * The sign-off's resting layout, in frame units: the gift first (name, wish,
   * signature) just under the dial, then "Happy New Year 2027", the line and the
   * lockup, smaller; the gift scales down, never below 70%, if it would run past
   * the foot of the frame.
   */
  private closingLayout() {
    const nameLines = this.nameText?.lines.length ?? 0;
    const wishLines = this.wishText?.lines.length ?? 0;
    const ctLines = this.closingText.lines.length;
    const name0 = this.nameText ? Math.min(this.nameText.size, nameLines > 1 ? 84 : 104) : 0;
    const wish0 = this.wishText ? Math.min(this.wishText.size, 42) : 0;
    const sender0 = this.senderText ? Math.min(this.senderText.size, 38) : 0;
    const TOP = 1152;
    const MAX = this.invite ? 1872 : 1844;
    const biz = this.businessText;
    const place = (f: number) => {
      const nameSize = name0 * f;
      const wishSize = wish0 * f;
      const senderSize = sender0 * f;
      const nameBase = TOP + nameSize * 0.74;
      let y = nameLines ? nameBase + (nameLines - 1) * nameSize * 0.95 : TOP;
      const wishTop = y + (nameLines ? 76 * f : 40);
      if (wishLines) y = wishTop + (wishLines - 1) * wishSize * 1.32;
      const senderY = y + 64 * f;
      if (this.senderText) y = senderY;
      const titleY = y + 100;
      const taglineY = titleY + 50;
      const taglineEnd = taglineY + (ctLines - 1) * 42;
      // a business's sign-off: "Warm New Year wishes from", its name, its email, then "Created with Interioring"
      // a short hairline parts the greeting from the business's sign-off
      const ruleY = taglineEnd + 40;
      const fromY = taglineEnd + (biz ? 88 : 60);
      const businessY = fromY + (biz ? biz.size * 1.08 : 0);
      const businessEnd = businessY + (biz ? (biz.lines.length - 1) * biz.size * 1.05 : 0);
      const emailY = businessEnd + 42;
      const lockupY = biz ? (this.emailText ? emailY : businessEnd) + 52 : taglineEnd + 60;
      const inviteY = lockupY + (biz ? 52 : 58);
      const last = this.invite ? inviteY + 44 : lockupY;
      return { nameSize, nameBase, wishSize, wishTop, senderSize, senderY, titleY, taglineY, ruleY, fromY, businessY, emailY, lockupY, inviteY, last, giftSpan: y - TOP };
    };
    const full = place(1);
    return full.last <= MAX ? full : place(Math.max(0.7, 1 - (full.last - MAX) / Math.max(1, full.giftSpan)));
  }

  /** The official mark, scaled to `width`, top-left at (x, y). */
  private drawMark(c: CanvasRenderingContext2D, x: number, y: number, width: number, color: string) {
    if (!this.markPath) return;
    const k = width / MARK_VIEWBOX.w;
    c.save();
    c.translate(x, y);
    c.scale(k, k);
    c.fillStyle = color;
    c.fill(this.markPath);
    c.restore();
  }

  // ——— A business's film style ———

  /**
   * A film style in the mandala's place: its scene behind, the year, the badge, and the
   * scene's front (a door, a box, a window frame) over the badge. The scene draws in
   * frame units. On the maker's stage it rests as it is after the film's events.
   */
  private drawStyle(c: CanvasRenderingContext2D, st: FilmStyle, t: number, tb: number, yearAppear: number) {
    const stage = this.mode === "stage";
    const ft = stage ? STYLE_REST + t : tb;
    const p: Paint = {
      c,
      s: this.s,
      fade: stage ? ease.out(seg(t, [0.1, 1.4])) : 1,
      t,
      seed: this.data.seed,
      logo: Boolean(this.logo()),
      tint: this.tint,
      left: -this.ox / this.s - 40,
      right: (this.W - this.ox) / this.s + 40,
    };
    const scene = (paint: (p: Paint, ft: number) => void) => {
      c.save();
      c.translate(this.ox, this.oy);
      c.scale(this.s, this.s);
      paint(p, ft);
      c.restore();
    };
    const year = () => {
      if (!st.year) return;
      // with no logo the year stays; a style may turn it to a silhouette against its light
      const ink = !p.logo && st.yearInk ? st.yearInk(ft) : 0;
      this.drawYear(c, tb, yearAppear * (stage ? p.fade : 1), st.year, st.yearOut, ink);
    };
    scene((q, f) => st.back(q, f));
    if (!st.yearOnTop) year();
    this.drawBadge(c, this.badgePose(tb, ft), t, ft);
    if (st.front) scene((q, f) => st.front!(q, f));
    if (st.yearOnTop) year();
  }

  // ——— The studio's backdrop ———

  /** How far the backdrop has crossfaded from the last style to the chosen one (0.9 s; at once with reduced motion). */
  private backdropMix(t: number): number {
    const amb = this.ambience;
    const still = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (amb.pending) {
      amb.at = t;
      amb.pending = false;
    }
    const k = amb.from && !still ? ease.inOut(clamp01((t - amb.at) / 0.9)) : 1;
    if (k >= 1) amb.from = null;
    return k;
  }

  /** The chosen style's sky behind the page, the last one's fading out over it. */
  private drawBackdropSky(c: CanvasRenderingContext2D, k: number) {
    const amb = this.ambience;
    c.drawImage(this.skyFor(amb.style), 0, 0);
    if (amb.from && k < 1) {
      c.globalAlpha = 1 - k;
      c.drawImage(this.skyFor(amb.from), 0, 0);
      c.globalAlpha = 1;
    }
  }

  /** The chosen style's world behind the page, crossfading from the last one. */
  private drawBackdrop(c: CanvasRenderingContext2D, t: number, k: number) {
    const amb = this.ambience;
    const still = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    const intro = still ? 1 : ease.out(seg(t, [0.2, 1.6]));
    const env = { W: this.W, H: this.H, t, region: this.region };
    if (amb.from) drawAmbience(c, amb.from, env, (1 - k) * intro);
    drawAmbience(c, amb.style, env, k * intro);
    amb.drawn = true;
  }

  // ——— The frame ———

  /** Render the frame at time t (seconds). */
  draw(t: number) {
    const c = this.ctx;
    if (this.W < 4) return;
    const stage = this.mode === "stage";
    // The film's timeline stops at its end; the sky keeps breathing after it.
    const tb = stage ? t : Math.min(t, DURATION);
    c.save();
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = 1;
    c.shadowBlur = 0;
    if (this.bare) {
      const k = this.backdropMix(t);
      this.drawBackdropSky(c, k);
      this.drawStars(c, t);
      this.drawBackdrop(c, t, k);
      c.restore();
      return;
    }
    c.drawImage(this.skyFor(this.palStyle), 0, 0);
    this.drawStars(c, t);

    const b = this.build(tb);
    const S = stage ? STAGE_T : T;
    const glowLevel = this.faded ? 0.25 : ease.out(seg(tb, S.dial));
    const strike = stage || this.faded ? 0 : Math.max(0, 1 - Math.abs(tb - MIDNIGHT - 0.15) / 0.9) * (tb >= MIDNIGHT ? 1 : 0.4);

    // The camera: a slow settle onto the dial before midnight, and the smallest kick as it strikes.
    c.save();
    if (!stage) {
      const k = 1 + 0.07 * (1 - ease.inOut(seg(tb, T.camera))) + 0.016 * Math.sin(Math.PI * seg(tb, [MIDNIGHT, MIDNIGHT + 0.5]));
      const px = this.X(C.x);
      const py = this.Y(C.y);
      c.translate(px, py);
      c.scale(k, k);
      c.translate(-px, -py);
    }
    // the dial's (or the style's) own warmth on the sky
    const st = this.style;
    const warmth = st ? st.glow : { x: C.x, y: C.y, r: 600 };
    if (glowLevel > 0) {
      const R0 = warmth.r * this.s;
      const a = (0.08 + 0.1 * strike) * glowLevel;
      const gx = this.X(warmth.x);
      const gy = this.Y(warmth.y);
      const g = c.createRadialGradient(gx, gy, 0, gx, gy, R0);
      g.addColorStop(0, rgba(this.pal.glow, a));
      g.addColorStop(0.5, rgba(this.pal.edge, a * 0.3));
      g.addColorStop(1, rgba(this.pal.edge, 0));
      c.globalCompositeOperation = "lighter";
      c.fillStyle = g;
      c.fillRect(gx - R0, gy - R0, R0 * 2, R0 * 2);
      c.globalCompositeOperation = "source-over";
    }
    if (st) this.drawStyle(c, st, t, tb, b.year);
    else {
      // the mandala steps back a little while the words have the stage
      const level = this.faded ? 0.18 : stage ? 1 : (1 - 0.3 * ease.out(seg(tb, [T.name[0], T.name[1] + 0.6]))) * (1 + 0.6 * strike);
      this.drawMandala(c, t, b, level);
      if (!this.faded) this.drawGlint(c, t, stage ? ease.out(seg(t, [STAGE_SETTLE, STAGE_SETTLE + 1])) * 0.7 : ease.out(seg(tb, [MIDNIGHT + 0.6, MIDNIGHT + 2])) * 0.6);
      this.drawJewels(c, tb, stage ? ease.out(seg(tb, STAGE_T.ticks)) : ease.out(seg(tb, T.ticks)));
      this.drawBead(c, tb);
      this.drawYear(c, tb, b.year);
      this.drawBadge(c, this.badgePose(tb, tb), t, tb);
    }
    this.drawChime(c, tb, st?.chime);
    this.drawFireworks(c, stage ? t : tb);
    this.drawBubbles(c, tb);
    this.drawConfetti(c, tb);
    this.drawMotes(c, t);
    c.restore();
    this.drawEmbers(c, t);
    c.restore();

    c.save();
    if (stage) this.drawStageName(c);
    else this.drawPlayText(c, tb);
    c.restore();
  }
}

function lerpRgb(a: Rgb, b: Rgb, k: number): Rgb {
  return [Math.round(lerp(a[0], b[0], k)), Math.round(lerp(a[1], b[1], k)), Math.round(lerp(a[2], b[2], k))];
}

function setWordmarkFont(c: CanvasRenderingContext2D, px: number) {
  c.font = `760 ${px}px ${FONT_UI}`;
  if ("fontStretch" in c) (c as CanvasRenderingContext2D & { fontStretch: string }).fontStretch = "semi-expanded";
  c.letterSpacing = `${-0.02 * px}px`;
}

function resetFontStretch(c: CanvasRenderingContext2D) {
  if ("fontStretch" in c) (c as CanvasRenderingContext2D & { fontStretch: string }).fontStretch = "normal";
  c.letterSpacing = "0px";
}

/** Greedy wrap, ellipsised past `maxLines`, with a two-line split balanced so neither line is a widow. */
export function wrap(c: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (c.measureText(test).width <= maxWidth || !line) line = test;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = `${kept[maxLines - 1]}…`;
    return kept;
  }
  if (lines.length === 2 && words.length > 2) {
    let best = lines;
    let bestDiff = Math.abs(c.measureText(lines[0]).width - c.measureText(lines[1]).width);
    for (let i = 1; i < words.length; i++) {
      const a = words.slice(0, i).join(" ");
      const b = words.slice(i).join(" ");
      if (c.measureText(a).width > maxWidth || c.measureText(b).width > maxWidth) continue;
      const diff = Math.abs(c.measureText(a).width - c.measureText(b).width);
      if (diff < bestDiff) {
        best = [a, b];
        bestDiff = diff;
      }
    }
    return best;
  }
  return lines;
}
