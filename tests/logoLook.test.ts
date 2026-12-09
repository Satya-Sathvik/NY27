import { describe, expect, it } from "vitest";
import { dominantColour, readLook } from "../src/greeting/logo.ts";

/** An N×N RGBA image painted pixel by pixel: `paint(x, y)` gives [r, g, b, a] (a 0–255). */
function image(N: number, paint: (x: number, y: number) => readonly [number, number, number, number]) {
  const data = new Uint8ClampedArray(N * N * 4);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const [r, g, b, a] = paint(x, y);
      data.set([r, g, b, a], (y * N + x) * 4);
    }
  return data;
}

const N = 64;
/** Outside a rounded card's corners (radius rad, in pixels). */
const corner = (x: number, y: number, rad: number) => {
  const cx = Math.min(Math.max(x, rad), N - 1 - rad);
  const cy = Math.min(Math.max(y, rad), N - 1 - rad);
  return Math.hypot(x - cx, y - cy) > rad;
};
/** A glyph in the middle: a white block. */
const glyph = (x: number, y: number) => x > 20 && x < 44 && y > 18 && y < 46;
/** A tiny, repeatable wobble, like a JPEG's. */
const noise = (x: number, y: number) => (((x * 7 + y * 13) % 9) - 4);

describe("what a logo stands on", () => {
  it("a dark card with rounded corners: the whole plate takes the card's colour", () => {
    const look = readLook(
      image(N, (x, y) => (corner(x, y, 9) ? [0, 0, 0, 0] : glyph(x, y) ? [255, 255, 255, 255] : [43, 43, 43, 255])),
      N,
    );
    expect(look.solid).toBe(true);
    expect(look.disc).toBe("rgb(43,43,43)");
    expect(look.top).toEqual(look.bottom);
  });

  it("a black JPG with noise: black", () => {
    const look = readLook(image(N, (x, y) => (glyph(x, y) ? [250, 250, 250, 255] : [Math.max(0, 4 + noise(x, y)), Math.max(0, 4 + noise(x, y)), Math.max(0, 4 + noise(x, y)), 255])), N);
    expect(look.solid).toBe(true);
    const [r, g, b] = look.disc.match(/\d+/g)!.map(Number);
    expect(Math.max(r, g, b)).toBeLessThan(10);
  });

  it("a card that shades from top to bottom: both ends, in order", () => {
    const top = [34, 50, 90];
    const foot = [17, 26, 48];
    const look = readLook(
      image(N, (x, y) => {
        if (corner(x, y, 12)) return [0, 0, 0, 0];
        if (glyph(x, y)) return [244, 213, 141, 255];
        const v = y / (N - 1);
        return [Math.round(top[0] + (foot[0] - top[0]) * v), Math.round(top[1] + (foot[1] - top[1]) * v), Math.round(top[2] + (foot[2] - top[2]) * v), 255];
      }),
      N,
    );
    expect(look.solid).toBe(true);
    for (let k = 0; k < 3; k++) {
      expect(Math.abs(look.top[k] - top[k])).toBeLessThanOrEqual(3);
      expect(Math.abs(look.bottom[k] - foot[k])).toBeLessThanOrEqual(3);
    }
  });

  it("a dark shape on clear pixels: an ivory plate; a light one: the night's blue", () => {
    const dark = readLook(image(N, (x, y) => (glyph(x, y) ? [20, 20, 20, 255] : [0, 0, 0, 0])), N);
    expect(dark.solid).toBe(false);
    expect(dark.disc).toBe("#f6f1e7");
    const light = readLook(image(N, (x, y) => (glyph(x, y) ? [250, 250, 250, 255] : [0, 0, 0, 0])), N);
    expect(light.solid).toBe(false);
    expect(light.disc).toBe("#0d1430");
  });

  it("a wordmark that runs off its edges on clear pixels is not mistaken for a background", () => {
    const look = readLook(image(N, (x, y) => (y > 24 && y < 40 ? [30, 30, 30, 255] : [0, 0, 0, 0])), N);
    expect(look.solid).toBe(false);
  });

  it("a photo with no transparency keeps its border's colour", () => {
    const look = readLook(image(N, (x, y) => [(x * 4) % 256, (y * 4) % 256, ((x + y) * 2) % 256, 255]), N);
    expect(look.solid).toBe(true);
  });

  it("dominantColour counts a background split across a bin boundary as one colour", () => {
    const px: number[] = [];
    for (let i = 0; i < 200; i++) px.push(i % 2 ? 127 : 129, 64, 64);
    for (let i = 0; i < 40; i++) px.push(255, 255, 255);
    const d = dominantColour(px)!;
    expect(d.share).toBeGreaterThan(0.8);
    expect(Math.abs(d.rgb[0] - 128)).toBeLessThanOrEqual(1);
  });
});
