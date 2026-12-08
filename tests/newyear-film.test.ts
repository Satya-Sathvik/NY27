import { describe, expect, it } from "vitest";
import { LIMITS, validateGreetingInput, videoFilename } from "../shared/greeting.ts";
import { MOOD_LABELS, NEW_YEAR_MOODS, NEW_YEAR_WISHES, newYearPostMessage, newYearRecipientPostMessage, newYearShareMessage } from "../shared/newYearWishes.ts";

const base = { recipientName: "Asha", message: "Happy New Year!", style: "warm", seed: 7 };

describe("a New Year greeting's data", () => {
  it("keeps the occasion and the look", () => {
    const r = validateGreetingInput({ ...base, occasion: "newyear", look: "japandi:dream", senderName: "Ravi" });
    expect(r).toEqual({ ok: true, value: { ...base, senderName: "Ravi", occasion: "newyear", look: "japandi:dream" } });
  });

  it("leaves a Diwali greeting exactly as it was", () => {
    const r = validateGreetingInput({ ...base, look: "japandi:dream" });
    expect(r).toEqual({ ok: true, value: base });
    expect(validateGreetingInput({ ...base, occasion: "holi" })).toEqual({ ok: true, value: base });
  });

  it("drops a look that isn't one", () => {
    for (const look of ["", "minimal", "<script>:x", "minimal:beginnings:extra", "A:b", 12, "x".repeat(60) + ":dream"]) {
      const r = validateGreetingInput({ ...base, occasion: "newyear", look });
      expect(r.ok && r.value.look).toBeUndefined();
      expect(r.ok && r.value.occasion).toBe("newyear");
    }
  });

  it("names the video for the occasion", () => {
    expect(videoFilename("Asha")).toBe("diwali-2026-for-asha.mp4");
    expect(videoFilename("Asha", "newyear")).toBe("new-year-2027-for-asha.mp4");
    expect(videoFilename("../..", "newyear")).toBe("new-year-2027.mp4");
  });
});

describe("New Year wishes", () => {
  it("has a mood for each light, each with wishes that fit the greeting", () => {
    const all = new Set<string>();
    for (const mood of NEW_YEAR_MOODS) {
      expect(MOOD_LABELS[mood].short.length).toBeLessThanOrEqual(10);
      expect(NEW_YEAR_WISHES[mood].length).toBeGreaterThanOrEqual(5);
      for (const wish of NEW_YEAR_WISHES[mood]) {
        expect(wish.length).toBeLessThanOrEqual(LIMITS.messageMax);
        expect(wish).not.toMatch(/—|--|Diwali/);
        all.add(wish);
      }
    }
    expect(all.size).toBe(NEW_YEAR_MOODS.reduce((n, m) => n + NEW_YEAR_WISHES[m].length, 0));
  });

  it("writes the messages that go out with the video", () => {
    expect(newYearPostMessage("Asha", "https://x.test/new-year")).toContain("Happy New Year, Asha!");
    expect(newYearPostMessage("Asha", "https://x.test/new-year")).toContain("https://x.test/new-year");
    expect(newYearRecipientPostMessage("Ravi", "s")).toMatch(/^Ravi made this/);
    expect(newYearRecipientPostMessage(undefined, "s")).toMatch(/^This little New Year film/);
    expect(newYearShareMessage("https://x.test/g/abc")).toContain("https://x.test/g/abc");
  });
});
