import { describe, expect, it } from "vitest";
import { ARCH_BELOW, PILL_FROM, RIM, insidePlate, plateFor, platePerimeter, platePoint, plateReach, plateShape } from "../src/midnight/plate.ts";
import { BADGE_R, FILM_STYLE_SCENES, LOGO_IN, MANDALA_REVEAL, type Reveal } from "../src/midnight/styles.ts";
import { outlinePoints } from "../src/greeting/logo.ts";
import { MIDNIGHT, T } from "../src/midnight/timeline.ts";

const ASPECTS = [0.25, 0.4, 0.6, ARCH_BELOW, 0.9, 1, 1.25, PILL_FROM - 0.01, PILL_FROM, 2.2, 3.5, 5, 8];
const REVEALS: Array<[string, Reveal, { x: number; y: number }]> = [
  ["mandala", MANDALA_REVEAL, { x: 540, y: 700 }],
  ...Object.entries(FILM_STYLE_SCENES).map(([id, st]) => {
    const rest = st!.badge(14);
    return [id, st!.reveal, { x: rest.x, y: rest.y }] as [string, Reveal, { x: number; y: number }];
  }),
];

/** What the old round badge gave a logo: the largest box of its shape in a circle of BADGE_R. */
function oldBadge(aspect: number) {
  const w = 2 * BADGE_R * Math.cos(Math.atan(1 / aspect)) * 0.84;
  return { w, h: w / aspect };
}

describe("the logo's plate", () => {
  it("is shaped to the logo: a medallion, a long pill for a wordmark, an arch for a stacked logo", () => {
    expect(plateShape(1)).toBe("medallion");
    expect(plateShape(PILL_FROM)).toBe("pill");
    expect(plateShape(4)).toBe("pill");
    expect(plateShape(ARCH_BELOW)).toBe("arch");
    expect(plateShape(0.4)).toBe("arch");
    const word = plateFor(800, 200, MANDALA_REVEAL.room);
    expect(word.hw).toBeGreaterThan(word.hh * 1.5);
    const stack = plateFor(300, 440, MANDALA_REVEAL.room);
    expect(stack.hh).toBeGreaterThan(stack.hw);
  });

  it("never crops a logo, stays in its room, and shows every logo larger than the old badge", () => {
    for (const [id, reveal] of REVEALS) {
      for (const a of ASPECTS) {
        const p = plateFor(a * 100, 100, reveal.room);
        const { x, y, w, h } = p.logo;
        const label = `${id} at ${a}`;
        expect(w / h, label).toBeCloseTo(a, 6);
        for (const [cx, cy] of [
          [x - w / 2, y - h / 2],
          [x + w / 2, y - h / 2],
          [x - w / 2, y + h / 2],
          [x + w / 2, y + h / 2],
        ])
          expect(insidePlate(p, cx, cy), label).toBe(true);
        expect(p.hw, label).toBeLessThanOrEqual(reveal.room.w + 1e-9);
        expect(p.hh, label).toBeLessThanOrEqual(reveal.room.h + 1e-9);
        expect(w * h, label).toBeGreaterThanOrEqual(oldBadge(a).w * oldBadge(a).h * 0.99);
      }
    }
  });

  it("sits in the frame, its rim above the words, wherever each style rests it", () => {
    for (const [id, reveal, at] of REVEALS) {
      for (const a of ASPECTS) {
        const p = plateFor(a * 100, 100, reveal.room);
        const rim = RIM.hair * p.unit;
        expect(at.x - p.hw - rim, `${id} at ${a}`).toBeGreaterThan(30);
        expect(at.x + p.hw + rim, `${id} at ${a}`).toBeLessThan(1050);
        expect(at.y - p.hh - rim, `${id} at ${a}`).toBeGreaterThan(60);
        expect(at.y + p.hh + rim, `${id} at ${a}`).toBeLessThan(1110);
      }
    }
  });

  it("walks its outline evenly, with outward normals, for the rim's ticks", () => {
    for (const a of [1, 3, 0.5]) {
      const p = plateFor(a * 100, 100, MANDALA_REVEAL.room);
      const grow = RIM.ticks * p.unit;
      const top = platePoint(p, 0, grow);
      expect(top.x).toBeCloseTo(0, 6);
      expect(top.ny).toBeCloseTo(-1, 6);
      const n = 400;
      let length = 0;
      for (let i = 0; i < n; i++) {
        const q = platePoint(p, i / n, grow);
        const r = platePoint(p, (i + 1) / n, grow);
        length += Math.hypot(r.x - q.x, r.y - q.y);
        // on the grown outline, its normal pointing out
        expect(insidePlate(p, q.x - q.nx * 2, q.y - q.ny * 2, grow)).toBe(true);
        expect(insidePlate(p, q.x + q.nx * 2, q.y + q.ny * 2, grow)).toBe(false);
      }
      expect(length / platePerimeter(p, grow)).toBeGreaterThan(0.98);
      expect(length / platePerimeter(p, grow)).toBeLessThan(1.001);
    }
  });

  it("knows how far its edge is in any direction, where the rays start", () => {
    for (const a of [1, 3, 0.5]) {
      const p = plateFor(a * 100, 100, MANDALA_REVEAL.room);
      for (let i = 0; i < 24; i++) {
        const ang = (i / 24) * Math.PI * 2;
        const d = plateReach(p, ang, 10);
        expect(insidePlate(p, Math.cos(ang) * (d - 1), Math.sin(ang) * (d - 1), 10)).toBe(true);
        expect(insidePlate(p, Math.cos(ang) * (d + 1), Math.sin(ang) * (d + 1), 10)).toBe(false);
      }
    }
  });
});

