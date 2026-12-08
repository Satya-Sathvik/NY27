/**
 * What every film shares: the greeting it draws, the two ways it is shown, and how
 * its 9:16 frame fits a screen. Kept apart from any one film, so the player and the
 * exporter don't pull a film's code in with them.
 */

export type RenderMode = "play" | "stage";

export interface SceneData {
  recipientName: string;
  message: string;
  seed: number;
  /** Optional: who it's from, signed at the bottom. */
  senderName?: string;
  /** Films with a choice of scene read it from here; the others ignore it. */
  look?: string;
  /** A business's greeting: its logo badge and name (the Midnight film only). */
  branding?: SceneBranding;
}

export interface SceneBranding {
  businessName: string;
  /** Shown faintly in the closing, only when the business chose to show it. */
  businessEmail?: string;
  /** Same-origin (or a blob: URL in the studio), so the canvas is never tainted. */
  logoUrl?: string;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The largest rect of the given aspect that fits W×H, centred. */
export function containRect(W: number, H: number, aspect: number): Rect {
  if (W / H > aspect) {
    const w = H * aspect;
    return { x: (W - w) / 2, y: 0, w, h: H };
  }
  const h = W / aspect;
  return { x: 0, y: (H - h) / 2, w: W, h };
}
