/**
 * The business studio's state outside the page itself: the lead (kept for the tab's
 * session, so one business can make many greetings after passing the gate once) and
 * the draft that "Edit" and "Make one for someone else" carry back from a greeting.
 * Kept out of the studio's lazy chunk, so the greeting page can build a draft cheaply.
 */
import type { WishStyle, Greeting } from "../../shared/greeting.ts";
import { BUSINESS_WISHES } from "../../shared/businessWishes.ts";
import { DEFAULT_FILM_STYLE, filmStyleOf, type FilmStyleId } from "../../shared/filmStyles.ts";
import { randomSeed } from "../greeting/random.ts";
import type { Lead } from "./api.ts";

export const BUSINESS_PATH = "/business";
export const TEAM_PATH = "/team";

const LEAD_KEY = "newyear2027:business-lead";
const TEAM_LEAD_KEY = "newyear2027:team-lead";
export const TEAM_KEY_KEY = "newyear2027:team-key";
export const BUSINESS_DRAFT_KEY = "newyear2027:business-draft";
export const TEAM_DRAFT_KEY = "newyear2027:team-draft";

export interface BusinessDraft {
  /** Who it's for: a person, or an audience such as "Valued Customers". */
  name: string;
  message: string;
  style: WishStyle;
  seed: number;
  edited: boolean;
  /** The "With love, …" line; follows the business name until it is changed. */
  sender: string;
  senderTouched: boolean;
  /** The name shown on the greeting. */
  displayName: string;
  email: string;
  showEmail: boolean;
  logoId?: string;
  logoUrl?: string;
  /** Which of the film styles the greeting plays (shared/filmStyles.ts). */
  filmStyle: FilmStyleId;
}

export function blankBusinessDraft(): BusinessDraft {
  return {
    name: "",
    message: BUSINESS_WISHES.warm[0],
    style: "warm",
    seed: randomSeed(),
    edited: false,
    sender: "",
    senderTouched: false,
    displayName: "",
    email: "",
    showEmail: false,
    filmStyle: DEFAULT_FILM_STYLE,
  };
}

/** Back to the studio from a business's greeting: to change it, or to make the next one. */
export function businessDraftFrom(g: Greeting, mode: "edit" | "another"): BusinessDraft {
  const b = g.branding;
  const sender = g.senderName ?? "";
  return {
    ...blankBusinessDraft(),
    name: mode === "edit" ? g.recipientName : "",
    message: g.message,
    style: g.style,
    seed: mode === "edit" ? g.seed : randomSeed(),
    edited: true,
    sender,
    senderTouched: Boolean(b && sender !== b.businessName),
    displayName: b?.businessName ?? "",
    email: b?.businessEmail ?? "",
    showEmail: Boolean(b?.businessEmail),
    filmStyle: filmStyleOf(g.look),
    ...(b?.logoId ? { logoId: b.logoId, logoUrl: b.logoUrl ?? `/api/logos/${b.logoId}` } : {}),
  };
}

export function loadLead(team: boolean): Lead | null {
  try {
    const raw = sessionStorage.getItem(team ? TEAM_LEAD_KEY : LEAD_KEY);
    const lead = raw ? (JSON.parse(raw) as Lead) : null;
    return lead && typeof lead.token === "string" && typeof lead.businessName === "string" ? lead : null;
  } catch {
    return null;
  }
}

export function saveLead(team: boolean, lead: Lead | null) {
  try {
    const key = team ? TEAM_LEAD_KEY : LEAD_KEY;
    if (lead) sessionStorage.setItem(key, JSON.stringify(lead));
    else sessionStorage.removeItem(key);
  } catch {
    // storage unavailable: the lead lives as long as the page
  }
}
