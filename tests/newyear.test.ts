import { expect, it } from "vitest";

it("builds a WhatsApp caption with the chosen wish; the video is the greeting, so no 'Open your greeting'", async () => {
  const { greetingCaption } = await import("../shared/messages.ts");
  const base = { recipientName: "Asha", message: "Hope your new home is filled with joy.", sender: "Team Orbit", salutation: "Happy New Year" };
  expect(greetingCaption(base)).toBe("Happy New Year, Asha!\n\nHope your new home is filled with joy.\n\nFrom Team Orbit");
  // Without a video, the words carry the greeting's link, with no label.
  const link = "https://example.com/g/abc123?utm_source=whatsapp";
  const text = greetingCaption({ ...base, link });
  expect(text).toBe(`Happy New Year, Asha!\n\nHope your new home is filled with joy.\n\nFrom Team Orbit\n\n${link}`);
  expect(text).not.toContain("Open your greeting");
});

it("invites whoever sees the caption to make their own, for family and for a business", async () => {
  const { greetingCaption } = await import("../shared/messages.ts");
  const base = { recipientName: "Rohan", message: "Peace at home.", sender: "Remo", salutation: "Happy New Year", link: "https://x/g/1" };
  const links = { familyLink: "https://x/?utm_source=whatsapp", businessLink: "https://x/business?utm_source=whatsapp" };
  const personal = greetingCaption({ ...base, ...links });
  expect(personal).toContain("Make one for your own family and friends, free:\nhttps://x/?utm_source=whatsapp");
  expect(personal).toContain("Make one for your business:\nhttps://x/business?utm_source=whatsapp");
  expect(personal.indexOf("family")).toBeLessThan(personal.indexOf("your business"));
  const business = greetingCaption({ ...base, ...links, forBusiness: true });
  expect(business.indexOf("your business")).toBeLessThan(business.indexOf("family"));
});
