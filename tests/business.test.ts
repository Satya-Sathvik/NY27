import { describe, expect, it } from "vitest";
import { BUSINESS_LIMITS, cleanPhone, isEmail, logoMime, slug, validateBrandingInput, validateLeadInput } from "../shared/business.ts";
import { BUSINESS_WISHES } from "../shared/businessWishes.ts";
import { LIMITS, WISH_STYLES, greetingPath, videoFilename } from "../shared/greeting.ts";
import { businessPostMessage, businessShareMessage } from "../shared/messages.ts";

describe("the lead gate", () => {
  const ok = { businessName: "  Apex   Studio ", email: "Hello@ApexStudio.in", phone: "+91 98765 43210" };

  it("accepts a business with an email and a phone, cleaned", () => {
    const r = validateLeadInput(ok);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value).toEqual({ businessName: "Apex Studio", email: "hello@apexstudio.in", phone: "+91 98765 43210" });
  });

  it("needs all three from the public, naming the field", () => {
    for (const [field, body] of [
      ["businessName", { ...ok, businessName: "  " }],
      ["email", { ...ok, email: "" }],
      ["email", { ...ok, email: "not-an-email" }],
      ["phone", { ...ok, phone: "" }],
      ["phone", { ...ok, phone: "12345" }],
      ["phone", { ...ok, phone: "98765abc43210" }],
    ] as const) {
      const r = validateLeadInput(body);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.field).toBe(field);
    }
  });

  it("lets the team leave email and phone out", () => {
    const r = validateLeadInput({ businessName: "Apex" }, { team: true });
    expect(r.ok && r.value).toEqual({ businessName: "Apex" });
  });

  it("refers back to the greeting it came from only by a real id", () => {
    const a = validateLeadInput({ ...ok, sourceGreetingId: "DzuZIOng7VlY" });
    const b = validateLeadInput({ ...ok, sourceGreetingId: "../../etc" });
    expect(a.ok && a.value.sourceGreetingId).toBe("DzuZIOng7VlY");
    expect(b.ok && b.value.sourceGreetingId).toBeUndefined();
  });

  it("keeps to the field limits", () => {
    expect(validateLeadInput({ ...ok, businessName: "x".repeat(BUSINESS_LIMITS.leadNameMax + 1) }).ok).toBe(false);
    expect(isEmail(`${"a".repeat(110)}@example.com`)).toBe(false);
    expect(cleanPhone("+1 (415) 555-0100")).toBe("+1 (415) 555-0100");
    expect(cleanPhone("1234567890123456")).toBeNull();
  });
});

describe("branding", () => {
  const token = "a".repeat(43);

  it("needs the lead's token", () => {
    expect(validateBrandingInput({ businessName: "Apex", showEmail: false }).ok).toBe(false);
    expect(validateBrandingInput({ leadToken: "short", businessName: "Apex" }).ok).toBe(false);
  });

  it("shows the email only when asked and when there is one", () => {
    const shown = validateBrandingInput({ leadToken: token, businessName: "Apex", businessEmail: "A@B.co", showEmail: true });
    const hidden = validateBrandingInput({ leadToken: token, businessName: "Apex", showEmail: true });
    expect(shown.ok && shown.value).toMatchObject({ businessEmail: "a@b.co", showEmail: true });
    expect(hidden.ok && hidden.value.showEmail).toBe(false);
  });

  it("drops a logo id that isn't one of ours", () => {
    const r = validateBrandingInput({ leadToken: token, businessName: "Apex", logoId: "https://evil.example/x.png" });
    expect(r.ok && r.value.logoId).toBeUndefined();
  });
});

describe("logos", () => {
  it("knows a PNG and a WebP by their first bytes, and nothing else", () => {
    const png = new Uint8Array(32);
    png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const webp = new Uint8Array(32);
    webp.set([..."RIFF"].map((c) => c.charCodeAt(0)));
    webp.set([..."WEBP"].map((c) => c.charCodeAt(0)), 8);
    const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    expect(logoMime(png)).toBe("image/png");
    expect(logoMime(webp)).toBe("image/webp");
    expect(logoMime(svg)).toBeNull();
  });
});

describe("words and files", () => {
  it("names a business's video for the business", () => {
    expect(videoFilename("Valued Customers", "newyear", "Apex Studio & Co.")).toBe("new-year-2027-apex-studio-co.mp4");
    expect(videoFilename("Priya", "newyear")).toBe("new-year-2027-for-priya.mp4");
    expect(slug("Café Ñandú")).toBe("cafe-nandu");
  });

  it("ends a business's greeting link with its name, and only then", () => {
    expect(greetingPath("WHzG9i9Mz3eA", "Apex Studio & Co.")).toBe("/g/WHzG9i9Mz3eA/apex-studio-co");
    expect(greetingPath("WHzG9i9Mz3eA")).toBe("/g/WHzG9i9Mz3eA");
    // a name with no Latin letters adds nothing rather than an empty segment
    expect(greetingPath("WHzG9i9Mz3eA", "शर्मा")).toBe("/g/WHzG9i9Mz3eA");
  });

  it("has business wishes for every style, within the limit", () => {
    for (const style of WISH_STYLES) {
      expect(BUSINESS_WISHES[style].length).toBeGreaterThan(2);
      for (const w of BUSINESS_WISHES[style]) {
        expect(w.length).toBeLessThanOrEqual(LIMITS.messageMax);
        // the closing says these already (8 Dec 2026), and no wish is techy (10 Dec 2026)
        expect(w).not.toMatch(/happy new year|happy 2027|from all of us/i);
        expect(w).not.toMatch(/\b(deploy\w*|bugs?|404|compil\w*|reboot\w*|ctrl|loading|install\w*|update|patch\w*|release|launch\w*|roadmap|features?|status|errors?|systems?|downtime|archived)\b/i);
      }
    }
  });

  it("speaks as the business", () => {
    expect(businessPostMessage("Apex", "Priya", "https://x")).toContain("from all of us at Apex");
    expect(businessShareMessage("Apex", "https://x/g/1")).toContain("https://x/g/1");
  });
});
