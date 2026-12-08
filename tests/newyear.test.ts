import { expect, it } from "vitest";

it("builds a WhatsApp caption with the chosen wish and the recipient's card link", async () => {
  const { greetingCaption } = await import("../shared/messages.ts");
  const link = "https://example.com/g/abc123?utm_source=whatsapp";
  expect(greetingCaption({
    recipientName: "Asha",
    message: "Hope your new home is filled with joy.",
    sender: "Team Orbit",
    salutation: "Happy New Year",
    link,
  })).toBe(`Happy New Year, Asha!\n\nHope your new home is filled with joy.\n\nFrom Team Orbit\n\nOpen your greeting\n${link}`);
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
