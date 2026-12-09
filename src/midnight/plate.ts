/**
 * The plate a business's logo lands on in the spark signature (the user's choice,
 * 9 Dec 2026). The plate is shaped to the logo, where before every logo had the same
 * small circle:
 * - a square mark gets a medallion;
 * - a wide wordmark gets a long pill;
 * - a tall, stacked logo gets an arch.
 * The logo is fitted inside whole and is never cropped.
 *
 * This is pure geometry in frame units, centred on (0, 0). The renderer sets the
 * transform (place, turn, scale) and the module can be tested without a canvas.
 */

export type PlateShape = "medallion" | "pill" | "arch";

/** The room a style gives the plate at the badge's place, in frame units. */
export interface PlateRoom {
  /** The medallion's radius. The rim, the rays and the glow are measured in it. */
  size: number;
  /** The most the plate may reach either side of its centre (half its width). */
  w: number;
  /** The most it may reach above or below its centre (half its height). */
  h: number;
}

export interface Plate {
  shape: PlateShape;
  /** Half the plate's width. */
  hw: number;
  /** Half the plate's height. */
  hh: number;
  /** The logo's box on the plate: its centre and its size. */
  logo: { x: number; y: number; w: number; h: number };
  /** The size the rim, the rays and the glow are measured in. */
  unit: number;
}

/** A logo this wide or wider (width over height) gets the long plate. */
export const PILL_FROM = 1.6;
/** A logo this narrow or narrower gets the arch. */
export const ARCH_BELOW = 0.75;

/** How far out from the plate's edge each ring of the rim sits, in units of the plate's size. */
export const RIM = { line: 0.036, ticks: 0.107, hair: 0.18 } as const;

export function plateShape(aspect: number): PlateShape {
  if (aspect >= PILL_FROM) return "pill";
  if (aspect <= ARCH_BELOW) return "arch";
  return "medallion";
}

/** The plate for a logo of this size, in the room a style gives it. */
export function plateFor(width: number, height: number, room: PlateRoom): Plate {
  const aspect = Math.max(0.05, width / Math.max(1, height));
  const shape = plateShape(aspect);
  const u = room.size;
  if (shape === "medallion") {
    const r = Math.min(u, room.w, room.h);
    // the largest box of the logo's shape inside the circle, with a margin
    const theta = Math.atan(1 / aspect);
    const w = 2 * r * Math.cos(theta) * 0.84;
    return { shape, hw: r, hh: r, logo: { x: 0, y: 0, w, h: w / aspect }, unit: u };
  }
  if (shape === "pill") {
    const hh = Math.min(room.h, u * 0.66);
    // The logo fills two thirds of the plate's height, as far as the room allows it.
    // Kept 0.45·hh in from each end, its corners stay clear of the rounded ends.
    let lh = hh * 2 * 0.66;
    let lw = lh * aspect;
    const maxW = 2 * (room.w - hh * 0.45);
    if (lw > maxW) {
      lw = maxW;
      lh = lw / aspect;
    }
    const hw = Math.min(room.w, Math.max(hh * 1.5, lw / 2 + hh * 0.45));
    return { shape, hw, hh, logo: { x: 0, y: 0, w: lw, h: lh }, unit: u };
  }
  // The arch has a round top of radius hw over straight sides. The logo sits as large as it can
  // under the curve, its top corners inside it, clear of the sides and the foot.
  const hw = Math.min(room.w, u * 0.8);
  const hh = Math.max(hw, Math.min(room.h, u * 1.15));
  const spring = -hh + hw;
  const inner = hw * 0.92;
  const foot = hh - hw * 0.12;
  const topAt = (half: number) => spring - Math.sqrt(Math.max(0, inner * inner - half * half));
  const fits = (lh: number) => {
    const half = (lh * aspect) / 2;
    return half <= hw * 0.76 && lh <= foot - topAt(half);
  };
  let lo = 0;
  let hi = 2 * hh;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (fits(mid)) lo = mid;
    else hi = mid;
  }
  const lh = lo;
  const lw = lh * aspect;
  const top = topAt(lw / 2);
  return { shape, hw, hh, logo: { x: 0, y: (top + foot) / 2, w: lw, h: lh }, unit: u };
}

/** Is a point inside the plate (grown outward by `grow`)? */
export function insidePlate(plate: Plate, x: number, y: number, grow = 0): boolean {
  const hw = plate.hw + grow;
  const hh = plate.hh + grow;
  switch (plate.shape) {
    case "medallion":
      return x * x + y * y <= hw * hw + 1e-6;
    case "pill": {
      const flat = Math.max(0, hw - hh);
      const dx = Math.max(0, Math.abs(x) - flat);
      return dx * dx + y * y <= hh * hh + 1e-6;
    }
    case "arch": {
      const spring = -plate.hh + plate.hw;
      if (Math.abs(x) > hw + 1e-6 || y > hh + 1e-6) return false;
      if (y >= spring) return true;
      return x * x + (y - spring) * (y - spring) <= hw * hw + 1e-6;
    }
  }
}

type Tracer = Pick<CanvasPath, "moveTo" | "lineTo" | "arc" | "arcTo" | "closePath">;

