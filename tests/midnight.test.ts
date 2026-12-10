import { describe, expect, it } from "vitest";
import { CURATED_WISHES } from "../shared/wishes.ts";
import { POST_MESSAGE, postMessage, recipientPostMessage, shareMessage } from "../shared/messages.ts";
import { LIMITS, MIDNIGHT_LOOK, isMidnightLook, validateGreetingInput, videoFilename } from "../shared/greeting.ts";
import {
  DURATION,
  IDLE_EVERY,
  MIDNIGHT,
  PHYSICS,
  STAGE_SETTLE,
  STILL_FRAME,
  T,
  beadTurn,
  filmBursts,
  hourTimes,
  idleBurst,
  lowestSpark,
  sparkAt,
} from "../src/midnight/timeline.ts";

const TECHY = /\b(deploy\w*|bugs?|404|compil\w*|reboot\w*|ctrl|loading|install\w*|update|patch\w*|release|launch\w*|roadmap|features?|status|errors?|systems?|downtime|archived)\b/i;

describe("New Year wishes", () => {
  it("has ten for each of the four styles, all within the limit and unique", () => {
    expect(Object.keys(CURATED_WISHES).sort()).toEqual(["cheerful", "family", "playful", "warm"]);
    const all = Object.values(CURATED_WISHES).flat();
    for (const list of Object.values(CURATED_WISHES)) expect(list).toHaveLength(10);
    for (const w of all) expect(w.length).toBeLessThanOrEqual(LIMITS.messageMax);
    expect(new Set(all).size).toBe(all.length);
  });

  it("are New Year wishes, soothing and heartfelt, never techy", () => {
    for (const w of Object.values(CURATED_WISHES).flat()) {
      expect(w).not.toMatch(/diwali|diya|kolam|rangoli/i);
      // the user asked for soothing, heartfelt wishes in place of the techy ones (10 Dec 2026)
      expect(w).not.toMatch(TECHY);
      // the film's closing already says it
      expect(w).not.toMatch(/happy new year/i);
    }
  });
});

describe("New Year messages", () => {
  it("fill in the name, the sender and the link", () => {
    expect(postMessage("Meera", "https://x.test/")).toBe(POST_MESSAGE.replace("{name}", "Meera").replace("{site}", "https://x.test/"));
    expect(postMessage("Meera", "s")).toMatch(/^Happy New Year, Meera!/);
    expect(recipientPostMessage("Kabir", "s")).toMatch(/^Kabir made this little New Year film for me/);
    expect(recipientPostMessage(undefined, "s")).toMatch(/^This little New Year film was made just for me/);
    expect(shareMessage("https://x.test/g/abc")).toContain("https://x.test/g/abc");
  });

  it("never say Diwali", () => {
    for (const m of [POST_MESSAGE, recipientPostMessage("K", "s"), shareMessage("u")]) expect(m).not.toMatch(/diwali/i);
  });
});

describe("the midnight look", () => {
  it("is accepted by validation and recognised", () => {
    const r = validateGreetingInput({ recipientName: "Meera", message: "Hi", style: "warm", seed: 5, occasion: "newyear", look: MIDNIGHT_LOOK });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.look).toBe(MIDNIGHT_LOOK);
    expect(isMidnightLook(MIDNIGHT_LOOK)).toBe(true);
    expect(isMidnightLook("sky:faded")).toBe(true);
    expect(isMidnightLook("loft:dawn")).toBe(false);
    expect(isMidnightLook(undefined)).toBe(false);
  });

  it("names the video for New Year", () => {
    expect(videoFilename("Meera Iyer", "newyear")).toBe("new-year-2027-for-meera-iyer.mp4");
    expect(videoFilename("Meera", "diwali")).toBe("diwali-2026-for-meera.mp4");
  });
});

describe("the Midnight film's clock", () => {
  it("strikes midnight on the twelfth hour, after eleven rising hours", () => {
    const h = hourTimes();
    expect(h).toHaveLength(12);
    expect(h[11]).toBeCloseTo(MIDNIGHT, 6);
    for (let i = 1; i < 12; i++) expect(h[i]).toBeGreaterThan(h[i - 1]);
    expect(beadTurn(T.count[0])).toBe(0);
    expect(beadTurn(MIDNIGHT)).toBe(1);
  });

  it("keeps its moments inside the film, in order", () => {
    expect(T.chime[0]).toBe(MIDNIGHT);
    expect(T.name[0]).toBeGreaterThan(T.chime[0]);
    expect(T.wish[0]).toBeGreaterThan(T.name[0]);
    expect(T.closing[1]).toBeLessThan(DURATION);
    expect(STILL_FRAME).toBeGreaterThan(T.sender[1]);
    expect(STILL_FRAME).toBeLessThan(T.closing[0]);
    expect(STAGE_SETTLE).toBeLessThan(DURATION);
  });
});

describe("fireworks", () => {
  it("are the same for the same seed and move a little between seeds", () => {
    expect(filmBursts(7)).toEqual(filmBursts(7));
    const a = filmBursts(7);
    const b = filmBursts(8);
    expect(a[0]).toEqual(b[0]); // midnight's own burst answers the chime in the same place
    expect(a.slice(1).some((x, i) => x.x !== b[i + 1].x)).toBe(true);
    expect(sparkAt(a[2], 5, 0.4, 7)).toEqual(sparkAt(a[2], 5, 0.4, 7));
  });

  it("start after midnight and are all out before the film ends", () => {
    for (const b of filmBursts(1)) {
      expect(b.at).toBeGreaterThan(MIDNIGHT);
      expect(b.at + PHYSICS[b.kind].life).toBeLessThanOrEqual(DURATION);
    }
  });

  it("fall under gravity and slow under drag", () => {
    const b = filmBursts(1)[0];
    const early = sparkAt(b, 0, 0.1, 1)!;
    const late = sparkAt(b, 0, 1.5, 1)!;
    const later = sparkAt(b, 0, 1.8, 1)!;
    // the spark at angle 0 heads right, then drops
    expect(late.y).toBeGreaterThan(early.y);
    expect(later.x - late.x).toBeLessThan(late.x - early.x);
    expect(sparkAt(b, 0, PHYSICS[b.kind].life + 0.01, 1)).toBeNull();
  });

  it("never fall into the words", () => {
    for (const seed of [1, 2027, 424242]) for (const b of filmBursts(seed)) expect(lowestSpark(b, seed)).toBeLessThan(1120);
  });

  it("idle beside the maker's dial, quietly", () => {
    for (let k = 0; k < 6; k++) {
      const b = idleBurst(k);
      expect(b.at).toBeCloseTo(STAGE_SETTLE + 0.4 + k * IDLE_EVERY, 6);
      expect(b.strength).toBeLessThan(1);
      expect(b.x < 200 || b.x > 880).toBe(true);
    }
  });
});
