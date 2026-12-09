import { describe, expect, it } from "vitest";
import { DEFAULT_FILM_STYLE, FILM_STYLES, filmStyleLine, filmStyleLook, filmStyleOf, isFilmStyleLook } from "../shared/filmStyles.ts";
import { MIDNIGHT_LOOK, isMidnightLook, validateGreetingInput } from "../shared/greeting.ts";
import { CHAMP, FILM_STYLE_SCENES, GOLD, LOGO_IN, PALE } from "../src/midnight/styles.ts";
import { FILM_PALETTES, hexRgb, isNightBlue, makeTint, paletteOf } from "../src/midnight/palettes.ts";
import { drawAmbience, isNightLook, nightLook, nightStyleOf } from "../src/midnight/ambience.ts";
import { DURATION, MIDNIGHT, T } from "../src/midnight/timeline.ts";

describe("the business film styles", () => {
  it("are the ten the user approved, in order, the mandala first", () => {
    expect(FILM_STYLES.map((s) => s.name)).toEqual([
      "Midnight Mandala",
      "Champagne Toast",
      "Golden Doors",
      "City Windows",
      "Sky Lanterns",
      "Constellation",
      "Firework Crown",
      "Calendar Flip",
      "Gift Unwrap",
      "Moon Arch",
    ]);
    expect(DEFAULT_FILM_STYLE).toBe("mandala");
  });

  it("are stored as looks on the site's own film, which validation keeps", () => {
    expect(filmStyleLook("mandala")).toBe(MIDNIGHT_LOOK);
    for (const { id } of FILM_STYLES) {
      const look = filmStyleLook(id);
      expect(isFilmStyleLook(look)).toBe(true);
      expect(isMidnightLook(look)).toBe(true);
      expect(filmStyleOf(look)).toBe(id);
      const r = validateGreetingInput({ recipientName: "Valued Customers", message: "Hi", style: "warm", seed: 3, occasion: "newyear", look });
      expect(r.ok && r.value.look).toBe(look);
    }
  });

  it("fall back to the mandala for any other look", () => {
    for (const look of ["sky:faded", "sky:mandala", "sky:bogus", "loft:dawn", "", null, undefined]) {
      expect(filmStyleOf(look)).toBe("mandala");
    }
    expect(isFilmStyleLook("sky:faded")).toBe(false);
    expect(isFilmStyleLook("loft:dawn")).toBe(false);
  });

  it("describe the business's logo by name", () => {
    expect(filmStyleLine("moon", "Apex Studio")).toContain("the Apex Studio logo rises");
  });

  it("each have a scene, except the mandala, which the renderer draws itself", () => {
    for (const { id } of FILM_STYLES) expect(Boolean(FILM_STYLE_SCENES[id])).toBe(id !== "mandala");
  });

  it("all turn 2026 into 2027 at midnight, then bring the logo in, in the frame and above the words", () => {
    for (const [id, st] of Object.entries(FILM_STYLE_SCENES)) {
      if (!st) continue;
      // the year shows in the frame (the calendar writes it on its own pages)
      if (st.year) {
        expect(st.year.x, id).toBeGreaterThan(200);
        expect(st.year.x, id).toBeLessThan(880);
        expect(st.year.y, id).toBeLessThan(1100);
        // with a logo, it gives way only after it has rolled over and struck midnight
        expect(st.yearOut[0], id).toBeGreaterThanOrEqual(T.roll[1]);
      }
      // no badge until midnight has struck; every badge settled well before the film ends
      expect(st.badge(MIDNIGHT).shown, id).toBe(0);
      const end = st.badge(DURATION);
      expect(end.shown, id).toBe(1);
      expect(end.r, id).toBeCloseTo(end.R, 5);
      expect(end.x - end.r, id).toBeGreaterThan(60);
      expect(end.x + end.r, id).toBeLessThan(1020);
      expect(end.y + end.r, id).toBeLessThan(1110);
      expect(st.badge(LOGO_IN[1] + 0.3).shown, id).toBe(1);
    }
  });

  it("are pure functions of the time", () => {
    for (const st of Object.values(FILM_STYLE_SCENES)) {
      if (!st) continue;
      for (const t of [0, 5.6, 7.3, 9.9, 14]) expect(st.badge(t)).toEqual(st.badge(t));
    }
  });
});

