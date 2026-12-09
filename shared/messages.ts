/**
 * The words that go out with a New Year greeting, in one place: the page's "Copy
 * message" and WhatsApp text, the greeting bot's WhatsApp caption and the send desk
 * all use these. The video carries the music, so the caption says what to do with it.
 * {name} is the recipient; {site} is the site's address, tagged with who shared it.
 */
export const POST_MESSAGE =
  "Happy New Year, {name}! ✨\nI made this little New Year film for you.\nWatch it, enjoy it, share it as your Status and post it on Instagram.\n\nMake one for your own family and friends, free:\n{site}";

export function postMessage(name: string, site: string): string {
  return POST_MESSAGE.replace("{name}", name).replace("{site}", site);
}

/** For someone who received a greeting and posts it themselves: their voice, not the sender's. */
export function recipientPostMessage(sender: string | undefined, site: string): string {
  const who = sender?.trim() ? `${sender.trim()} made this little New Year film for me ✨` : "This little New Year film was made just for me ✨";
  return `${who}\n\nMake one for your own family and friends, free:\n${site}`;
}

/** The WhatsApp text that carries a greeting's link. */
export function shareMessage(url: string): string {
  return `I made a little New Year surprise for you! ✨\nOpen your personalised greeting: ${url}\nHappy New Year!`;
}

// ——— A business's greeting: the business speaks, and the site is offered to other businesses ———

/** What a business posts with its video, to its customers, team or a whole Status audience. */
export function businessPostMessage(business: string, name: string, site: string): string {
  return `Happy New Year, ${name}! ✨\nA little New Year film from all of us at ${business}. Thank you for being with us. Here's to a bright 2027 together.\n\nMake one for your own business, free:\n${site}`;
}

/** Someone who received a business's greeting, posting it themselves. */
export function businessRecipientPostMessage(business: string, site: string): string {
  return `${business} sent me this New Year film ✨\n\nMake one for your own business, free:\n${site}`;
}

/** The WhatsApp text that carries a business's greeting link. */
export function businessShareMessage(business: string, url: string): string {
  return `Happy New Year from ${business}! ✨\nWe made a little New Year film for you: ${url}\nHere's to a bright 2027.`;
}

export function greetingCaption({
  recipientName,
  message,
  sender,
  link,
  salutation,
  familyLink,
  businessLink,
  forBusiness = false,
}: {
  recipientName: string;
  message: string;
  sender?: string;
  /** The greeting's own link, only when no video goes with the words (the video is the greeting). */
  link?: string;
  salutation: string;
  /** The maker, for anyone who wants to make one for their own family and friends. */
  familyLink?: string;
  /** The business studio. */
  businessLink?: string;
  /** A business's greeting offers the business studio first. */
  forBusiness?: boolean;
}): string {
  // The video carries no link, so the caption invites whoever sees it to make their own (the user's request, 8 Dec 2026).
  const family = familyLink ? `Make one for your own family and friends, free:\n${familyLink}` : "";
  const business = businessLink ? `Make one for your business:\n${businessLink}` : "";
  return [
    `${salutation}, ${recipientName}!`,
    message.trim(),
    sender?.trim() ? `From ${sender.trim()}` : "",
    link ?? "",
    ...(forBusiness ? [business, family] : [family, business]),
  ].filter(Boolean).join("\n\n");
}
