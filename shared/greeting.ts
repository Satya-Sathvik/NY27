// Shared between the browser app and the Worker: limits, styles, validation.
import { slug, type BrandingInput, type GreetingBranding } from "./business.ts";

export const WISH_STYLES = ["warm", "cheerful", "family", "playful"] as const;
export type WishStyle = (typeof WISH_STYLES)[number];

export const STYLE_LABELS: Record<WishStyle, string> = {
  warm: "Warm and soothing",
  cheerful: "Short and joyful",
  family: "Family and togetherness",
  // the id stays "playful" because saved greetings store it; the words are heartfelt now
  playful: "Straight from the heart",
};

/** Which film a greeting plays. Diwali is the default, so greetings made before New Year existed still open. */
export const OCCASIONS = ["diwali", "newyear"] as const;
export type Occasion = (typeof OCCASIONS)[number];

export function isOccasion(value: unknown): value is Occasion {
  return typeof value === "string" && (OCCASIONS as readonly string[]).includes(value);
}

/** A New Year film's look, "<room>:<light>" (for example "minimal:beginnings"). The page falls back to its defaults for names it doesn't know. */
export const LOOK_PATTERN = /^[a-z][a-z-]{0,23}:[a-z]{1,16}$/;

/**
 * The look of the site's own New Year 2027 film (made at `/` and by the bulk sender):
 * the night sky, the midnight dial and the fireworks. Any other New Year look is a
 * room from `/new-year`.
 */
export const MIDNIGHT_LOOK = "sky:midnight";

export function isMidnightLook(look: unknown): boolean {
  return typeof look === "string" && look.startsWith("sky:");
}

export const LIMITS = {
  nameMax: 40,
  senderMax: 40,
  messageMax: 180,
} as const;

export interface GreetingInput {
  recipientName: string;
  message: string;
  style: WishStyle;
  seed: number;
  /** Optional sign-off name chosen by the sender. */
  senderName?: string;
  /** Absent means Diwali. */
  occasion?: Occasion;
  /** New Year only: the room and the light the sender chose. */
  look?: string;
  /** A business's greeting: its name, logo and (if it chose) email, behind the lead gate (shared/business.ts). */
  branding?: BrandingInput;
}

export interface Greeting extends Omit<GreetingInput, "branding"> {
  id: string;
  createdAt: number;
  /** Present on a business's greeting: what the film shows of the business. */
  branding?: GreetingBranding;
}

/** Collapse whitespace, strip control and bidi-override characters. */
export function cleanText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value
    .normalize("NFC")
    .replace(/[\u0000-\u001F\u007F-\u009F​‪-‮⁦-⁩]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

export function isWishStyle(value: unknown): value is WishStyle {
  return typeof value === "string" && (WISH_STYLES as readonly string[]).includes(value);
}

export type ValidationResult =
  | { ok: true; value: GreetingInput }
  | { ok: false; error: string };

export function validateGreetingInput(body: unknown): ValidationResult {
  if (!body || typeof body !== "object") return { ok: false, error: "Expected a JSON object." };
  const b = body as Record<string, unknown>;
  const rawName = typeof b.recipientName === "string" ? b.recipientName : "";
  const rawMessage = typeof b.message === "string" ? b.message : "";
  if (rawName.trim().length > LIMITS.nameMax) return { ok: false, error: `Name must be ${LIMITS.nameMax} characters or fewer.` };
  if (rawMessage.trim().length > LIMITS.messageMax) return { ok: false, error: `Wish must be ${LIMITS.messageMax} characters or fewer.` };
  const rawSender = typeof b.senderName === "string" ? b.senderName : "";
  if (rawSender.trim().length > LIMITS.senderMax) return { ok: false, error: `Your name must be ${LIMITS.senderMax} characters or fewer.` };
  const senderName = cleanText(rawSender, LIMITS.senderMax);
  const recipientName = cleanText(rawName, LIMITS.nameMax);
  const message = cleanText(rawMessage, LIMITS.messageMax);
  if (!recipientName) return { ok: false, error: "A recipient name is required." };
  if (!message) return { ok: false, error: "A wish is required." };
  const style = isWishStyle(b.style) ? b.style : "warm";
  const seedNum = typeof b.seed === "number" && Number.isFinite(b.seed) ? Math.floor(Math.abs(b.seed)) % 2147483647 : 1;
  const occasion: Occasion = isOccasion(b.occasion) ? b.occasion : "diwali";
  const look = occasion === "newyear" && typeof b.look === "string" && LOOK_PATTERN.test(b.look) ? b.look : undefined;
  return {
    ok: true,
    value: { recipientName, message, style, seed: seedNum, ...(senderName ? { senderName } : {}), ...(occasion === "newyear" ? { occasion } : {}), ...(look ? { look } : {}) },
  };
}

export const ID_PATTERN = /^[A-Za-z0-9]{12}$/;

/**
 * A greeting's path. A business's greeting ends with the business's name, so the link
 * reads well where it is shared: /g/WHzG9i9Mz3eA/apex-studio. Only the id finds the
 * greeting; the name is for people, and a link without it (or with an old one) still opens.
 */
export function greetingPath(id: string, business?: string): string {
  const name = business ? slug(business, 40) : "";
  return `/g/${id}${name ? `/${name}` : ""}`;
}

/**
 * The MP4's file name, the same on the page and from the Worker's /v/ links. A
 * business's greeting is named for the business: new-year-2027-apex-studio.mp4.
 */
export function videoFilename(name: string, occasion: Occasion = "diwali", business?: string): string {
  const prefix = occasion === "newyear" ? "new-year-2027" : "diwali-2026";
  const from = business ? slug(business) : "";
  if (from) return `${prefix}-${from}.mp4`;
  const to = slug(name);
  return `${prefix}${to ? `-for-${to}` : ""}.mp4`;
}
