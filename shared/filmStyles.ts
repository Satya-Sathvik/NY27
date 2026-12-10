/**
 * The business studio's film styles (the user's request, 9 Dec 2026): ten ways to tell
 * the same New Year film. Every style keeps its order: 2026 shows, the 6 rolls over to
 * a 7 at midnight, then the business's logo takes the year's place, and the name, the
 * wish and the sign-off follow. Each style is a look on the site's own film ("sky:…"),
 * so the greeting page, the link and the MP4 draw it with the same renderer.
 *
 * Shared by the studio (the picker), the Worker (which keeps the chosen look on a
 * business's greeting) and the renderer (which draws it).
 */
export const FILM_STYLES = [
  { id: "mandala", name: "Midnight Mandala", line: "The dial counts to midnight, then its petals fold shut over 2027 and bloom open with your logo at the heart." },
  { id: "toast", name: "Champagne Toast", line: "Two glasses clink at midnight, and a bubble rises out of the fizz with your logo floating inside it." },
  { id: "doors", name: "Golden Doors", line: "2026 turns to 2027 on an arched door, the doors swing open, and your logo stands in the light." },
  { id: "windows", name: "City Windows", line: "The city goes dark at midnight and lights up all at once, and your logo flickers on in a neon sign above it." },
  { id: "lanterns", name: "Sky Lanterns", line: "Every lantern is let go at midnight, and one great lantern rises with your logo glowing through its paper." },
  { id: "stars", name: "Constellation", line: "A shooting star crosses the sky at midnight, and the stars draw your logo, dot to dot." },
  { id: "crown", name: "Firework Crown", line: "A rocket bursts into a crown of light, its embers settle as jewels round your logo, and fireworks follow." },
  { id: "calendar", name: "Calendar Flip", line: "The page for 31 December 2026 tears away to 1 January 2027, and a wax seal presses your logo on." },
  { id: "gift", name: "Gift Unwrap", line: "The bow unties at midnight, the lid lifts, and your logo rises out of the box on a gift tag." },
  { id: "moon", name: "Moon Arch", line: "The clouds part in an arched window, and your logo rises there on the face of the moon." },
] as const;

export type FilmStyleId = (typeof FILM_STYLES)[number]["id"];

export const DEFAULT_FILM_STYLE: FilmStyleId = "mandala";

const IDS = new Set<string>(FILM_STYLES.map((s) => s.id));

export function isFilmStyleId(id: unknown): id is FilmStyleId {
  return typeof id === "string" && IDS.has(id);
}

/** The look a style is stored as. The mandala is the site's own film, "sky:midnight". */
export function filmStyleLook(id: FilmStyleId): string {
  return id === "mandala" ? "sky:midnight" : `sky:${id}`;
}

/** The style a look draws: the mandala for "sky:midnight", "sky:faded" and anything it doesn't know. */
export function filmStyleOf(look: string | null | undefined): FilmStyleId {
  if (typeof look !== "string" || !look.startsWith("sky:")) return DEFAULT_FILM_STYLE;
  const id = look.slice(4);
  return id !== "mandala" && isFilmStyleId(id) ? id : DEFAULT_FILM_STYLE;
}

/** A style's line, told about one business (for a screen reader): "…and the Apex Studio logo…". */
export function filmStyleLine(id: FilmStyleId, businessName: string): string {
  const style = FILM_STYLES.find((s) => s.id === id) ?? FILM_STYLES[0];
  return style.line.replace("your logo", `the ${businessName} logo`);
}

/** Whether a look is one of the business film styles (the mandala's "sky:midnight" included). */
export function isFilmStyleLook(look: unknown): look is string {
  return typeof look === "string" && FILM_STYLES.some((s) => filmStyleLook(s.id) === look);
}
