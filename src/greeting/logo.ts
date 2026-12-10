/**
 * A business's logo, ready for the canvas. Each logo is loaded once per URL and kept,
 * so `draw(t)` stays synchronous: the film awaits `loadLogo` before its first frame
 * (alongside its fonts), then reads `logoNow` while drawing.
 *
 * Logos come from our own origin (/api/logos/<id>) or, in the business studio, from
 * a blob: URL of the file being picked. Both are same-origin, so drawing one never
 * taints the canvas and the MP4 exporter can still read its frames.
 *
 * Each logo is looked at once, for two things:
 * - What it sits on, on its plate. A logo on a background of its own (a JPG on white, a
 *   black square, a card with rounded corners) gets a plate of that background's colour,
 *   so the whole plate becomes the logo's ground and no box shows inside it (the user's
 *   request, 9 Dec 2026). Its edges are feathered into the plate, so a background that
 *   is not quite flat (JPEG noise, a gentle gradient) still meets it without a line.
 *   A dark logo with transparency gets an ivory plate, and a light one the night's own
 *   deep blue.
 * - Its outline: points on its edges, spread evenly, where the sparks of the spark
 *   signature land (src/midnight/renderer.ts).
 */

export interface LogoArt {
  image: CanvasImageSource;
  width: number;
  height: number;
  /** The plate's fill behind the logo. */
  disc: string;
  /** The logo stands on a background of its own, which the plate continues (`disc` is its colour). */
  solid: boolean;
  /**
   * A background that shades from top to bottom: its colour at the image's top and at its foot.
   * The plate is filled with the same shading, lined up with the logo, instead of `disc`.
   */
  ground?: { top: string; bottom: string };
  /** For a logo on its own background: its crop with the edges feathered into transparency. Drawn instead of the crop. */
  face?: CanvasImageSource;
  /**
   * The part of the image that is the logo, in its pixels: the logo less any margin of its
   * own background (a JPG's white border). The plate continues that background, so drawing
   * only this part loses nothing and lets the logo itself be larger.
   */
  crop: { x: number; y: number; w: number; h: number };
  /** Points on the logo's edges, in order round its middle, in its crop (−0.5 to 0.5 on each axis). */
  outline: ReadonlyArray<readonly [number, number]>;
}

const pending = new Map<string, Promise<LogoArt | null>>();
const ready = new Map<string, LogoArt | null>();

const IVORY = "#f6f1e7";
const NIGHT = "#0d1430";
/** How many sparks trace a logo. */
export const OUTLINE_POINTS = 90;

interface Look {
  disc: string;
  /** On a background of its own: the logo is cut from that colour, not from clear pixels. */
  solid: boolean;
  /** The background's colour at the image's top and foot (the same for a flat one; for a logo with transparency, its edges' average). */
  top: readonly [number, number, number];
  bottom: readonly [number, number, number];
}

type Rgb3 = readonly [number, number, number];

/**
 * The colour most of these pixels share, and what share of them are close to it. Counted in
 * coarse bins, then averaged over every pixel near the busiest bin, so JPEG noise and a bin
 * boundary running through the background still count as one colour.
 */
export function dominantColour(rgb: ArrayLike<number>): { rgb: Rgb3; share: number } | null {
  const n = Math.floor(rgb.length / 3);
  if (!n) return null;
  const bins = new Map<number, number>();
  let top = -1;
  let topCount = 0;
  for (let i = 0; i < n; i++) {
    const key = ((rgb[i * 3] >> 4) << 8) | ((rgb[i * 3 + 1] >> 4) << 4) | (rgb[i * 3 + 2] >> 4);
    const count = (bins.get(key) ?? 0) + 1;
    bins.set(key, count);
    if (count > topCount) {
      topCount = count;
      top = key;
    }
  }
  const centre = [((top >> 8) & 15) * 16 + 8, ((top >> 4) & 15) * 16 + 8, (top & 15) * 16 + 8];
  const near = (i: number, c: ArrayLike<number>, r: number) => {
    const dr = rgb[i * 3] - c[0];
    const dg = rgb[i * 3 + 1] - c[1];
    const db = rgb[i * 3 + 2] - c[2];
    return dr * dr + dg * dg + db * db <= r * r;
  };
  // the busiest bin's own pixels give the colour; everything close to it counts towards its share
  const sum = [0, 0, 0];
  let m = 0;
  for (let i = 0; i < n; i++) {
    if (!near(i, centre, 14)) continue;
    sum[0] += rgb[i * 3];
    sum[1] += rgb[i * 3 + 1];
    sum[2] += rgb[i * 3 + 2];
    m++;
  }
  if (!m) return null;
  const colour: Rgb3 = [Math.round(sum[0] / m), Math.round(sum[1] / m), Math.round(sum[2] / m)];
  let close = 0;
  for (let i = 0; i < n; i++) if (near(i, colour, 30)) close++;
  return { rgb: colour, share: close / n };
}

