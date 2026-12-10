import type { Rect, RenderMode, SceneData } from "./frame.ts";

/** What the player and the exporter need from a film's renderer. */
export interface FilmRenderer {
  /** Draw the closing invitation (the site address). On in the exported video only. */
  showInvite: boolean;
  setData(data: SceneData): void;
  resize(width: number, height: number, region?: Rect): void;
  /** Stage mode: words set beside the stage (canvas pixels), which the page's backdrop scene keeps out of; null for none. */
  keepClear?(aside: Rect | null): void;
  /** A pure function of the data and the time, so the page and the video are the same frames. */
  draw(t: number): void;
}

/**
 * One film: its renderer, its score and its timings. The player (`SceneCanvas`),
 * the greeting page and the MP4 exporter take one of these, so a new film is a
 * new `Film` and nothing else. The films are `midnightFilm` (src/midnight, the
 * site's New Year 2027 film), the New Year room film (src/newyear/film) and the
 * Diwali 2026 film (`./diwaliFilm.ts`, kept so Diwali links already sent still play).
 */
export interface Film {
  id: string;
  duration: number;
  /** Where a live stage settles. */
  stageSettle: number;
  /** A still frame with the whole greeting composed, for reduced motion. */
  stillFrame: number;
  create(canvas: HTMLCanvasElement, mode: RenderMode): FilmRenderer;
  loadFonts(data: SceneData): Promise<void>;
  /** The score for this greeting (a business's film may sound different: no fireworks). */
  renderMusic(data?: SceneData): Promise<AudioBuffer>;
}