describe("the studio's backdrop for each style", () => {
  /** A 2D context that records what is drawn, so a backdrop can be compared call for call. */
  function recorder() {
    const calls: unknown[] = [];
    const gradient = { addColorStop: (...a: unknown[]) => calls.push(["stop", ...a]) };
    const ctx = new Proxy({} as Record<string, unknown>, {
      get(target, key: string) {
        if (key in target) return target[key];
        return (...args: unknown[]) => {
          calls.push([key, ...args]);
          return key.startsWith("create") ? gradient : undefined;
        };
      },
      set(target, key: string, value) {
        target[key] = value;
        calls.push(["set", key, value]);
        return true;
      },
    });
    return { ctx: ctx as unknown as CanvasRenderingContext2D, calls };
  }
  const env = (t: number) => ({ W: 780, H: 9000, t, region: { x: 48, y: 552, w: 684, h: 768 } });

  it("names every style in a look the page alone uses, never one a greeting keeps", () => {
    for (const s of FILM_STYLES) {
      const look = nightLook(s.id);
      expect(isNightLook(look)).toBe(true);
      expect(nightStyleOf(look)).toBe(s.id);
      expect(isFilmStyleLook(look)).toBe(false);
    }
    expect(nightStyleOf("sky:night:bogus")).toBe("mandala");
    expect(isNightLook(MIDNIGHT_LOOK)).toBe(false);
  });

  it("draws every style, the same way each time for the same moment", () => {
    for (const s of FILM_STYLES) {
      const a = recorder();
      const b = recorder();
      drawAmbience(a.ctx, s.id, env(3.7), 1);
      drawAmbience(b.ctx, s.id, env(3.7), 1);
      expect(a.calls.length).toBeGreaterThan(5);
      expect(JSON.stringify(a.calls)).toBe(JSON.stringify(b.calls));
    }
  });

  it("draws nothing at strength zero", () => {
    const r = recorder();
    drawAmbience(r.ctx, "lanterns", env(2), 0);
    expect(r.calls).toEqual([]);
  });
});

// ——— Each style's colours (the user's request, 9 Dec 2026: "I want it to be colourful") ———

const lum = ([r, g, b]: readonly [number, number, number]) => {
  const ch = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
};
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(hexRgb(a)), lum(hexRgb(b))].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

describe("the film styles' palettes", () => {
  it("give every style its own colours, and keep the site's own night for the mandala", () => {
    for (const s of FILM_STYLES) expect(FILM_PALETTES[s.id]).toBeTruthy();
    const mandala = paletteOf("mandala");
    expect(mandala.sky).toEqual(["#060915", "#0b1229", "#111a3c", "#18224b"]);
    expect(mandala.name).toBe("#ffd86b");
    expect(mandala.body).toBeNull();
    expect(mandala.fireworks).toBeNull();
  });

  it("are ten different skies, each with its own name colour or fireworks", () => {
    const skies = new Set(FILM_STYLES.map((s) => FILM_PALETTES[s.id].sky.join()));
    expect(skies.size).toBe(FILM_STYLES.length);
    for (const s of FILM_STYLES.filter((x) => x.id !== "mandala")) {
      const p = FILM_PALETTES[s.id];
      expect(p.fireworks && p.fireworks.length >= 2).toBe(true);
      expect(p.body).not.toBeNull();
    }
  });

  it("keep the words readable on the lower sky, where they sit", () => {
    for (const s of FILM_STYLES) {
      const p = FILM_PALETTES[s.id];
      for (const bg of p.sky.slice(1)) {
        for (const fg of [p.ink, p.inkDim, p.name]) expect(contrast(fg, bg), `${s.id} ${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("turn the scenes' night-blue solids and gold into the style's own, and leave the mandala's alone", () => {
    const navy = [34, 45, 92] as const;
    const deep = [20, 28, 66] as const;
    const toast = makeTint(paletteOf("toast"), GOLD, CHAMP, PALE);
    expect(toast(navy)).toEqual(paletteOf("toast").body);
    const d = toast(deep);
    expect(d[2]).toBeLessThan(d[0]); // no longer blue
    expect(toast(GOLD)).toEqual(paletteOf("toast").lit);
    expect(toast([0, 0, 0])).toEqual([0, 0, 0]);
    expect(isNightBlue([207, 200, 218])).toBe(false); // the dim ink stays
    const mandala = makeTint(paletteOf("mandala"), GOLD, CHAMP, PALE);
    expect(mandala(navy)).toBe(navy);
    expect(mandala(GOLD)).toBe(GOLD);
  });
});