describe("the logo's outline", () => {
  const square = (x: number, y: number) => x >= 10 && x < 30 && y >= 10 && y < 30;

  it("puts points on the logo's edges, spread out, in its box", () => {
    const pts = outlinePoints(square, 40, 40, 30);
    expect(pts).toHaveLength(30);
    for (const [x, y] of pts) {
      const px = (x + 0.5) * 40 - 0.5;
      const py = (y + 0.5) * 40 - 0.5;
      const onEdge = (px === 10 || px === 29 || py === 10 || py === 29) && square(Math.round(px), Math.round(py));
      expect(onEdge).toBe(true);
    }
    // evenly: twelve points round a 76 px outline are never bunched together
    const few = outlinePoints(square, 40, 40, 12);
    let nearest = Infinity;
    for (let i = 0; i < few.length; i++)
      for (let j = i + 1; j < few.length; j++) nearest = Math.min(nearest, Math.hypot((few[i][0] - few[j][0]) * 40, (few[i][1] - few[j][1]) * 40));
    expect(nearest).toBeGreaterThanOrEqual(76 / 12 / 2);
  });

  it("orders them clockwise from the top, so the sparks land in one sweep", () => {
    const pts = outlinePoints(square, 40, 40, 30);
    const mx = pts.reduce((sum, [x]) => sum + x, 0) / pts.length;
    const my = pts.reduce((sum, [, y]) => sum + y, 0) / pts.length;
    const turns = pts.map(([x, y]) => {
      const a = Math.atan2(y - my, x - mx) + Math.PI / 2;
      return a < 0 ? a + Math.PI * 2 : a;
    });
    for (let i = 1; i < turns.length; i++) expect(turns[i]).toBeGreaterThanOrEqual(turns[i - 1] - 1e-9);
  });

  it("is the same every time, and has somewhere to land on an empty logo", () => {
    expect(outlinePoints(square, 40, 40, 30)).toEqual(outlinePoints(square, 40, 40, 30));
    const empty = outlinePoints(() => false, 40, 40, 12);
    expect(empty).toHaveLength(12);
    for (const [x, y] of empty) expect(Math.hypot(x, y)).toBeCloseTo(0.42, 6);
  });
});

describe("how each film brings the logo in", () => {
  it("in a holder of its own: no two films alike", () => {
    const holders = REVEALS.map(([, reveal]) => reveal.holder);
    expect(new Set(holders).size).toBe(holders.length);
    expect(holders).toHaveLength(10);
  });

  it("after midnight, once the year has gone, and in before the name blooms", () => {
    for (const [id, reveal] of REVEALS) {
      const st = id === "mandala" ? null : FILM_STYLE_SCENES[id as keyof typeof FILM_STYLE_SCENES]!;
      expect(reveal.land, id).toBeGreaterThan(MIDNIGHT + 0.5);
      // the year has started to give way before the logo is in
      if (st?.year) expect(reveal.land, id).toBeGreaterThanOrEqual(st.yearOut[0]);
      // the logo is in and showing by the time the name blooms
      expect(reveal.land + 0.6, id).toBeLessThanOrEqual(T.name[0] + 0.2);
      expect(reveal.land, id).toBeGreaterThanOrEqual(LOGO_IN[0]);
      expect(reveal.land, id).toBeLessThanOrEqual(LOGO_IN[1]);
    }
  });
});
