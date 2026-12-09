// The site on Vercel (the user's request, 8 Dec 2026). worker/index.ts is written for
// Cloudflare: it reads a D1 database, an R2 bucket, rate limiters, the static assets,
// HTMLRewriter and request.cf. This file gives it the same things on Vercel, so the
// backend code stays one code base for both hosts:
//   D1           → Turso (libSQL: the same SQLite, so migrations/ apply unchanged)
//   R2 (videos)  → Vercel Blob, under videos/<id>.mp4
//   rate limits  → a counter table in the same database (migrations/0008)
//   ASSETS       → the built index.html, inlined at build time
//   HTMLRewriter → the two rewrites the worker uses (<meta content>, <title>)
//   request.cf   → Vercel's geolocation headers; cf-connecting-ip → the client's IP
import type { Client, InStatement, InValue, ResultSet } from "@libsql/client";
import type { Env } from "../worker/index.ts";
import type { RateLimiter } from "../worker/http.ts";

// ——— D1 over libSQL ———

type Row = Record<string, unknown>;

const toArg = (v: unknown): InValue => {
  if (v === undefined || v === null) return null;
  if (v instanceof ArrayBuffer || v instanceof Uint8Array) return v;
  if (typeof v === "boolean") return v ? 1 : 0;
  return v as InValue;
};

const toRows = (rs: ResultSet): Row[] => rs.rows.map((r) => Object.fromEntries(rs.columns.map((c, i) => [c, r[i]])));

class Statement {
  constructor(
    private readonly client: Client,
    readonly sql: string,
    readonly args: InValue[] = [],
  ) {}
  bind(...values: unknown[]) {
    return new Statement(this.client, this.sql, values.map(toArg));
  }
  get statement(): InStatement {
    return { sql: this.sql, args: this.args };
  }
  async first<T = Row>(column?: string): Promise<T | null> {
    const row = toRows(await this.client.execute(this.statement))[0];
    if (!row) return null;
    return (column ? row[column] : row) as T;
  }
  async all<T = Row>() {
    const rs = await this.client.execute(this.statement);
    return { success: true, results: toRows(rs) as T[], meta: meta(rs) };
  }
  async run() {
    const rs = await this.client.execute(this.statement);
    return { success: true, results: [], meta: meta(rs) };
  }
}

const meta = (rs: ResultSet) => ({
  changes: rs.rowsAffected,
  last_row_id: rs.lastInsertRowid === undefined ? 0 : Number(rs.lastInsertRowid),
});

/** The part of D1's API the worker uses: prepare/bind/first/all/run, and batch. */
export function d1(client: Client): D1Database {
  return {
    prepare: (sql: string) => new Statement(client, sql),
    batch: async (stmts: Statement[]) => {
      const results = await client.batch(
        stmts.map((s) => s.statement),
        "write",
      );
      return results.map((rs) => ({ success: true, results: toRows(rs), meta: meta(rs) }));
    },
  } as unknown as D1Database;
}

// ——— Rate limits, counted in the database (fixed windows) ———

export function limiter(client: Client, name: string, limit: number, periodSeconds: number): RateLimiter {
  return {
    async limit({ key }) {
      const now = Date.now();
      const windowMs = periodSeconds * 1000;
      const start = Math.floor(now / windowMs) * windowMs;
      const rs = await client.execute({
        sql: "INSERT INTO rate_limits (key, expires_at, count) VALUES (?, ?, 1) ON CONFLICT(key) DO UPDATE SET count = CASE WHEN expires_at <= ? THEN 1 ELSE count + 1 END, expires_at = CASE WHEN expires_at <= ? THEN excluded.expires_at ELSE expires_at END RETURNING count",
        args: [`${name}:${key}`, start + windowMs, now, now],
      });
      // Now and then, sweep counters whose window has passed.
      if (Math.random() < 0.02) await client.execute({ sql: "DELETE FROM rate_limits WHERE expires_at <= ?", args: [now] }).catch(() => undefined);
      return { success: Number(rs.rows[0]?.[0] ?? 0) <= limit };
    },
  };
}

// ——— R2 (videos) over Vercel Blob ———

/** The store is private: videos are read through the function, so they stop with their greeting. */
export interface BlobApi {
  /** The blob's size and etag, or null when there is none. */
  head(pathname: string): Promise<{ size: number; etag: string } | null>;
  /** The blob's bytes, or the asked-for range of them (206 with content-range), or null. */
  read(pathname: string, range: string | null): Promise<Response | null>;
}

const VIDEO_PREFIX = "videos/";

/** The part of R2's API serveVideo uses: head, and get with a byte range. */
export function r2(blobs: BlobApi): R2Bucket {
  const head = async (key: string) => {
    const info = await blobs.head(VIDEO_PREFIX + key);
    return info ? { key, size: info.size, httpEtag: info.etag } : null;
  };
  return {
    head,
    async get(key: string, options?: { range?: Headers }) {
      const found = await head(key);
      if (!found) return null;
      const range = options?.range instanceof Headers ? options.range.get("range") : null;
      const res = await blobs.read(VIDEO_PREFIX + key, range);
      if (!res) return null;
      if (res.status === 416) throw new Error("range not satisfiable");
      if (!res.ok || !res.body) return null;
      let offset = 0;
      let length = found.size;
      const cr = res.headers.get("content-range")?.match(/bytes (\d+)-(\d+)\/(\d+|\*)/);
      if (res.status === 206 && cr) {
        offset = Number(cr[1]);
        length = Number(cr[2]) - offset + 1;
      }
      return { key, size: found.size, httpEtag: found.httpEtag, body: res.body, range: { offset, length } };
    },
  } as unknown as R2Bucket;
}

