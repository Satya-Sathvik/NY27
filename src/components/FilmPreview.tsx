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
 * shows the composed greeting as a still.
 */
export function FilmPreview({ data, film = midnightFilm, playKey = 0, label, className = "" }: { data: SceneData; film?: Film; playKey?: number; label: string; className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<FilmRenderer | null>(null);
  const dataRef = useRef(data);
  const lastTRef = useRef(0);
  dataRef.current = data;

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
    const paint = (t: number) => {
      lastTRef.current = t;
      rendererRef.current?.draw(t);
    };
    const tick = (now: number) => {
      if (!alive || !visible) return;
      const t = ((now - start) / 1000) % (film.duration + HOLD);
      paint(Math.min(t, film.duration));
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
