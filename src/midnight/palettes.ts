/**
 * Each business film style's own colours (the user's request, 9 Dec 2026: "all are in
 * blue colour only, I want it to be colourful"). The Midnight Mandala keeps the site's
 * indigo and champagne exactly, so every personal greeting looks as it always has; the
 * other nine get a sky, words, fireworks and confetti of their own: rosé, bronze, neon,
 * saffron dusk, aurora violet, emerald and ruby, crimson, fuchsia and moonlit teal.
 *
 * A palette is read by the renderer (sky, words, glows, fireworks, confetti, the badge's
 * ring) and by the style scenes through `tint`, which turns the scenes' night-blue solids
 * (doors, buildings, calendar pages, the gift box, the window) into the style's own body
 * colour and their gold into its light. Every palette stays a dark sky with light words,
 * because the fireworks and glows add light ("lighter") and would vanish on a pale one.
 * Text colours keep at least 4.5:1 against the foot of their sky (tests/filmStyles.test.ts).
 */
import type { FilmStyleId } from "../../shared/filmStyles.ts";
import { AMBER, CHAMPAGNE, ROSE_GOLD, SILVER, WHITE_GOLD, type Rgb } from "./timeline.ts";

export interface FilmPalette {
  /** The sky, top to foot (four stops). */
  sky: readonly [string, string, string, string];
  /** The deeper patches that give the sky distance. */
  veil: Rgb;
  /** The faint warm haze along the foot, and how strong it is. */
  haze: Rgb;
  hazeA: number;
  /** The stars. */
  star: Rgb;
  /** The words: the wish and sign-off, the quieter lines, and the shadow under them. */
  ink: string;
  inkDim: string;
  shadow: string;
  /** The recipient's name, and the highlight that crosses it once. */
  name: string;
  nameHi: string;
  /** The film's light: the name's aura, the warmth behind the scene, the chime, motes. */
  glow: Rgb;
  /** The warm edge of that light. */
  edge: Rgb;
  /** White-hot: glitter, the chime's ring, the badge's highlight. */
  white: Rgb;
  /** The scenes' own gold, champagne line and pale light, in this style's colours. */
  lit: Rgb;
  line: Rgb;
  pale: Rgb;
  /** What the scenes' night-blue solids become; null keeps them blue (the mandala's night). */
  body: Rgb | null;
  /** The fireworks' colours, taken in turn; null keeps the film's own champagne show. */
  fireworks: readonly Rgb[] | null;
  confetti: readonly Rgb[];
}

const MIDNIGHT_PALETTE: FilmPalette = {
  sky: ["#060915", "#0b1229", "#111a3c", "#18224b"],
  veil: [44, 54, 122],
  haze: [255, 159, 90],
  hazeA: 0.05,
  star: [236, 236, 255],
  ink: "#f6f1e7",
  inkDim: "#cfc8da",
  shadow: "rgba(3,5,16,0.65)",
  name: "#ffd86b",
  nameHi: "#fff7dc",
  glow: CHAMPAGNE,
  edge: AMBER,
  white: WHITE_GOLD,
  lit: [255, 216, 107],
  line: [236, 217, 164],
  pale: [255, 244, 204],
  body: null,
  fireworks: null,
  confetti: [CHAMPAGNE, AMBER, [246, 241, 231], [232, 199, 122]],
};

