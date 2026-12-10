// The backend on Vercel's adapters, end to end against a real libSQL database (a temp file):
// the same worker/index.ts, with Turso in place of D1 and Vercel Blob in place of R2.
import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createClient, type Client } from "@libsql/client";
import { beforeAll, describe, expect, it } from "vitest";
import worker from "../worker/index.ts";
import { HTMLRewriterLite, adaptRequest, installHTMLRewriter, makeEnv, r2 } from "./adapters.ts";

const ORIGIN = "https://example.vercel.app";
const INDEX = `<!doctype html><html><head><title>New Year 2027</title><meta name="description" content="old"><meta property="og:title" content="old" /></head><body><div id="root"></div></body></html>`;

let client: Client;
let env: ReturnType<typeof makeEnv>;

const call = (path: string, init: RequestInit & { ip?: string } = {}) => {
  const headers = new Headers(init.headers);
  headers.set("x-real-ip", init.ip ?? "203.0.113.7");
  headers.set("x-vercel-ip-country", "IN");
  headers.set("x-vercel-ip-city", "Hyderabad");
  headers.set("user-agent", "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36");
  return worker.fetch(adaptRequest(new Request(ORIGIN + path, { ...init, headers })), env);
};

const greetingBody = (extra: Record<string, unknown> = {}) =>
  JSON.stringify({ recipientName: "Asha", message: "Peace at home.", style: "warm", seed: 7, occasion: "newyear", look: "sky:midnight", ...extra });

beforeAll(async () => {
  client = createClient({ url: `file:${join(mkdtempSync(join(tmpdir(), "ny-vercel-")), "db.sqlite")}` });
  for (const name of readdirSync("migrations").filter((f) => f.endsWith(".sql")).sort()) {
    await client.executeMultiple(readFileSync(join("migrations", name), "utf8"));
  }
  installHTMLRewriter();
  env = makeEnv({ client, indexHtml: INDEX, vars: { STATS_KEY: "s3cret" } });
});

