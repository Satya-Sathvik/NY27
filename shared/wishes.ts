import type { WishStyle } from "./greeting.ts";

// Curated New Year 2027 wishes, cycled by "Another wish" on the maker page and used
// by the bulk sender. Faith-neutral on purpose, so a greeting suits a colleague or a
// customer as well as family. Each stays within LIMITS.messageMax.
//
// The voice is soothing and heartfelt, never techy (the user's request, 10 Dec 2026).
// None says "Happy New Year": the film's closing already does. The style id "playful"
// is the hopeful list now (new beginnings and dreams, the user's choice, 10 Dec 2026);
// the id stays because saved greetings store it.
export const CURATED_WISHES: Record<WishStyle, string[]> = {
  warm: [
    "May 2027 be gentle with you, and bring calm mornings, an easy heart and a peace that stays all year.",
    "Wishing you a year that feels like a deep breath: unhurried, kind and full of quiet joy.",
    "May every worry of the old year rest, and every hope you carry find its way to you in 2027.",
    "As the clock strikes twelve, may your heart feel light, your home feel warm and your tomorrows feel full of promise.",
    "May the new year wrap you in warmth, keep you in good health and bring peace to every corner of your life.",
    "I hope 2027 holds you softly, lifts you often and gives back all the kindness you give the world.",
    "May this year bring you rest when you are weary, light when it is dark and love at every turn.",
    "Wishing you calm in your heart, warmth in your home and a year that is kind to you in every way.",
    "May the light of this midnight stay with you, softly, through every day of 2027.",
    "Here's to slow sunrises, peaceful nights and a heart that always feels at home.",
  ],
  cheerful: [
    "May 2027 fill your days with light and your heart with joy.",
    "Wishing you a year of happy tears, big smiles and endless love.",
    "May every day of 2027 give you a reason to smile.",
    "Here's to a year as bright and beautiful as your heart.",
    "May joy find you early and stay with you all year long.",
    "Wishing you 365 days of love, laughter and light.",
    "May this year be full of moments you never want to forget.",
    "Here's to new dreams, deep laughter and a heart full of hope.",
    "May 2027 be the year every good thing finds its way to you.",
    "Wishing you sunshine on every road and love at every door.",
  ],
  family: [
    "May 2027 gather everyone you love around one table, again and again.",
    "Wishing your family a year of full hearts, warm meals and laughter that fills every room.",
    "To the people who make home feel like home: may this year hold you all close and keep you safe.",
    "May your family stay healthy, happy and closer than ever in every season of 2027.",
    "May the year ahead give your loved ones peace, your home its warmest days and all of you more time together.",
    "Wishing you and your family a year of hugs that last, talks that heal and love that only grows.",
    "May every door of your home open to someone you love this year.",
    "May your home be full of voices, laughter and light all through 2027.",
    "Here's to more mornings together, more memories made and more reasons to be grateful for each other.",
    "Wishing your whole family a new year as warm as a mother's hug.",
  ],
  playful: [
    "May 2027 open new doors, bring your dreams within reach and give you the courage to walk through them.",
    "Here's to fresh starts and the quiet hope that the best is still ahead.",
    "May this year turn your hopes into plans and your plans into happy memories.",
    "Whatever 2026 asked of you, may 2027 give you the chance to begin again, lighter and brighter.",
    "May every new morning of 2027 remind you that beautiful things are still on their way.",
    "Wishing you a year that brings back the dreams you set aside, and brings them closer than ever.",
    "May the year ahead hold more answers than questions, and more hope than worry.",
    "Here's to the year your patience pays off and your hard work blooms.",
    "May 2027 be the year you discover how much more you can become.",
    "Wishing you new paths, kind beginnings and a horizon that keeps getting brighter.",
  ],
};

export function pickCurated(style: WishStyle, index: number): string {
  const list = CURATED_WISHES[style];
  return list[((index % list.length) + list.length) % list.length];
}