/**
 * What a logo stands on, from a small copy of it: `data` is N×N RGBA. Its border (two pixels
 * deep) decides. If most of the border is solid and most of that is one colour, that colour is
 * the logo's background, even with rounded corners cut out of it. A logo with no transparency at
 * all keeps its border's colour too, however busy (a photo). Otherwise the logo is a shape on
 * clear pixels, and the plate is ivory for a dark one, the night's blue for a light one.
 */
export function readLook(data: ArrayLike<number>, N: number): Look {
  let clear = 0;
  let lum = 0;
  let weight = 0;
  const band = 2;
  // the border's solid pixels: all of them, and those along the top and the foot
  const ring: Array<[number, number, number, number]> = [];
  const topRow: number[] = [];
  const footRow: number[] = [];
  let border = 0;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = (y * N + x) * 4;
      const a = data[i + 3] / 255;
      if (a < 0.8) clear++;
      if (a > 0.5) {
        lum += (a * (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2])) / 255;
        weight += a;
      }
      if (Math.min(x, y, N - 1 - x, N - 1 - y) >= band) continue;
      border++;
      if (a < 0.9) continue;
      ring.push([data[i], data[i + 1], data[i + 2], y / (N - 1)]);
      if (y < band) topRow.push(data[i], data[i + 1], data[i + 2]);
      if (y >= N - band) footRow.push(data[i], data[i + 1], data[i + 2]);
    }
  }
  const css = (c: Rgb3) => `rgb(${c[0]},${c[1]},${c[2]})`;
  const flat = ring.flatMap(([r, g, b]) => [r, g, b]);
  const mean: Rgb3 | null = ring.length
    ? [0, 1, 2].map((k) => Math.round(ring.reduce((sum, p) => sum + p[k], 0) / ring.length)) as unknown as Rgb3
    : null;
  if (ring.length / border >= 0.55) {
    const all = dominantColour(flat);
    const top = dominantColour(topRow)?.rgb ?? all?.rgb;
    const bottom = dominantColour(footRow)?.rgb ?? all?.rgb;
    if (top && bottom) {
      // how much of the border the background explains, shading from `top` to `bottom`
      let close = 0;
      for (const [r, g, b, v] of ring) {
        const dr = r - (top[0] + (bottom[0] - top[0]) * v);
        const dg = g - (top[1] + (bottom[1] - top[1]) * v);
        const db = b - (top[2] + (bottom[2] - top[2]) * v);
        if (dr * dr + dg * dg + db * db <= 30 * 30) close++;
      }
      if (close / ring.length >= 0.6) {
        const middle: Rgb3 = [Math.round((top[0] + bottom[0]) / 2), Math.round((top[1] + bottom[1]) / 2), Math.round((top[2] + bottom[2]) / 2)];
        return { disc: css(middle), solid: true, top, bottom };
      }
    }
  }
  // no transparency to speak of: the plate continues its border, whatever is there (a photo)
  if (clear / (N * N) < 0.02 && mean) return { disc: css(mean), solid: true, top: mean, bottom: mean };
  const edge: Rgb3 = mean ?? [255, 255, 255];
  return { disc: weight && lum / weight > 0.62 ? NIGHT : IVORY, solid: false, top: edge, bottom: edge };
}

function analyse(image: HTMLImageElement): Look {
  const N = 64;
  const plain: Look = { disc: IVORY, solid: false, top: [255, 255, 255], bottom: [255, 255, 255] };
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = N;
    const c = canvas.getContext("2d", { willReadFrequently: true });
    if (!c) return plain;
    c.drawImage(image, 0, 0, N, N);
    return readLook(c.getImageData(0, 0, N, N).data, N);
  } catch {
    return plain;
  }
}

