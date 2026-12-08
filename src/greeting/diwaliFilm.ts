import { renderMusic } from "../audio/music.ts";
import { loadGreetingFonts } from "../lib/fonts.ts";
import type { Film } from "./film.ts";
import { DURATION, GreetingRenderer, STAGE_SETTLE, STILL_FRAME } from "./renderer.ts";

/** The Diwali 2026 film. Only Diwali links already sent open it, so it is its own chunk. */
export const diwaliFilm: Film = {
  id: "diwali",
  duration: DURATION,
  stageSettle: STAGE_SETTLE,
  stillFrame: STILL_FRAME,
  create: (canvas, mode) => new GreetingRenderer(canvas, mode),
  loadFonts: (data) => loadGreetingFonts(data.recipientName),
  renderMusic,
};
