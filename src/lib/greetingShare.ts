import type { Greeting } from "../../shared/greeting.ts";
import { trackedUrl } from "../../shared/links.ts";
import { businessPostMessage, businessRecipientPostMessage, greetingCaption } from "../../shared/messages.ts";
import type { SceneData } from "../greeting/frame.ts";
import { BUSINESS_PATH } from "./business.ts";
import type { OccasionKit } from "./occasion.ts";
import { siteUrl } from "./router.ts";
import { greetingUrl } from "./share.ts";

/** What a greeting's film draws: its words, seed, look and (for a business) its branding. */
export function greetingScene(greeting: Greeting): SceneData {
  return {
    recipientName: greeting.recipientName,
    senderName: greeting.senderName,
    message: greeting.message,
    seed: greeting.seed,
    look: greeting.look,
    ...(greeting.branding
      ? {
          branding: {
            businessName: greeting.branding.businessName,
            businessEmail: greeting.branding.businessEmail,
            logoUrl: greeting.branding.logoUrl,
          },
        }
      : {}),
  };
}

export interface GreetingWords {
  /** The greeting's own link (a business's ends with its name: /g/<id>/apex-studio). */
  url: string;
  /** The link tagged with the channel it goes out on and the greeting's "With love" name. */
  linkFor: (source: "whatsapp" | "copy") => string;
  /** The words to post with the video in a group, a chat or Status. */
  postText: string;
  /** The words that go with the video (the video is the greeting, so no link to it). */
  caption: string;
  /** The words when no video can be made: the caption with the greeting's link. */
  linkCaption: () => string;
}

/**
 * The words that go out with a greeting, the same wherever it is shared from: the greeting
 * page and the business studio's last step. The sender speaks to the recipient; a recipient
 * posting it speaks for themselves. A business's greeting speaks for the business, and
 * offers the studio to other businesses.
 */
export function greetingWords(greeting: Greeting, kit: Pick<OccasionKit, "home" | "postMessage" | "recipientPostMessage">, mine: boolean): GreetingWords {
  const brand = greeting.branding;
  const url = greetingUrl(greeting.id, brand?.businessName);
  // Each channel's link says where it was shared and by whom (the greeting's "With love" name).
  const linkFor = (source: "whatsapp" | "copy") => trackedUrl(url, source, greeting.senderName);
  const site = trackedUrl(siteUrl(brand ? BUSINESS_PATH : kit.home), "post", greeting.senderName);
  const postText = brand
    ? mine
      ? businessPostMessage(brand.businessName, greeting.recipientName, site)
      : businessRecipientPostMessage(brand.businessName, site)
    : mine
      ? kit.postMessage(greeting.recipientName, site)
      : kit.recipientPostMessage(greeting.senderName, site);
  // The video is the greeting, so no "Open your greeting" link (the user's request, 8 Dec 2026).
  const captionParts = {
    recipientName: greeting.recipientName,
    message: greeting.message,
    sender: brand?.businessName || greeting.senderName,
    salutation: greeting.occasion === "diwali" ? "Happy Diwali" : "Happy New Year",
    familyLink: trackedUrl(siteUrl(kit.home), "whatsapp", greeting.senderName),
    businessLink: trackedUrl(siteUrl(BUSINESS_PATH), "whatsapp", greeting.senderName),
    forBusiness: Boolean(brand),
  };
  return {
    url,
    linkFor,
    postText,
    caption: greetingCaption(captionParts),
    linkCaption: () => greetingCaption({ ...captionParts, link: linkFor("whatsapp") }),
  };
}
