// Curated New Year wishes, cycled by "Another wish". One list per mood; each mood is
// also the light the film's room is shown in (see src/newyear/wishes.ts for the lights).
// Faith-neutral, and suited to a client or colleague as well as family.
export const NEW_YEAR_MOODS = ["beginnings", "warmth", "prosperity", "dream", "timeless"] as const;
export type NewYearMood = (typeof NEW_YEAR_MOODS)[number];

export const MOOD_LABELS: Record<NewYearMood, { short: string; title: string }> = {
  beginnings: { short: "New start", title: "New beginnings, at first light" },
  warmth: { short: "Together", title: "Warmth and togetherness, by lamplight" },
  prosperity: { short: "Success", title: "Success and prosperity, in a golden afternoon" },
  dream: { short: "Dreams", title: "Dream spaces and new possibilities, under an open sky" },
  timeless: { short: "Timeless", title: "Timeless elegance, at blue hour" },
};

export const NEW_YEAR_WISHES: Record<NewYearMood, string[]> = {
  beginnings: [
    "A new year is a room not yet lived in. May yours fill with good light, good company and everything you have been meaning to begin.",
    "Here's to first light, fresh plans and a year that opens like a door. Happy New Year!",
    "May 2027 give you a clean page, steady hands and the joy of beginning well.",
    "New year, new light. May every morning of 2027 start a little brighter than the last.",
    "Wishing you a fresh start, an easy heart and a year full of good first days.",
    "May the new year bring you the courage to begin and the calm to enjoy it.",
  ],
  warmth: [
    "May your home be full this year: of people you love, long dinners and lights left on for one another.",
    "Wishing you a year of full tables, warm rooms and the people who make them home.",
    "May 2027 keep everyone you love close, and bring them to your door often.",
    "Here's to slow evenings, loud laughter and a home that always has room for one more.",
    "May the year ahead be gentle with you, and generous to everyone under your roof.",
    "Wishing you and your family a year as warm as a lit window on a winter night.",
  ],
  prosperity: [
    "May the year ahead reward your work, widen your horizons and give you every reason to celebrate.",
    "Wishing you a 2027 of good health, good fortune and plans that turn out better than you hoped.",
    "May this year bring you success that feels earned and time to enjoy it.",
    "Here's to bigger wins, steadier days and a year that is kind to everything you are building.",
    "May 2027 be your brightest year yet, at work and at home.",
    "Wishing you growth, good news and many reasons to raise a glass this year.",
  ],
  dream: [
    "Every space you love began as an idea. May 2027 be the year your boldest one takes shape.",
    "May the new year give your dreams a floor, four walls and a wide open window.",
    "Here's to the plans on your wall and the year that makes them real.",
    "May 2027 be the year you finally build the thing you keep imagining.",
    "Wishing you open skies, big ideas and the room to make them happen.",
    "Dream a little bigger this year. You have the light for it.",
  ],
  timeless: [
    "May the year ahead be made of things that last: good materials, quiet evenings and time well spent.",
    "Wishing you a year of quiet beauty, well-made things and unhurried days.",
    "May 2027 bring you less noise and more of what truly lasts.",
    "Here's to a graceful year: calm rooms, good company and nothing out of place.",
    "May the new year be elegant in the simplest way: healthy, peaceful and yours.",
    "Wishing you a year that ages beautifully, like everything made with care.",
  ],
};

export function isNewYearMood(value: unknown): value is NewYearMood {
  return typeof value === "string" && (NEW_YEAR_MOODS as readonly string[]).includes(value);
}

// The words that go out with a New Year video are the site's own, in one place.
export {
  postMessage as newYearPostMessage,
  recipientPostMessage as newYearRecipientPostMessage,
  shareMessage as newYearShareMessage,
} from "./messages.ts";