/** The logo's crop and outline, read from a small copy of it (at most 128 px a side). */
function readShape(image: HTMLImageElement, width: number, height: number, look: Look): Pick<LogoArt, "crop" | "outline"> & { margin: Margin } {
  const M = 128;
  const k = M / Math.max(width, height);
  const w = Math.max(8, Math.round(width * k));
  const h = Math.max(8, Math.round(height * k));
  const none: Margin = { l: 0, t: 0, r: 0, b: 0 };
  const whole = { crop: { x: 0, y: 0, w: width, h: height }, outline: outlinePoints(() => false, w, h, OUTLINE_POINTS), margin: none };
  try {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const c = canvas.getContext("2d", { willReadFrequently: true });
    if (!c) return whole;
    c.drawImage(image, 0, 0, w, h);
    const { data } = c.getImageData(0, 0, w, h);
    const isInk = (x: number, y: number) => {
      const i = (y * w + x) * 4;
      if (data[i + 3] < 128) return false;
      if (!look.solid) return true;
      // a logo on its own background: what differs from that background (at this height, if it shades)
      const v = y / Math.max(1, h - 1);
      const dr = data[i] - (look.top[0] + (look.bottom[0] - look.top[0]) * v);
      const dg = data[i + 1] - (look.top[1] + (look.bottom[1] - look.top[1]) * v);
      const db = data[i + 2] - (look.top[2] + (look.bottom[2] - look.top[2]) * v);
      return dr * dr + dg * dg + db * db > 48 * 48;
    };
    // the logo's own box, with a little of its background round it
    let x0 = w;
    let y0 = h;
    let x1 = -1;
    let y1 = -1;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        if (isInk(x, y)) {
          x0 = Math.min(x0, x);
          y0 = Math.min(y0, y);
          x1 = Math.max(x1, x);
          y1 = Math.max(y1, y);
        }
    if (x1 < x0) return whole;
    // a little of its background round it (more on a background of its own, to feather into the plate)
    const pad = Math.ceil(Math.max(w, h) * (look.solid ? 0.06 : 0.03));
    const ink = { x0, y0, x1, y1 };
    x0 = Math.max(0, x0 - pad);
    y0 = Math.max(0, y0 - pad);
    x1 = Math.min(w - 1, x1 + pad);
    y1 = Math.min(h - 1, y1 + pad);
    const toImage = width / w;
    const margin: Margin = { l: (ink.x0 - x0) * toImage, t: (ink.y0 - y0) * toImage, r: (x1 - ink.x1) * toImage, b: (y1 - ink.y1) * toImage };
    const bw = x1 - x0 + 1;
    const bh = y1 - y0 + 1;
    const crop = { x: (x0 / w) * width, y: (y0 / h) * height, w: (bw / w) * width, h: (bh / h) * height };
    return { crop, margin, outline: outlinePoints((px, py) => isInk(px + x0, py + y0), bw, bh, OUTLINE_POINTS) };
  } catch {
    return whole;
  }
}

/**
 * Up to `count` points on the edges of a shape in a w×h mask, spread evenly (each one
 * as far as it can be from those already chosen) and put in order clockwise round the
 * shape's middle from the top, so the sparks land in one sweep. `ink(x, y)` says whether
 * a pixel is the logo. The points are in the mask's box, −0.5 to 0.5 on each axis.
 * An empty mask gives points round an oval, so the sparks still have somewhere to land.
 */
export function outlinePoints(ink: (x: number, y: number) => boolean, w: number, h: number, count: number): Array<[number, number]> {
  const edge: number[] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!ink(x, y)) continue;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1 || !ink(x - 1, y) || !ink(x + 1, y) || !ink(x, y - 1) || !ink(x, y + 1)) edge.push(x, y);
    }
  }
  const n = edge.length / 2;
  if (n < 3) {
    return Array.from({ length: count }, (_, i) => {
      const a = -Math.PI / 2 + (i / count) * Math.PI * 2;
      return [0.42 * Math.cos(a), 0.42 * Math.sin(a)] as [number, number];
    });
  }
  // farthest-point sampling, from the first edge pixel in reading order
  const picked = [0];
  const dist = new Float64Array(n).fill(Infinity);
  let last = 0;
  while (picked.length < Math.min(count, n)) {
    const lx = edge[last * 2];
    const ly = edge[last * 2 + 1];
    let best = 0;
    let far = -1;
    for (let i = 0; i < n; i++) {
      const dx = edge[i * 2] - lx;
      const dy = edge[i * 2 + 1] - ly;
      const d = dx * dx + dy * dy;
      if (d < dist[i]) dist[i] = d;
      if (dist[i] > far) {
        far = dist[i];
        best = i;
      }
    }
    picked.push(best);
    last = best;
  }
  let cx = 0;
  let cy = 0;
  for (const i of picked) {
    cx += edge[i * 2];
    cy += edge[i * 2 + 1];
  }
  cx /= picked.length;
  cy /= picked.length;
  const turn = (i: number) => {
    const a = Math.atan2(edge[i * 2 + 1] - cy, edge[i * 2] - cx) + Math.PI / 2;
    return a < 0 ? a + Math.PI * 2 : a;
  };
  return picked
    .map((i) => ({ i, a: turn(i) }))
    .sort((p, q) => p.a - q.a || p.i - q.i)
    .map(({ i }) => [(edge[i * 2] + 0.5) / w - 0.5, (edge[i * 2 + 1] + 0.5) / h - 0.5]);
}

