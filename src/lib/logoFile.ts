/**
 * A business's logo file, made ready to upload: checked (PNG, JPG, WebP or SVG, at most
 * 2 MB), drawn onto a canvas at no more than 512 px a side with its transparency kept,
 * and saved as a PNG (a WebP if the PNG is too large). An SVG is rasterised here, so
 * the server only ever stores and serves plain pixels, never markup.
 */
import { BUSINESS_LIMITS } from "../../shared/business.ts";

export const LOGO_ACCEPT = "image/png,image/jpeg,image/webp,image/svg+xml,.png,.jpg,.jpeg,.webp,.svg";

const TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/svg+xml": "svg",
};

export class LogoError extends Error {}

function kindOf(file: File): string | null {
  if (TYPES[file.type]) return TYPES[file.type];
  const ext = file.name.toLowerCase().split(".").pop() ?? "";
  if (ext === "jpeg" || ext === "jpg") return "jpg";
  return ["png", "webp", "svg"].includes(ext) ? ext : null;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new LogoError("We couldn't open that image. Try another file."));
    img.src = url;
  });
}

/** An SVG with no width and height of its own: size it from its viewBox (or a square). */
async function svgSized(file: File): Promise<Blob> {
  const text = await file.text();
  const doc = new DOMParser().parseFromString(text, "image/svg+xml");
  const svg = doc.documentElement;
  if (svg.nodeName.toLowerCase() !== "svg" || doc.getElementsByTagName("parsererror").length)
    throw new LogoError("That SVG couldn't be read. Try exporting it again, or use a PNG.");
  const box = (svg.getAttribute("viewBox") ?? "").trim().split(/[\s,]+/).map(Number);
  const vw = box.length === 4 && box[2] > 0 ? box[2] : 0;
  const vh = box.length === 4 && box[3] > 0 ? box[3] : 0;
  const ratio = vw && vh ? vw / vh : 1;
  const w = ratio >= 1 ? 1024 : Math.round(1024 * ratio);
  const h = ratio >= 1 ? Math.round(1024 / ratio) : 1024;
  svg.setAttribute("width", String(w));
  svg.setAttribute("height", String(h));
  if (!svg.getAttribute("viewBox") && !vw) svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
  return new Blob([new XMLSerializer().serializeToString(svg)], { type: "image/svg+xml" });
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

/** Trim fully transparent margins, so a logo with a lot of empty canvas still fills its badge. */
function trimBox(c: CanvasRenderingContext2D, w: number, h: number): { x: number; y: number; w: number; h: number } {
  try {
    const { data } = c.getImageData(0, 0, w, h);
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        if (data[(y * w + x) * 4 + 3] > 8) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
    if (x1 < 0) return { x: 0, y: 0, w, h };
    const pad = Math.round(Math.max(x1 - x0, y1 - y0) * 0.04);
    x0 = Math.max(0, x0 - pad);
    y0 = Math.max(0, y0 - pad);
    x1 = Math.min(w - 1, x1 + pad);
    y1 = Math.min(h - 1, y1 + pad);
    return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  } catch {
    return { x: 0, y: 0, w, h };
  }
}

async function rasterise(img: HTMLImageElement, max: number): Promise<HTMLCanvasElement> {
  const iw = img.naturalWidth || 512;
  const ih = img.naturalHeight || 512;
  // first at a working size, to trim empty margins
  const k0 = Math.min(1, 1024 / Math.max(iw, ih));
  const work = document.createElement("canvas");
  work.width = Math.max(1, Math.round(iw * k0));
  work.height = Math.max(1, Math.round(ih * k0));
  const wc = work.getContext("2d", { willReadFrequently: true })!;
  wc.imageSmoothingQuality = "high";
  wc.drawImage(img, 0, 0, work.width, work.height);
  const box = trimBox(wc, work.width, work.height);
  const k = Math.min(1, max / Math.max(box.w, box.h));
  const out = document.createElement("canvas");
  out.width = Math.max(1, Math.round(box.w * k));
  out.height = Math.max(1, Math.round(box.h * k));
  const oc = out.getContext("2d")!;
  oc.imageSmoothingQuality = "high";
  oc.drawImage(work, box.x, box.y, box.w, box.h, 0, 0, out.width, out.height);
  return out;
}

export interface PreparedLogo {
  blob: Blob;
  /** A blob: URL for the live preview; revoke it when the logo is replaced. */
  previewUrl: string;
  width: number;
  height: number;
}

/** Check and normalise a picked logo file. Throws LogoError with words for the person. */
export async function prepareLogo(file: File): Promise<PreparedLogo> {
  const kind = kindOf(file);
  if (!kind) throw new LogoError("Use a PNG, JPG, WebP or SVG logo.");
  if (file.size > BUSINESS_LIMITS.logoFileMax) throw new LogoError("That file is over 2 MB. Try a smaller one.");
  if (file.size === 0) throw new LogoError("That file is empty. Try another one.");
  let source: Blob = file;
  if (kind === "svg") source = await svgSized(file);
  const url = URL.createObjectURL(source);
  try {
    const img = await loadImage(url);
    for (const max of [512, 384, 256]) {
      const canvas = await rasterise(img, max);
      let blob = await toBlob(canvas, "image/png");
      if (blob && blob.size > BUSINESS_LIMITS.logoBytesMax) {
        const webp = await toBlob(canvas, "image/webp", 0.9);
        if (webp && webp.type === "image/webp" && webp.size < blob.size) blob = webp;
      }
      if (blob && blob.size <= BUSINESS_LIMITS.logoBytesMax) {
        return { blob, previewUrl: URL.createObjectURL(blob), width: canvas.width, height: canvas.height };
      }
    }
    throw new LogoError("That logo is too detailed to use. Try a simpler or smaller file.");
  } finally {
    URL.revokeObjectURL(url);
  }
}