export const FILM_PALETTES: Record<FilmStyleId, FilmPalette> = {
  mandala: MIDNIGHT_PALETTE,
  // Rosé Bubbly: a mauve-rosé night, blush light, rose-gold name
  toast: {
    sky: ["#100710", "#26101f", "#3f1a30", "#5a2640"],
    veil: [140, 50, 100],
    haze: [255, 170, 150],
    hazeA: 0.07,
    star: [255, 228, 236],
    ink: "#fff3ee",
    inkDim: "#ecc6d2",
    shadow: "rgba(16,4,10,0.65)",
    name: "#ffc4b0",
    nameHi: "#fff1ec",
    glow: [255, 180, 190],
    edge: [255, 120, 160],
    white: [255, 236, 232],
    lit: [255, 205, 170],
    line: [246, 206, 196],
    pale: [255, 236, 228],
    body: [92, 34, 62],
    fireworks: [ROSE_GOLD, [255, 150, 185], [255, 236, 240], [240, 120, 170], [255, 214, 190]],
    confetti: [[255, 170, 195], [255, 214, 190], [255, 240, 236], [235, 130, 170]],
  },
  // Copper & Gilt: a warm copper night, gilt light through the doors
  doors: {
    sky: ["#0e0703", "#241306", "#40230c", "#5c3314"],
    veil: [150, 90, 40],
    haze: [255, 200, 120],
    hazeA: 0.07,
    star: [255, 240, 210],
    ink: "#fff6e6",
    inkDim: "#e2d0b0",
    shadow: "rgba(12,7,2,0.65)",
    name: "#f6c35a",
    nameHi: "#fff3d0",
    glow: [246, 195, 90],
    edge: [214, 130, 60],
    white: [255, 240, 205],
    lit: [246, 195, 90],
    line: [228, 196, 140],
    pale: [255, 238, 196],
    body: [88, 58, 34],
    fireworks: [[246, 195, 90], [255, 240, 205], [214, 130, 60], [255, 170, 110], [230, 210, 160]],
    confetti: [[246, 195, 90], [214, 130, 60], [255, 240, 205], [200, 160, 100]],
  },
  // Neon Skyline: violet city night, cyan and pink neon, amber windows
  windows: {
    sky: ["#05040f", "#0f0a26", "#241242", "#4a1552"],
    veil: [110, 40, 170],
    haze: [255, 95, 162],
    hazeA: 0.1,
    star: [220, 240, 255],
    ink: "#eef3ff",
    inkDim: "#c3c8e6",
    shadow: "rgba(4,3,14,0.7)",
    name: "#4de1ff",
    nameHi: "#e6fcff",
    glow: [77, 225, 255],
    edge: [255, 95, 162],
    white: [230, 250, 255],
    lit: [255, 210, 122],
    line: [150, 225, 255],
    pale: [255, 240, 210],
    body: [52, 30, 100],
    fireworks: [[77, 225, 255], [255, 95, 162], [255, 210, 122], [170, 120, 255], [230, 250, 255]],
    confetti: [[77, 225, 255], [255, 95, 162], [255, 210, 122], [170, 120, 255]],
  },
  // Saffron Dusk: plum dusk warming to orange at the foot, saffron lanterns
  lanterns: {
    sky: ["#0f0617", "#25102c", "#4a1a3a", "#86372f"],
    veil: [150, 60, 90],
    haze: [255, 140, 60],
    hazeA: 0.12,
    star: [255, 236, 214],
    ink: "#fff0e0",
    inkDim: "#ecd0c0",
    shadow: "rgba(16,5,12,0.65)",
    name: "#ffc47a",
    nameHi: "#fff1dc",
    glow: [255, 170, 90],
    edge: [255, 110, 70],
    white: [255, 238, 214],
    lit: [255, 196, 122],
    line: [240, 200, 160],
    pale: [255, 236, 206],
    body: [86, 36, 58],
    fireworks: [[255, 154, 60], [255, 196, 122], [255, 110, 150], [255, 238, 214], [255, 120, 80]],
    confetti: [[255, 154, 60], [255, 196, 122], [255, 110, 150], [255, 238, 214]],
  },
  // Aurora Violet: a violet night with an aurora-green edge, lilac stars
  stars: {
    sky: ["#06030e", "#130a29", "#221448", "#2c1f63"],
    veil: [120, 70, 210],
    haze: [110, 240, 200],
    hazeA: 0.09,
    star: [235, 230, 255],
    ink: "#f3efff",
    inkDim: "#cfc6ea",
    shadow: "rgba(6,3,16,0.7)",
    name: "#e3d4ff",
    nameHi: "#ffffff",
    glow: [190, 160, 255],
    edge: [110, 240, 200],
    white: [240, 236, 255],
    lit: [214, 196, 255],
    line: [200, 186, 240],
    pale: [244, 240, 255],
    body: [60, 40, 120],
    fireworks: [[190, 160, 255], [110, 240, 200], [255, 170, 230], [240, 236, 255], SILVER],
    confetti: [[190, 160, 255], [110, 240, 200], [255, 170, 230], [240, 236, 255]],
  },
  // Emerald & Ruby: a royal emerald night, ruby and gold sparks
  crown: {
    sky: ["#010c08", "#031a14", "#062a20", "#0b3d2e"],
    veil: [20, 120, 85],
    haze: [255, 77, 109],
    hazeA: 0.07,
    star: [225, 255, 240],
    ink: "#f3fbf6",
    inkDim: "#c0dccf",
    shadow: "rgba(1,10,7,0.7)",
    name: "#ffd86b",
    nameHi: "#fff7dc",
    glow: [255, 216, 107],
    edge: [255, 77, 109],
    white: [255, 246, 220],
    lit: [255, 216, 107],
    line: [236, 217, 164],
    pale: [255, 244, 204],
    body: [16, 74, 56],
    fireworks: [[255, 77, 109], [255, 216, 107], [90, 235, 170], [255, 246, 220], [255, 140, 160]],
    confetti: [[255, 77, 109], [255, 216, 107], [90, 235, 170], [255, 246, 220]],
  },
  // Crimson & Ivory: a deep crimson night, red calendar pages, ivory words
  calendar: {
    sky: ["#0e0203", "#230607", "#3e0b0d", "#5a1212"],
    veil: [150, 30, 40],
    haze: [255, 180, 120],
    hazeA: 0.07,
    star: [255, 236, 230],
    ink: "#fff4ec",
    inkDim: "#ecccc6",
    shadow: "rgba(14,2,3,0.7)",
    name: "#fff1e0",
    nameHi: "#ffffff",
    glow: [255, 120, 105],
    edge: [255, 70, 60],
    white: [255, 244, 236],
    lit: [255, 200, 150],
    line: [245, 215, 200],
    pale: [255, 240, 230],
    body: [110, 24, 28],
    fireworks: [[255, 70, 60], [255, 244, 236], [255, 200, 110], [255, 140, 120], [255, 110, 150]],
    confetti: [[255, 70, 60], [255, 244, 236], [255, 200, 110], [255, 150, 130]],
  },
  // Fuchsia Ribbon: a fuchsia night, a fuchsia box, gold ribbon and mint confetti
  gift: {
    sky: ["#0e0214", "#260734", "#430d52", "#601270"],
    veil: [180, 40, 160],
    haze: [255, 200, 90],
    hazeA: 0.08,
    star: [255, 230, 250],
    ink: "#fff0fb",
    inkDim: "#ecc8e6",
    shadow: "rgba(14,2,16,0.7)",
    name: "#ffcf5c",
    nameHi: "#fff6dc",
    glow: [255, 120, 200],
    edge: [255, 200, 90],
    white: [255, 240, 250],
    lit: [255, 207, 92],
    line: [255, 190, 230],
    pale: [255, 240, 220],
    body: [120, 30, 120],
    fireworks: [[255, 120, 200], [255, 207, 92], [120, 240, 210], [255, 240, 250], [190, 120, 255]],
    confetti: [[255, 120, 200], [255, 207, 92], [120, 240, 210], [255, 240, 250]],
  },
  // Moonlit Teal: a deep teal night, moonlight and sage
  moon: {
    sky: ["#020b0c", "#05191c", "#0a2a2e", "#0f3e42"],
    veil: [20, 110, 110],
    haze: [156, 201, 185],
    hazeA: 0.07,
    star: [230, 250, 245],
    ink: "#eef6f2",
    inkDim: "#b4d2c9",
    shadow: "rgba(2,10,11,0.7)",
    name: "#f3ecd2",
    nameHi: "#ffffff",
    glow: [243, 236, 210],
    edge: [156, 201, 185],
    white: [250, 248, 236],
    lit: [243, 226, 170],
    line: [200, 225, 212],
    pale: [250, 246, 230],
    body: [18, 70, 72],
    fireworks: [[243, 236, 210], [156, 201, 185], [255, 214, 150], [200, 240, 255], [250, 248, 236]],
    confetti: [[243, 236, 210], [156, 201, 185], [255, 214, 150], [250, 248, 236]],
  },
};