/** How much of its own background a crop keeps round the logo on each side, in the image's pixels. */
interface Margin {
  l: number;
  t: number;
  r: number;
  b: number;
}

/**
 * A logo on its own background, cropped, with its edges fading to clear within the margin of
 * background round it (never into the logo itself), so it melts into a plate of that colour.
 * A crop on whole pixels up to 1024 px a side (uploads are at most 512) is copied pixel for
 * pixel, so it is exactly as sharp as the upload.
 */
function featherFace(image: HTMLImageElement, crop: LogoArt["crop"], margin: Margin): HTMLCanvasElement | undefined {
  try {
    const scale = Math.min(1, 1024 / Math.max(crop.w, crop.h));
    const w = Math.max(1, Math.round(crop.w * scale));
    const h = Math.max(1, Math.round(crop.h * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const c = canvas.getContext("2d");
    if (!c) return undefined;
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = "high";
    c.drawImage(image, crop.x, crop.y, crop.w, crop.h, 0, 0, w, h);
    c.globalCompositeOperation = "destination-in";
    const fade = (len: number, near: number, far: number, vertical: boolean) => {
      const g = vertical ? c.createLinearGradient(0, 0, 0, len) : c.createLinearGradient(0, 0, len, 0);
      const a = Math.min(0.45, (near * scale * 0.9) / len);
      const b = Math.min(0.45, (far * scale * 0.9) / len);
      g.addColorStop(0, a > 0.002 ? "rgba(0,0,0,0)" : "#000");
      if (a > 0.002) g.addColorStop(a, "#000");
      if (b > 0.002) g.addColorStop(1 - b, "#000");
      g.addColorStop(1, b > 0.002 ? "rgba(0,0,0,0)" : "#000");
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
    };
    fade(w, margin.l, margin.r, false);
    fade(h, margin.t, margin.b, true);
    return canvas;
  } catch {
    return undefined;
  }
}

/** Load (once) and analyse a logo. Resolves null if it can't be read: the film then shows no badge. */
export function loadLogo(url: string): Promise<LogoArt | null> {
  const known = pending.get(url);
  if (known) return known;
  const promise = new Promise<LogoArt | null>((resolve) => {
    if (typeof Image === "undefined") return resolve(null);
    const image = new Image();
    image.decoding = "async";
    // From an API on another origin (the GitHub Pages copy), asked for with CORS: a plain
    // cross-origin image would taint the canvas and the MP4 couldn't be made.
    if (/^https?:/.test(url) && new URL(url).origin !== window.location.origin) image.crossOrigin = "anonymous";
    image.onload = () => {
      const width = image.naturalWidth || 512;
      const height = image.naturalHeight || 512;
      const look = analyse(image);
      const { margin, ...shape } = readShape(image, width, height, look);
      const art: LogoArt = { image, width, height, disc: look.disc, solid: look.solid, ...shape };
      const [t0, b0] = [look.top, look.bottom];
      if (look.solid && Math.hypot(t0[0] - b0[0], t0[1] - b0[1], t0[2] - b0[2]) > 6)
        art.ground = { top: `rgb(${t0[0]},${t0[1]},${t0[2]})`, bottom: `rgb(${b0[0]},${b0[1]},${b0[2]})` };
      if (look.solid) {
        // on whole pixels, so the copy is pixel for pixel: the logo is resampled once, in the frame, as before
        const x = Math.max(0, Math.floor(shape.crop.x));
        const y = Math.max(0, Math.floor(shape.crop.y));
        const crop = { x, y, w: Math.min(width, Math.ceil(shape.crop.x + shape.crop.w)) - x, h: Math.min(height, Math.ceil(shape.crop.y + shape.crop.h)) - y };
        const face = featherFace(image, crop, margin);
        if (face) {
          art.face = face;
          art.crop = crop;
        }
      }
      ready.set(url, art);
      resolve(art);
    };
    image.onerror = () => {
      ready.set(url, null);
      resolve(null);
    };
    image.src = url;
  });
  pending.set(url, promise);
  return promise;
}

/** The logo if it has loaded; undefined while it is on its way (and it starts loading). */
export function logoNow(url: string): LogoArt | null | undefined {
  if (ready.has(url)) return ready.get(url);
  void loadLogo(url);
  return undefined;
}
