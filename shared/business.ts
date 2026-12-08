// Business-branded greetings, shared by the browser and the Worker: the lead gate's
// fields, the branding a greeting can carry, and their validation (written once, here).
// The user asked for these on 7 Dec 2026: businesses that get our outreach greeting (or
// visit) leave their name, email and phone, then make a New Year film with their logo.
import { cleanText } from "./greeting.ts";

export const BUSINESS_LIMITS = {
  /** The lead's business name (step 1). */
  leadNameMax: 80,
  emailMax: 120,
  phoneMax: 20,
  /** The name shown on the greeting. */
  displayNameMax: 60,
  /** A normalised logo, as uploaded: a PNG or WebP of at most 512 px a side. */
  logoBytesMax: 600_000,
  /** What a business may pick from its own files, before it is normalised. */
  logoFileMax: 2 * 1024 * 1024,
} as const;

/** Broadcast audiences: one link or video for a whole Status or Instagram following. */
export const AUDIENCES = ["Valued Customers", "Our Team", "Friends & Partners"] as const;

const EMAIL = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[A-Za-z]{2,}$/;

export function isEmail(value: string): boolean {
  return value.length <= BUSINESS_LIMITS.emailMax && EMAIL.test(value);
}

/**
 * A phone number as people type it: digits with spaces, dashes, dots or brackets, and
 * an optional leading +. It needs 10 to 15 digits: a 10-digit Indian number, or a
 * number with its country code (E.164 allows at most 15).
 */
export function cleanPhone(value: string): string | null {
  const v = value.trim();
  if (!v || v.length > BUSINESS_LIMITS.phoneMax) return null;
  if (!/^\+?[\d\s().-]+$/.test(v)) return null;
  const digits = v.replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 15) return null;
  return v.replace(/\s+/g, " ");
}

export interface LeadInput {
  businessName: string;
  email?: string;
  phone?: string;
  /** The outreach greeting that brought them, when they came from one. */
  sourceGreetingId?: string;
}

export type LeadField = "businessName" | "email" | "phone";
export type LeadResult = { ok: true; value: LeadInput } | { ok: false; error: string; field: LeadField };

/**
 * Step 1 of the business studio. Everything is required from the public; the team,
 * making a greeting on a business's behalf, may leave email and phone out.
 */
export function validateLeadInput(body: unknown, { team = false } = {}): LeadResult {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const rawName = typeof b.businessName === "string" ? b.businessName : "";
  if (rawName.trim().length > BUSINESS_LIMITS.leadNameMax)
    return { ok: false, field: "businessName", error: `Keep the business name to ${BUSINESS_LIMITS.leadNameMax} characters.` };
  const businessName = cleanText(rawName, BUSINESS_LIMITS.leadNameMax);
  if (!businessName) return { ok: false, field: "businessName", error: "Add your business name." };
  const email = typeof b.email === "string" ? b.email.trim() : "";
  if (email && !isEmail(email)) return { ok: false, field: "email", error: "That email doesn't look right. Check it and try again." };
  if (!email && !team) return { ok: false, field: "email", error: "Add an email we can reach you on." };
  const rawPhone = typeof b.phone === "string" ? b.phone.trim() : "";
  const phone = rawPhone ? cleanPhone(rawPhone) : "";
  if (rawPhone && !phone) return { ok: false, field: "phone", error: "Add a phone number with 10 to 15 digits, with the country code if outside India." };
  if (!phone && !team) return { ok: false, field: "phone", error: "Add a phone number we can reach you on." };
  const source = typeof b.sourceGreetingId === "string" && /^[A-Za-z0-9]{12}$/.test(b.sourceGreetingId) ? b.sourceGreetingId : undefined;
  return {
    ok: true,
    value: { businessName, ...(email ? { email: email.toLowerCase() } : {}), ...(phone ? { phone } : {}), ...(source ? { sourceGreetingId: source } : {}) },
  };
}

/** What a greeting's creator sends to brand it. */
export interface BrandingInput {
  /** The secret the lead gate handed out; the Worker checks it, so the gate can't be skipped. */
  leadToken: string;
  businessName: string;
  businessEmail?: string;
  showEmail: boolean;
  logoId?: string;
}

/** What anyone opening the greeting sees of its branding. The email only when the business chose to show it. */
export interface GreetingBranding {
  businessName: string;
  businessEmail?: string;
  logoId?: string;
  /** Same-origin, so the canvas (and the MP4 made from it) is never tainted. */
  logoUrl?: string;
}

export type BrandingResult = { ok: true; value: BrandingInput } | { ok: false; error: string };

export function validateBrandingInput(body: unknown): BrandingResult {
  if (!body || typeof body !== "object") return { ok: false, error: "Expected the business details." };
  const b = body as Record<string, unknown>;
  const leadToken = typeof b.leadToken === "string" && /^[A-Za-z0-9_-]{20,100}$/.test(b.leadToken) ? b.leadToken : "";
  if (!leadToken) return { ok: false, error: "Tell us about your business first." };
  const rawName = typeof b.businessName === "string" ? b.businessName : "";
  if (rawName.trim().length > BUSINESS_LIMITS.displayNameMax)
    return { ok: false, error: `Keep the business name to ${BUSINESS_LIMITS.displayNameMax} characters.` };
  const businessName = cleanText(rawName, BUSINESS_LIMITS.displayNameMax);
  if (!businessName) return { ok: false, error: "Add the business name to show on the greeting." };
  const email = typeof b.businessEmail === "string" ? b.businessEmail.trim().toLowerCase() : "";
  if (email && !isEmail(email)) return { ok: false, error: "That email doesn't look right." };
  const showEmail = b.showEmail === true && Boolean(email);
  const logoId = typeof b.logoId === "string" && /^[A-Za-z0-9]{12}$/.test(b.logoId) ? b.logoId : undefined;
  return { ok: true, value: { leadToken, businessName, ...(email ? { businessEmail: email } : {}), showEmail, ...(logoId ? { logoId } : {}) } };
}

/** Is this an image we stored ourselves: a PNG or a WebP, by its first bytes? */
export function logoMime(bytes: Uint8Array): "image/png" | "image/webp" | null {
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length > 24 && png.every((v, i) => bytes[i] === v)) return "image/png";
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  if (bytes.length > 16 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}

/** A file-name slug: "Apex Studio & Co." → "apex-studio-co". */
export function slug(value: string, max = 30): string {
  return value
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .toLowerCase()
    .slice(0, max)
    .replace(/-$/, "");
}
