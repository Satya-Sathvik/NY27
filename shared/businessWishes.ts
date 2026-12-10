import type { WishStyle } from "./greeting.ts";

/**
 * Wishes for a business to send its customers, team and partners: the same four
 * styles as the personal maker ("family" reads "Clients" there, and "playful" is
 * "Hopeful"), in a voice a business can honestly use: soothing and heartfelt,
 * never techy (the user's request, 10 Dec 2026). "Another wish" cycles through each list.
 *
 * The film's closing already says "Happy New Year 2027" and signs off "Warm New Year
 * wishes from <business>", so no wish says either: no "Happy New Year", no "Happy 2027",
 * no "from all of us" (the user asked for no repetition, 8 Dec 2026).
 */
export const BUSINESS_WISHES: Record<WishStyle, string[]> = {
  warm: [
    "Thank you for being with us through 2026. May 2027 bring you warmth at home, good health and light on every road ahead.",
    "Wishing you and your family a year of peace, good health and gentle beginnings. Thank you for trusting us.",
    "May the new year fill your home with calm and your days with good news. We are truly grateful to have you with us.",
    "As the clock strikes twelve, we're thinking of the people who made our year special. That's you.",
    "May every room of your home and every page of your year be bright. Thank you for being part of our story.",
    "May 2027 be gentle with you and generous to everyone you love. Thank you for a wonderful year together.",
  ],
  cheerful: [
    "Wishing you a year of bright days, good news and many happy moments. Thank you for being with us.",
    "Thank you for a year full of good moments. Here's to many more together in 2027.",
    "May every day of the year ahead give you a reason to smile.",
    "Wishing you joy at home, success at work and peace in your heart all year long.",
    "Here's to new beginnings, kind surprises and a year that brings out the best in you.",
    "Thank you for brightening our year. May yours be full of light.",
  ],
  family: [
    "To our customers, partners and their families: thank you for a year built together. May 2027 be kind to all of you.",
    "Behind every order is a family we're proud to serve. Wishing yours a healthy, peaceful and joyful 2027.",
    "You made 2026 special for our whole team. May 2027 bring your family joy, comfort and good health.",
    "From our family to yours: thank you for your trust, and our warmest wishes for the year ahead.",
    "Every client is a story we're grateful to be part of. Wishing you a bright new chapter in 2027.",
    "May your home be filled with laughter, your table with loved ones and your year with peace.",
  ],
  playful: [
    "May 2027 open new doors for you and bring every plan you are nurturing within reach. Thank you for being with us.",
    "Here's to fresh starts, new chapters and the quiet hope that the best is still ahead, for you and for us.",
    "May the year ahead turn your hopes into plans and your plans into happy milestones. We're grateful to grow alongside you.",
    "Thank you for a year of trust. May 2027 bring you new beginnings worth celebrating, at home and at work.",
    "May every new morning of the year ahead bring you a little closer to the things you are hoping for.",
    "We're looking forward to all the new year holds, and we're so glad you'll be part of it.",
  ],
};