describe("the backend on Vercel", () => {
  it("makes a greeting, reads it back and serves its page with link-preview tags", async () => {
    const made = await call("/api/greetings", { method: "POST", body: greetingBody({ senderName: "Remo" }) });
    expect(made.status).toBe(201);
    const { id } = (await made.json()) as { id: string };
    const got = await call(`/api/greetings/${id}`);
    expect(got.status).toBe(200);
    expect(await got.json()).toMatchObject({ id, recipientName: "Asha", senderName: "Remo", occasion: "newyear" });

    const page = await call(`/g/${id}`);
    const html = await page.text();
    expect(page.headers.get("content-type")).toContain("text/html");
    expect(html).toContain("<title>A New Year greeting for Asha · New Year 2027</title>");
    expect(html).toContain(`property="og:title" content="A New Year greeting for Asha"`);
    expect(html).toMatch(/name="description" content="From Remo: midnight strikes/);
    expect(html).toContain('<div id="root">');
  });

  it("hides a reported greeting", async () => {
    const { id } = (await (await call("/api/greetings", { method: "POST", body: greetingBody() })).json()) as { id: string };
    expect((await call(`/api/greetings/${id}/report`, { method: "POST" })).status).toBe(200);
    expect((await call(`/api/greetings/${id}`)).status).toBe(404);
  });

  it("makes a business greeting behind the lead gate, with its logo stored as bytes", async () => {
    const lead = (await (
      await call("/api/business-leads", { method: "POST", body: JSON.stringify({ businessName: "Apex Studio", email: "hi@apex.in", phone: "9876543210" }) })
    ).json()) as { token: string };
    const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0]);
    const up = await call("/api/logos", { method: "POST", body: png, headers: { "x-lead-token": lead.token } });
    expect(up.status).toBe(201);
    const { logoId } = (await up.json()) as { logoId: string };
    const logo = await call(`/api/logos/${logoId}`);
    expect(logo.headers.get("content-type")).toBe("image/png");
    expect(new Uint8Array(await logo.arrayBuffer())).toEqual(png);

    const made = await call("/api/greetings", {
      method: "POST",
      body: greetingBody({ branding: { leadToken: lead.token, businessName: "Apex Studio", businessEmail: "hi@apex.in", showEmail: true, logoId } }),
    });
    expect(made.status).toBe(201);
    const greeting = (await made.json()) as { id: string };
    expect(greeting).toMatchObject({ branding: { businessName: "Apex Studio", businessEmail: "hi@apex.in", logoId } });
    // The business's link carries its name; only the id finds the greeting.
    expect(await (await call(`/g/${greeting.id}/apex-studio`)).text()).toContain("<title>A New Year greeting from Apex Studio · New Year 2027</title>");
    // An unknown greeting: the plain app shell.
    expect(await (await call("/g/AAAAAAAAAAAA")).text()).toContain("<title>New Year 2027</title>");
  });

  it("keeps a business's film style, and only a business's", async () => {
    const lead = (await (
      await call("/api/business-leads", { method: "POST", body: JSON.stringify({ businessName: "Lumen Homes", email: "hi@lumen.in", phone: "9876500000" }) })
    ).json()) as { token: string };
    const look = async (body: string) => {
      const made = (await (await call("/api/greetings", { method: "POST", body })).json()) as { id: string; look?: string };
      const got = (await (await call(`/api/greetings/${made.id}`)).json()) as { look?: string };
      return [made.look, got.look];
    };
    const branding = { leadToken: lead.token, businessName: "Lumen Homes" };
    expect(await look(greetingBody({ look: "sky:doors", branding }))).toEqual(["sky:doors", "sky:doors"]);
    expect(await look(greetingBody({ look: "sky:nonsense", branding }))).toEqual(["sky:midnight", "sky:midnight"]);
    expect(await look(greetingBody({ look: "sky:doors" }))).toEqual(["sky:midnight", "sky:midnight"]);
  });

  it("lets the GitHub Pages copy of the site call the API (CORS), and nobody else", async () => {
    const pages = "https://satya-sathvik.github.io";
    const pre = await call("/api/greetings", {
      method: "OPTIONS",
      headers: { origin: pages, "access-control-request-method": "POST", "access-control-request-headers": "content-type" },
    });
    expect(pre.status).toBe(204);
    expect(pre.headers.get("access-control-allow-origin")).toBe(pages);
    expect(pre.headers.get("access-control-allow-headers")).toContain("x-lead-token");
    const made = await call("/api/greetings", { method: "POST", body: greetingBody(), headers: { origin: pages } });
    expect(made.status).toBe(201);
    expect(made.headers.get("access-control-allow-origin")).toBe(pages);
    expect(made.headers.get("vary")).toContain("Origin");

    const other = await call("/api/greetings", { method: "OPTIONS", headers: { origin: "https://evil.example", "access-control-request-method": "POST" } });
    expect(other.headers.get("access-control-allow-origin")).toBeNull();
    const plain = await call("/api/health", { headers: { origin: "https://evil.example" } });
    expect(plain.status).toBe(200);
    expect(plain.headers.get("access-control-allow-origin")).toBeNull();
    // the site's own pages are untouched
    const { id } = (await made.json()) as { id: string };
    expect((await call(`/g/${id}`, { headers: { origin: pages } })).headers.get("access-control-allow-origin")).toBeNull();
  });

  it("records a visit with Vercel's location, and counts events", async () => {
    expect((await call("/api/visit", { method: "POST", body: JSON.stringify({ page: "home", screen: "390x844" }) })).status).toBe(204);
    expect((await call("/api/events", { method: "POST", body: JSON.stringify({ name: "landing_view" }) })).status).toBe(204);
    const row = (await client.execute("SELECT country, city, device FROM visits ORDER BY at DESC LIMIT 1")).rows[0];
    expect(row).toMatchObject({ country: "IN", city: "Hyderabad", device: "mobile" });
    const stats = await call("/api/stats?days=7", { headers: { authorization: "Bearer s3cret" } });
    expect(stats.status).toBe(200);
  });

  it("rate-limits greetings per client, like Cloudflare's binding (12 a minute)", async () => {
    const ip = "198.51.100.9";
    const codes: number[] = [];
    for (let i = 0; i < 13; i++) codes.push((await call("/api/greetings", { method: "POST", body: greetingBody(), ip })).status);
    expect(codes.slice(0, 12).every((c) => c === 201)).toBe(true);
    expect(codes[12]).toBe(429);
    // Someone else isn't affected, and a spoofed cf-connecting-ip doesn't dodge the count.
    expect((await call("/api/greetings", { method: "POST", body: greetingBody(), ip: "198.51.100.10" })).status).toBe(201);
    expect((await call("/api/greetings", { method: "POST", body: greetingBody(), ip, headers: { "cf-connecting-ip": "1.2.3.4" } })).status).toBe(429);
  });

  it("streams a greeting's video from Blob with byte ranges", async () => {
    const { id } = (await (await call("/api/greetings", { method: "POST", body: greetingBody(), ip: "192.0.2.1" })).json()) as { id: string };
    const bytes = new Uint8Array(1000).map((_, i) => i % 256);
    const read = async (_path: string, header: string | null) => {
      const range = header?.match(/bytes=(\d+)-(\d*)/);
      if (!range) return new Response(bytes);
      const start = Number(range[1]);
      const end = range[2] ? Number(range[2]) : bytes.length - 1;
      return new Response(bytes.slice(start, end + 1), { status: 206, headers: { "content-range": `bytes ${start}-${end}/${bytes.length}` } });
    };
    const withVideos = {
      ...env,
      VIDEOS: r2({ head: async (p) => (p === `videos/${id}.mp4` ? { size: bytes.length, etag: '"e1"' } : null), read }),
    };
    const get = (headers: HeadersInit = {}) => worker.fetch(adaptRequest(new Request(`${ORIGIN}/v/${id}.mp4`, { headers })), withVideos);
    const whole = await get();
    expect(whole.status).toBe(200);
    expect(whole.headers.get("content-length")).toBe("1000");
    const part = await get({ range: "bytes=100-199" });
    expect(part.status).toBe(206);
    expect(part.headers.get("content-range")).toBe("bytes 100-199/1000");
    expect(new Uint8Array(await part.arrayBuffer())).toEqual(bytes.slice(100, 200));
    expect((await worker.fetch(adaptRequest(new Request(`${ORIGIN}/v/AAAAAAAAAAAA.mp4`)), withVideos)).status).toBe(404);
  });
});

describe("HTMLRewriterLite", () => {
  it("sets meta content and escapes the title's text", () => {
    const out = new HTMLRewriterLite()
      .on("meta", { element: (el) => el.getAttribute("name") === "description" && el.setAttribute("content", "new &amp; better") })
      .on("title", { element: (el) => el.setInnerContent("A <b> & c") })
      .rewrite(INDEX);
    expect(out).toContain('<meta name="description" content="new &amp; better">');
    expect(out).toContain("<title>A &lt;b&gt; &amp; c</title>");
    expect(out).toContain('<meta property="og:title" content="old" />');
  });
});