export function paletteOf(style: FilmStyleId): FilmPalette {
  return FILM_PALETTES[style] ?? MIDNIGHT_PALETTE;
}

/** "#rrggbb" as an Rgb. */
export function hexRgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1, 7), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** The night-blue the scenes draw their solids in, as their reference shade. */
const NIGHT_REF = 34 + 45 + 92;

/** Whether a colour is one of the scenes' night-blue solids (a door, a page, the box). */
export function isNightBlue([r, g, b]: Rgb): boolean {
  return b > r + 12 && b >= g && Math.max(r, g, b) <= 140;
}

/**
 * The scenes' colours in a palette: night-blue solids become the palette's body colour at
 * the same depth, and the scenes' gold, champagne and pale light become its own.
 * `gold`, `champ` and `pale` are the scenes' constants, matched by identity.
 */
export function makeTint(pal: FilmPalette, gold: Rgb, champ: Rgb, pale: Rgb): (rgb: Rgb) => Rgb {
  if (pal === MIDNIGHT_PALETTE) return (rgb) => rgb;
  return (rgb) => {
    if (rgb === gold) return pal.lit;
    if (rgb === champ) return pal.line;
    if (rgb === pale) return pal.pale;
    if (pal.body && isNightBlue(rgb)) {
      const k = (rgb[0] + rgb[1] + rgb[2]) / NIGHT_REF;
      const [r, g, b] = pal.body;
      return [Math.min(255, Math.round(r * k)), Math.min(255, Math.round(g * k)), Math.min(255, Math.round(b * k))];
    }
    return rgb;
  };
}