/** Trace the plate's outline, grown outward by `grow` (its rim rings, the ring of light). */
export function tracePlate(p: Tracer, plate: Plate, grow = 0) {
  const hw = plate.hw + grow;
  const hh = plate.hh + grow;
  switch (plate.shape) {
    case "medallion":
      p.moveTo(hw, 0);
      p.arc(0, 0, hw, 0, Math.PI * 2);
      break;
    case "pill": {
      const flat = Math.max(0, hw - hh);
      p.moveTo(-flat, -hh);
      p.lineTo(flat, -hh);
      p.arc(flat, 0, hh, -Math.PI / 2, Math.PI / 2);
      p.lineTo(-flat, hh);
      p.arc(-flat, 0, hh, Math.PI / 2, (Math.PI * 3) / 2);
      break;
    }
    case "arch": {
      const spring = -plate.hh + plate.hw;
      const cr = hw * 0.14;
      p.moveTo(-hw, spring);
      p.arc(0, spring, hw, Math.PI, Math.PI * 2);
      p.lineTo(hw, hh - cr);
      p.arcTo(hw, hh, hw - cr, hh, cr);
      p.lineTo(-hw + cr, hh);
      p.arcTo(-hw, hh, -hw, hh - cr, cr);
      break;
    }
  }
  p.closePath();
}

/** The length of the plate's outline, grown by `grow`. */
export function platePerimeter(plate: Plate, grow = 0): number {
  const hw = plate.hw + grow;
  const hh = plate.hh + grow;
  switch (plate.shape) {
    case "medallion":
      return Math.PI * 2 * hw;
    case "pill":
      return 4 * Math.max(0, hw - hh) + Math.PI * 2 * hh;
    case "arch": {
      const side = hh - (-plate.hh + plate.hw);
      return Math.PI * hw + 2 * side + 2 * hw;
    }
  }
}

/**
 * A point on the outline (grown by `grow`), `u` of the way round clockwise from the top
 * centre, with the outward normal there: where the rim's ticks stand.
 */
export function platePoint(plate: Plate, u: number, grow = 0): { x: number; y: number; nx: number; ny: number } {
  const hw = plate.hw + grow;
  const hh = plate.hh + grow;
  u = ((u % 1) + 1) % 1;
  const round = (cx: number, cy: number, r: number, a: number) => ({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a), nx: Math.cos(a), ny: Math.sin(a) });
  switch (plate.shape) {
    case "medallion":
      return round(0, 0, hw, -Math.PI / 2 + u * Math.PI * 2);
    case "pill": {
      const flat = Math.max(0, hw - hh);
      let d = u * platePerimeter(plate, grow);
      if (d < flat) return { x: d, y: -hh, nx: 0, ny: -1 };
      d -= flat;
      if (d < Math.PI * hh) return round(flat, 0, hh, -Math.PI / 2 + d / hh);
      d -= Math.PI * hh;
      if (d < 2 * flat) return { x: flat - d, y: hh, nx: 0, ny: 1 };
      d -= 2 * flat;
      if (d < Math.PI * hh) return round(-flat, 0, hh, Math.PI / 2 + d / hh);
      d -= Math.PI * hh;
      return { x: -flat + d, y: -hh, nx: 0, ny: -1 };
    }
    case "arch": {
      const spring = -plate.hh + plate.hw;
      const side = hh - spring;
      let d = u * platePerimeter(plate, grow);
      const quarter = (Math.PI * hw) / 2;
      if (d < quarter) return round(0, spring, hw, -Math.PI / 2 + d / hw);
      d -= quarter;
      if (d < side) return { x: hw, y: spring + d, nx: 1, ny: 0 };
      d -= side;
      if (d < 2 * hw) return { x: hw - d, y: hh, nx: 0, ny: 1 };
      d -= 2 * hw;
      if (d < side) return { x: -hw, y: hh - d, nx: -1, ny: 0 };
      d -= side;
      return round(0, spring, hw, Math.PI + d / hw);
    }
  }
}

/** How far the outline (grown by `grow`) is from the centre along a direction: where a ray starts. */
export function plateReach(plate: Plate, angle: number, grow = 0): number {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const hw = plate.hw + grow;
  const hh = plate.hh + grow;
  // the far crossing of the ray from the centre with a circle at (cx, cy)
  const circle = (cx: number, cy: number, r: number) => {
    const b = dx * cx + dy * cy;
    return b + Math.sqrt(Math.max(0, b * b - (cx * cx + cy * cy) + r * r));
  };
  switch (plate.shape) {
    case "medallion":
      return hw;
    case "pill": {
      const flat = Math.max(0, hw - hh);
      if (Math.abs(dy) > 1e-9) {
        const t = hh / Math.abs(dy);
        if (Math.abs(dx * t) <= flat) return t;
      }
      return circle(dx >= 0 ? flat : -flat, 0, hh);
    }
    case "arch": {
      const spring = -plate.hh + plate.hw;
      const up = circle(0, spring, hw);
      if (dy * up <= spring) return up;
      if (Math.abs(dx) > 1e-9) {
        const t = hw / Math.abs(dx);
        const y = dy * t;
        if (y >= spring && y <= hh) return t;
      }
      return hh / Math.max(1e-9, dy);
    }
  }
}
