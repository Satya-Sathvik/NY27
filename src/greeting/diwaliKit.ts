import "./diwali.css";
import type { Greeting } from "../../shared/greeting.ts";
import { makerDraft, type OccasionKit } from "../lib/occasion.ts";
import { diwaliFilm } from "./diwaliFilm.ts";

/**
 * Diwali 2026 is over and its maker is retired, but links already sent keep
 * playing their own film until they expire (45 days). Their buttons lead to the
 * New Year maker: "Edit" and "Make one for someone else" carry the names over
 * with a New Year wish, since the Diwali wish no longer fits.
 */

const POST_MESSAGE =
  "Happy Diwali, {name}! 🪔\nI made this little Diwali film for you. Watch it, enjoy it, share it as your Status and post it on Instagram.\n\nMake one for your own family and friends, free: {site}";

/** Puts the Diwali greeting's own colours back while it is on screen. */
function enterDiwali(): () => void {
  const root = document.documentElement;
  const meta = document.querySelector('meta[name="theme-color"]');
  const before = meta?.getAttribute("content") ?? null;
  // An old Diwali link keeps its diya in the tab; the site's own icon is the New Year burst.
  const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  const iconBefore = icon?.getAttribute("href") ?? null;
  root.classList.add("diwali");
  meta?.setAttribute("content", "#1c0a06");
  icon?.setAttribute("href", `${import.meta.env.BASE_URL}favicon-diwali.svg`);
  return () => {
    root.classList.remove("diwali");
    if (before !== null) meta?.setAttribute("content", before);
    if (iconBefore !== null) icon?.setAttribute("href", iconBefore);
  };
}

export const diwaliKit: OccasionKit = {
  id: "diwali",
  film: diwaliFilm,
  home: "/",
  noun: "Diwali",
  site: "Diwali 2026",
  describe: (g: Greeting) =>
    `A Diwali greeting for ${g.recipientName}: a kolam drawn in rice powder, diyas lit, and the wish "${g.message}"${g.senderName ? `, with love from ${g.senderName}` : ""}. Happy Diwali 2026. May your lives and homes shine brighter. Interioring.`,
  postMessage: (name, site) => POST_MESSAGE.replace("{name}", name).replace("{site}", site),
  recipientPostMessage(sender, site) {
    const who = sender?.trim() ? `${sender.trim()} made this little Diwali film for me 🪔` : "This little Diwali film was made just for me 🪔";
    return `${who}\nMake one for your own family and friends, free: ${site}`;
  },
  shareMessage: (url) => `I made a little Diwali surprise for you! ✨\nOpen your personalised greeting: ${url}\nHappy Diwali!`,
  draft: (g, how) => makerDraft(g, how, false),
  missing: { title: "This lamp has gone out", body: "Greetings stay lit for 45 days, or until someone reports them.", make: "Make a New Year greeting" },
  ground: "bg-[#200b07]",
  enter: enterDiwali,
};