// ——— HTMLRewriter: the two rewrites the worker does ———

type Handler = { element(el: RewriterElement): void };

interface RewriterElement {
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): void;
  setInnerContent(text: string): void;
}

const escapeText = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const ATTR = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;

function rewriteMeta(tag: string, handler: Handler): string {
  const inner = tag.replace(/^<meta\b/i, "").replace(/\/?>$/, "");
  const attrs: Array<[string, string | null]> = [];
  for (const m of inner.matchAll(ATTR)) attrs.push([m[1].toLowerCase(), m[2] ?? m[3] ?? m[4] ?? null]);
  let changed = false;
  handler.element({
    getAttribute: (name) => attrs.find(([k]) => k === name.toLowerCase())?.[1] ?? null,
    setAttribute: (name, value) => {
      changed = true;
      const at = attrs.findIndex(([k]) => k === name.toLowerCase());
      if (at >= 0) attrs[at] = [attrs[at][0], value];
      else attrs.push([name.toLowerCase(), value]);
    },
    setInnerContent: () => undefined,
  });
  if (!changed) return tag;
  // Values arrive escaped by the worker (escapeAttr), as Cloudflare's setAttribute expects.
  return `<meta ${attrs.map(([k, v]) => (v === null ? k : `${k}="${v.replace(/"/g, "&quot;")}"`)).join(" ")}>`;
}

export class HTMLRewriterLite {
  private readonly handlers: Array<[string, Handler]> = [];
  on(selector: string, handler: Handler) {
    if (selector !== "meta" && selector !== "title") throw new Error(`HTMLRewriterLite: unsupported selector ${selector}`);
    this.handlers.push([selector, handler]);
    return this;
  }
  rewrite(html: string): string {
    let out = html;
    for (const [selector, handler] of this.handlers) {
      if (selector === "meta") out = out.replace(/<meta\b[^>]*>/gi, (tag) => rewriteMeta(tag, handler));
      else
        out = out.replace(/(<title\b[^>]*>)[\s\S]*?(<\/title>)/i, (whole, open: string, close: string) => {
          let text: string | null = null;
          handler.element({ getAttribute: () => null, setAttribute: () => undefined, setInnerContent: (t) => (text = t) });
          return text === null ? whole : `${open}${escapeText(text)}${close}`;
        });
    }
    return out;
  }
  transform(response: Response): Response {
    const html = response.text();
    const body = new ReadableStream<Uint8Array>({
      start: async (controller) => {
        controller.enqueue(new TextEncoder().encode(this.rewrite(await html)));
        controller.close();
      },
    });
    const headers = new Headers(response.headers);
    headers.delete("content-length");
    return new Response(body, { status: response.status, headers });
  }
}

export function installHTMLRewriter() {
  const g = globalThis as { HTMLRewriter?: unknown };
  if (!g.HTMLRewriter) g.HTMLRewriter = HTMLRewriterLite;
}

// ——— The request: the client's IP and location, as Cloudflare would give them ———

export function adaptRequest(request: Request): Request {
  const h = request.headers;
  const headers = new Headers(h);
  // Never trust a cf-connecting-ip sent by the client: the rate limits key off it.
  const ip = h.get("x-real-ip") ?? h.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  headers.set("cf-connecting-ip", ip);
  const adapted = new Request(request, { headers });
  const decode = (v: string | null) => {
    if (!v) return undefined;
    try {
      return decodeURIComponent(v);
    } catch {
      return v;
    }
  };
  Object.defineProperty(adapted, "cf", {
    value: {
      country: decode(h.get("x-vercel-ip-country")),
      region: decode(h.get("x-vercel-ip-country-region")),
      city: decode(h.get("x-vercel-ip-city")),
      timezone: decode(h.get("x-vercel-ip-timezone")),
    },
  });
  return adapted;
}

// ——— The whole Env ———

export function makeEnv(options: {
  client: Client;
  indexHtml: string;
  blobs?: BlobApi;
  vars: Record<string, string | undefined>;
}): Env {
  const { client, indexHtml, blobs, vars } = options;
  const page = () =>
    new Response(indexHtml, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=0, must-revalidate" } });
  return {
    DB: d1(client),
    // Only the SPA shell is ever asked of ASSETS from the routes Vercel sends here.
    ASSETS: { fetch: async () => page() } as unknown as Fetcher,
    ...(blobs ? { VIDEOS: r2(blobs) } : {}),
    // The same limits as wrangler.jsonc.
    RL_GREETINGS: limiter(client, "greetings", 12, 60),
    RL_VISITS: limiter(client, "visits", 120, 60),
    RL_FEEDBACK: limiter(client, "feedback", 6, 60),
    ...(vars.STATS_KEY ? { STATS_KEY: vars.STATS_KEY } : {}),
    ...(vars.TEAM_KEY ? { TEAM_KEY: vars.TEAM_KEY } : {}),
  };
}
