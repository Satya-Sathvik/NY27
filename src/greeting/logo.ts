/**
 * A business's logo, ready for the canvas. Loaded once per URL and kept, so `draw(t)`
 * stays synchronous: the film awaits `loadLogo` before its first frame (alongside its
 * fonts), then reads `logoNow` while drawing.
 *
 * Logos come from our own origin (/api/logos/<id>) or, in the business studio, from
 * a blob: URL of the file being picked: both same-origin, so drawing one never taints
 * the canvas and the MP4 exporter can still read its frames.
 *
 * Each logo is looked at once to choose what it sits on inside its round badge: an
 * opaque logo (a JPG on white) gets a disc of its own edge colour, a dark logo with
 * transparency an ivory disc, a light one the night's own deep blue.
 */

export interface LogoArt {
  image: CanvasImageSource;
  width: number;
  height: number;
  /** The badge's fill behind the logo. */
  disc: string;
}

const pending = new Map<string, Promise<LogoArt | null>>();
const ready = new Map<string, LogoArt | null>();

const IVORY = "#f6f1e7";
const NIGHT = "#0d1430";

function analyse(image: HTMLImageElement): string {
  const N = 48;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = N;
    const c = canvas.getContext("2d", { willReadFrequently: true });
    if (!c) return IVORY;
    c.drawImage(image, 0, 0, N, N);
    const { data } = c.getImageData(0, 0, N, N);
    let clear = 0;
    let lum = 0;
    let weight = 0;
    const edge = [0, 0, 0, 0];
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const i = (y * N + x) * 4;
        const a = data[i + 3] / 255;
        if (a < 0.8) clear++;
        if (a > 0.5) {
          lum += a * (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
          weight += a;
        }
        if (x === 0 || y === 0 || x === N - 1 || y === N - 1) {
          edge[0] += data[i];
          edge[1] += data[i + 1];
          edge[2] += data[i + 2];
          edge[3]++;
        }
      }
    }
    if (clear / (N * N) < 0.02) {
      // Opaque: the badge continues the logo's own background.
      const [r, g, b, n] = edge;
      return `rgb(${Math.round(r / n)},${Math.round(g / n)},${Math.round(b / n)})`;
    }
    return weight && lum / weight > 0.62 ? NIGHT : IVORY;
  } catch {
    return IVORY;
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
    image.onload = () => {
      const width = image.naturalWidth || 512;
      const height = image.naturalHeight || 512;
      const art: LogoArt = { image, width, height, disc: analyse(image) };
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

/**
 * The largest rectangle of the logo's shape that fits inside a circle of radius r,
 * with a margin: a square logo gets the inscribed square, a wide wordmark a wide band.
 */
export function fitInCircle(width: number, height: number, r: number, margin = 0.84): { w: number; h: number } {
  const aspect = width / Math.max(1, height);
  const theta = Math.atan(1 / aspect);
  const w = 2 * r * Math.cos(theta) * margin;
  return { w, h: w / aspect };
}
