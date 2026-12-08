import { type Greeting, type WishStyle } from "../../shared/greeting.ts";
import { postMessage, recipientPostMessage, shareMessage } from "../../shared/messages.ts";
import { CURATED_WISHES } from "../../shared/wishes.ts";
import type { Film } from "../greeting/film.ts";
import { randomSeed } from "../greeting/random.ts";
import { midnightFilm } from "../midnight/film.ts";

/**
 * Everything the greeting page needs to know about a greeting's film: the film,
 * where its maker page lives, and its words. The page itself is the same for all.
 */
export interface OccasionKit {
  /** The greeting's occasion, which also names its video file. */
  id: "diwali" | "newyear";
  film: Film;
  /** The maker page's path. */
  home: string;
  /** "Diwali", "New Year": used in titles and headings. */
  noun: string;
  /** The browser tab's suffix. */
  site: string;
  /** Read out by screen readers in place of the film. */
  describe(greeting: Greeting): string;
  postMessage(name: string, site: string): string;
  recipientPostMessage(sender: string | undefined, site: string): string;
  /** The text sent with the link on WhatsApp. */
  shareMessage(url: string): string;
  /** Drafts handed to the maker page: to edit this greeting, to make the same for someone else, or to answer it. */
  draft(greeting: Greeting, how: "edit" | "another" | "back"): object;
  missing: { title: string; body: string; make: string };
  /** Page background class. */
  ground: string;
  /** Called while a page of this occasion is on screen; returns its undo. */
  enter?(): () => void;
}

/** What the maker page at `/` keeps while a greeting is being written. */
export interface MakerDraft {
  name: string;
  sender: string;
  message: string;
  style: WishStyle;
  seed: number;
  edited: boolean;
}

/** A draft for the maker page, from any greeting: its names, and its wish when it is one of ours to keep. */
export function makerDraft(g: Greeting, how: "edit" | "another" | "back", keepWish: boolean): MakerDraft {
  if (how === "back") return { name: g.senderName ?? "", sender: g.recipientName, message: CURATED_WISHES.warm[0], style: "warm", seed: randomSeed(), edited: false };
  const message = keepWish ? g.message : CURATED_WISHES[g.style][0];
  return {
    name: how === "edit" ? g.recipientName : "",
    sender: g.senderName ?? "",
    message,
    style: g.style,
    seed: how === "edit" && keepWish ? g.seed : randomSeed(),
    edited: keepWish && (how === "edit" || !CURATED_WISHES[g.style].includes(message)),
  };
}

/** The site's New Year 2027 film: the midnight dial and the fireworks. Made at `/`. */
export const midnightKit: OccasionKit = {
  id: "newyear",
  film: midnightFilm,
  home: "/",
  noun: "New Year",
  site: "New Year 2027",
  describe: (g) =>
    `A New Year greeting for ${g.recipientName}: a clockwork mandala of starlight strikes midnight, 2026 turns to 2027 and the sky fills with fireworks, then the wish "${g.message}"${g.senderName ? `, with love from ${g.senderName}` : ""}. Happy New Year 2027. May your lives and homes shine brighter. Interioring.`,
  postMessage,
  recipientPostMessage,
  shareMessage,
  draft: (g, how) => makerDraft(g, how, true),
  missing: { title: "The fireworks have faded", body: "Greetings stay up for 45 days, or until someone reports them.", make: "Make a New Year greeting" },
  ground: "bg-[#080c1c]",
};

/** The kit for a greeting when it is already at hand (the site's own film), else null. */
export function kitNow(greeting: Greeting): OccasionKit | null {
  return greeting.occasion === "newyear" ? midnightKit : null;
}

/**
 * The kit for any greeting. The room film's and the Diwali film's are their own
 * chunks, fetched only when such a link is opened.
 */
export async function kitFor(greeting: Greeting): Promise<OccasionKit> {
  const now = kitNow(greeting);
  if (now) return now;
  return (await import("../greeting/diwaliKit.ts")).diwaliKit;
}
