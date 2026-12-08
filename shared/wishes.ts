import type { WishStyle } from "./greeting.ts";

// Curated New Year 2027 wishes, cycled by "Another wish" on the maker page and used
// by the bulk sender. Faith-neutral on purpose, so a greeting suits a colleague or a
// customer as well as family. Each stays within LIMITS.messageMax.
export const CURATED_WISHES: Record<WishStyle, string[]> = {
  warm: [
    "May 2027 bring you peace at home, warmth in every room and light on every road ahead.",
    "Wishing you a new year full of quiet joys, good health and the people you love most.",
    "As the clock strikes twelve, may every good thing you hoped for find its way to you.",
    "Here's to a year of gentle mornings, bright evenings and a heart that feels at home.",
    "May the new year be kind to you, generous to your family and full of reasons to smile.",
    "Sending you light for the year ahead. May 2027 shine on everything you care about.",
    "May every day of 2027 hold a little warmth, a little wonder and plenty of peace.",
    "Wishing you a new year that feels like coming home: calm, bright and full of love.",
    "May the light of this midnight stay with you through all 365 days of 2027.",
    "Here's to new hopes, old friends and a year that keeps getting brighter.",
  ],
  cheerful: [
    "Happy New Year! Here's to 365 bright new days.",
    "Cheers to 2027! May it sparkle as much as you do.",
    "New year, new light, same wonderful you. Happy 2027!",
    "Pop the confetti: 2027 is here, and it looks good on you!",
    "Wishing you a year of big smiles and even bigger celebrations.",
    "Here's to more laughs, more adventures and more cake in 2027!",
    "Midnight struck, and your best year yet just began. Happy New Year!",
    "May your 2027 be bright, bold and full of good surprises.",
    "Shine on, it's 2027! Happy New Year!",
    "Raise a glass to fresh starts and happy hearts. Happy 2027!",
  ],
  family: [
    "May 2027 gather everyone you love around one table, again and again.",
    "Wishing your family a year of full houses, long talks and laughter that carries.",
    "To the people who make home feel like home: a very happy New Year.",
    "May the new year keep your family close, healthy and happy in every season.",
    "Here's to family dinners, shared jokes and a 2027 spent together.",
    "Wishing you and your family a year of togetherness and bright beginnings.",
    "May every door of your home open to someone you love this year.",
    "May your home be full of voices, laughter and light all through 2027.",
    "To many more mornings together and many more memories made. Happy New Year!",
    "Wishing your whole family a new year as warm as home.",
  ],
  playful: [
    "Deploying 2027... 0 bugs, 365 bright days ahead!",
    "2026 archived. 2027 now loading at maximum brightness.",
    "New Year update installed: more joy, fewer worries, zero downtime.",
    "Compiling 2027: warmth, wins and happy surprises. Build successful!",
    "404: worries not found. Happy New Year!",
    "Rebooting with fresh light. Wishing you an error-free 2027!",
    "Status: 2027 is live, and all systems are glowing.",
    "Your 2027 build is ready: 12 months of good vibes, no patches needed.",
    "Shipping you a year of sparkle. Release notes: all good things.",
    "Ctrl+Alt+Celebrate! Happy New Year 2027!",
  ],
};

export function pickCurated(style: WishStyle, index: number): string {
  const list = CURATED_WISHES[style];
  return list[((index % list.length) + list.length) % list.length];
}
