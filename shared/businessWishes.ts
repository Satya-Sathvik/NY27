import type { WishStyle } from "./greeting.ts";

/**
 * Wishes for a business to send its customers, team and partners: the same four
 * styles as the personal maker ("family" reads "Family & Clients" there), in a voice
 * a business can honestly use. "Another wish" cycles through each list.
 *
 * The film's closing already says "Happy New Year 2027" and signs off "Warm New Year
 * wishes from <business>", so no wish says either: no "Happy New Year", no "Happy 2027",
 * no "from all of us" (the user asked for no repetition, 8 Dec 2026).
 */
export const BUSINESS_WISHES: Record<WishStyle, string[]> = {
  warm: [
    "Thank you for being with us through 2026. May 2027 bring you warmth at home, good health and light on every road ahead.",
    "Wishing you and your family a year of peace, good health and happy beginnings. Thank you for trusting us.",
    "May the new year fill your home with light and your days with good news. We're grateful to have you with us.",
    "Here's to a 2027 of steady growth, kind people and well-earned rest. Thank you for a wonderful year together.",
    "As the clock strikes twelve, we're thinking of the people who made our year special. That's you.",
    "May every room of your home and every page of your year be bright. Thank you for being part of our story.",
  ],
  cheerful: [
    "Here's to bigger plans, brighter days and more good things together in 2027.",
    "New year, new light, same great company. Thank you for being part of ours!",
    "Cheers to 365 fresh days! Wishing you a sparkling year ahead.",
    "Pop the confetti: 2027 is here, and we're so glad you're in it with us.",
    "To new ideas, new wins and new reasons to celebrate in the year ahead.",
    "Fireworks for you, for all you did in 2026 and for everything still to come.",
  ],
  family: [
    "To our customers, partners and their families: thank you for a year built together. Here's to 2027.",
    "Behind every order is a family we're proud to serve. Wishing yours a happy, healthy 2027.",
    "You made 2026 special for our whole team. May 2027 bring your family joy, comfort and good health.",
    "From our family to yours: thank you for your trust, and our warmest wishes for the year ahead.",
    "Every client is a story we're grateful to be part of. Wishing you a bright new chapter in 2027.",
    "May 2027 gather everyone you love around one table, again and again.",
  ],
  playful: [
    "Deploying 2027... 0 bugs, 365 bright days ahead!",
    "2026: delivered. 2027: now loading, with extra sparkle.",
    "New year, new features: more joy, fewer worries, unlimited celebrations.",
    "Our 2027 roadmap: brighter days, bolder ideas and more time with you.",
    "Countdown complete. Launching a fantastic year for you in 3, 2, 1...",
    "Resolution for 2027: keep making your days a little brighter.",
  ],
};
