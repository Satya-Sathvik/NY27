import { useEffect, useRef } from "react";
import type { SceneData } from "../greeting/frame.ts";
import type { Film, FilmRenderer } from "../greeting/film.ts";
import { loadLogo } from "../greeting/logo.ts";
import { prefersReducedMotion } from "../lib/fonts.ts";
import { midnightFilm } from "../midnight/film.ts";

/** How long the last frame holds before the film plays again. */
const HOLD = 1.4;

/**
 * A small, silent player for the film in its own 9:16 box: the business studio's
 * style picker. It plays the whole film and loops, restarts from the top when
 * `playKey` changes, and pauses while it is off screen. With reduced motion it
 * shows the composed greeting as a still. `onLoop` is told each time it starts
 * again from the top on its own, so a score playing alongside can start again too.
 */
export function FilmPreview({
  data,
  film = midnightFilm,
  playKey = 0,
  label,
  className = "",
  onLoop,
}: {
  data: SceneData;
  film?: Film;
  playKey?: number;
  label: string;
  className?: string;
  onLoop?: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<FilmRenderer | null>(null);
  const dataRef = useRef(data);
  const lastTRef = useRef(0);
  const onLoopRef = useRef(onLoop);
  dataRef.current = data;
  onLoopRef.current = onLoop;

  // the renderer, sized to the canvas's box at up to 2× device pixels
  useEffect(() => {
    const canvas = canvasRef.current!;
    const renderer = film.create(canvas, "play");
    rendererRef.current = renderer;
    const layout = () => {
      const box = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      renderer.resize(Math.max(2, box.width * dpr), Math.max(2, box.height * dpr));
      renderer.setData(dataRef.current);
      renderer.draw(lastTRef.current);
    };
    layout();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(layout) : null;
    ro?.observe(canvas);
    return () => {
      ro?.disconnect();
      rendererRef.current = null;
    };
  }, [film]);

  // new words or a new style: the next frame draws them (a still frame is redrawn now, and once a logo arrives)
  useEffect(() => {
    rendererRef.current?.setData(data);
    if (!prefersReducedMotion()) return;
    rendererRef.current?.draw(lastTRef.current);
    let alive = true;
    const url = data.branding?.logoUrl;
    if (url)
      void loadLogo(url).then(() => {
        if (alive) rendererRef.current?.draw(lastTRef.current);
      });
    return () => {
      alive = false;
    };
  }, [data]);

  // the loop
  useEffect(() => {
    const canvas = canvasRef.current!;
    let raf = 0;
    let alive = true;
    let visible = true;
    let start = performance.now();
    let cycle = 0;
    const paint = (t: number) => {
      lastTRef.current = t;
      rendererRef.current?.draw(t);
    };
    const tick = (now: number) => {
      if (!alive || !visible) return;
      const elapsed = (now - start) / 1000;
      const round = Math.floor(elapsed / (film.duration + HOLD));
      if (round > cycle) {
        cycle = round;
        onLoopRef.current?.();
      }
      paint(Math.min(elapsed % (film.duration + HOLD), film.duration));
      raf = requestAnimationFrame(tick);
    };
    const io =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
            cancelAnimationFrame(raf);
            if (visible && alive) raf = requestAnimationFrame(tick);
          })
        : null;
    void film.loadFonts(dataRef.current).then(() => {
      if (!alive) return;
      rendererRef.current?.setData({ ...dataRef.current });
      if (prefersReducedMotion()) {
        paint(film.stillFrame);
        return;
      }
      start = performance.now();
      if (io) io.observe(canvas);
      else raf = requestAnimationFrame(tick);
    });
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      io?.disconnect();
    };
  }, [film, playKey]);

  return <canvas ref={canvasRef} role="img" aria-label={label} className={`block h-full w-full ${className}`} />;
}
