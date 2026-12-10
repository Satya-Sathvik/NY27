import { ID_PATTERN, MIDNIGHT_LOOK, greetingPath, isWishStyle, validateGreetingInput, videoFilename, type Greeting } from "../shared/greeting.ts";
import { parseAgent } from "../shared/agent.ts";
import { isFilmStyleLook } from "../shared/filmStyles.ts";
import { authorised, istDay, recordVisit, saveFeedback, stats } from "./analytics.ts";
import { createLead, listLeads, resolveBranding, serveLogo, teamAuthorised, uploadLogo, type ResolvedBranding } from "./business.ts";
import { RETENTION_MS, allowed, error, json, newId, readJson, type RateLimiter } from "./http.ts";
import statsPage from "./stats.html?raw";

export { newId };

export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  RL_GREETINGS?: RateLimiter;
  /** Videos uploaded by scripts/greeting-bot.mjs, one per greeting: `<id>.mp4`. */
  VIDEOS?: R2Bucket;
  RL_VISITS?: RateLimiter;
  RL_FEEDBACK?: RateLimiter;
  /** Unlocks /stats (a Worker secret: `wrangler secret put STATS_KEY`). */
  STATS_KEY?: string;
  /** Unlocks /team (business leads, greetings on a business's behalf). Falls back to STATS_KEY. */
  TEAM_KEY?: string;
}

const EVENTS = new Set([
  "landing_view",
  "create_start",
  "greeting_created",
  "recipient_view",
  "recipient_create_start",
  "create_another",
  "send_back",
  "export_started",
  "export_completed",
  "export_failed",
  "share_whatsapp",
  "share_native",
  "share_copy",
  "share_video",
  "download_video",
  "feedback_sent",
  "share_post_message",
  // New Year cards (/new-year): counts only, like the rest.
  "ny_view",
  "ny_open",
  "ny_download",
  "ny_share",
  "ny_copy",
  // Business-branded greetings (/business).
  "business_cta",
  "business_view",
  "business_lead",
  "business_logo",
  "business_created",
]);

// India time, like the visit log, so a Diwali evening stays on one date.
const today = () => istDay();

async function getGreeting(env: Env, id: string): Promise<Greeting | null> {
  if (!ID_PATTERN.test(id)) return null;
  const row = await env.DB.prepare(
    "SELECT id, recipient_name, sender_name, message, style, seed, created_at, occasion, look, kind, business_name, business_email, show_email, logo_id FROM greetings WHERE id = ? AND reported_at IS NULL AND expires_at > ?",
  )
    .bind(id, Date.now())
    .first<{
      id: string;
      recipient_name: string;
      sender_name: string | null;
      message: string;
      style: string;
      seed: number;
      created_at: number;
      occasion: string | null;
      look: string | null;
      kind: string | null;
      business_name: string | null;
      business_email: string | null;
      show_email: number | null;
      logo_id: string | null;
    }>();
  if (!row) return null;
  const business = row.kind === "business" && row.business_name;
  return {
    ...(business
      ? {
          branding: {
            businessName: row.business_name!,
            ...(row.show_email && row.business_email ? { businessEmail: row.business_email } : {}),
            ...(row.logo_id ? { logoId: row.logo_id, logoUrl: `/api/logos/${row.logo_id}` } : {}),
          },
        }
      : {}),
    id: row.id,
    recipientName: row.recipient_name,
    ...(row.sender_name ? { senderName: row.sender_name } : {}),
    message: row.message,
    style: isWishStyle(row.style) ? row.style : "warm",
    seed: row.seed,
    createdAt: row.created_at,
    // A business's greeting keeps the film style it chose; every other New Year greeting is the midnight film.
    ...(row.occasion === "newyear" ? { occasion: "newyear" as const, look: business && isFilmStyleLook(row.look) ? row.look : MIDNIGHT_LOOK } : {}),
  };
}

async function createGreeting(request: Request, env: Env): Promise<Response> {
  if (!(await allowed(env.RL_GREETINGS, request))) return error(429, "Too many greetings at once. Wait a minute and try again.");
  let body: unknown;
  try {
    body = await readJson(request);
  } catch {
    return error(400, "Could not read the greeting.");
  }
  const result = validateGreetingInput(body);
  if (!result.ok) return error(400, result.error);
  const { recipientName, senderName, message, style, seed } = result.value;
  let { occasion, look } = result.value;
  const now = Date.now();
  const expiresAt = now + RETENTION_MS;
  // A business greeting: the lead gate's token is checked here, so the gate can't be skipped.
  const rawBranding = (body as Record<string, unknown>).branding;
  let brand: ResolvedBranding | null = null;
  if (rawBranding !== undefined && rawBranding !== null) {
    const resolved = await resolveBranding(env, rawBranding, expiresAt);
    if (!resolved.ok) return error(resolved.status, resolved.error);
    brand = resolved.value;
    // Business greetings are the site's own New Year film.
    occasion = "newyear";
  }
  if (occasion === "newyear") {
    // A business picks one of the film styles in the studio; everyone else gets the midnight film.
    look = brand && isFilmStyleLook(look) ? look : MIDNIGHT_LOOK;
  }
  const id = newId();
  await env.DB.prepare(
    "INSERT INTO greetings (id, recipient_name, sender_name, message, style, seed, created_at, expires_at, occasion, look, kind, lead_id, business_name, business_email, show_email, logo_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
  )
    .bind(
      id,
      recipientName,
      senderName ?? null,
      message,
      style,
      seed,
      now,
      expiresAt,
      occasion ?? "diwali",
      look ?? null,
      brand ? "business" : "personal",
      brand?.leadId ?? null,
      brand?.businessName ?? null,
      brand?.businessEmail ?? null,
      brand?.showEmail ? 1 : 0,
      brand?.logoId ?? null,
    )
    .run();
  const greeting: Greeting = {
    id,
    recipientName,
    ...(senderName ? { senderName } : {}),
    message,
    style,
    seed,
    createdAt: now,
    ...(occasion ? { occasion } : {}),
    ...(look ? { look } : {}),
    ...(brand
      ? {
          branding: {
            businessName: brand.businessName,
            ...(brand.showEmail && brand.businessEmail ? { businessEmail: brand.businessEmail } : {}),
            ...(brand.logoId ? { logoId: brand.logoId, logoUrl: `/api/logos/${brand.logoId}` } : {}),
          },
        }
      : {}),
  };
  return json(greeting, 201);
}

async function reportGreeting(env: Env, id: string): Promise<Response> {
  if (!ID_PATTERN.test(id)) return error(404, "Greeting not found.");
  await env.DB.prepare("UPDATE greetings SET reported_at = ? WHERE id = ? AND reported_at IS NULL").bind(Date.now(), id).run();
  return json({ ok: true });
}

async function trackEvent(request: Request, env: Env): Promise<Response> {
  // Automated browsers (crawlers, the greeting bot's video maker) aren't people using the site.
  if (parseAgent(request.headers.get("user-agent") ?? "").automated) return new Response(null, { status: 204 });
  try {
    const body = (await readJson(request, 256)) as { name?: unknown };
    if (typeof body.name === "string" && EVENTS.has(body.name)) {
      await env.DB.prepare(
        "INSERT INTO event_counts (day, name, count) VALUES (?, ?, 1) ON CONFLICT(day, name) DO UPDATE SET count = count + 1",
      )
        .bind(today(), body.name)
        .run();
    }
  } catch {
    // analytics never fails the client
  }
  return new Response(null, { status: 204 });
}

function escapeAttr(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

class MetaRewriter {
  constructor(private readonly tags: Record<string, string>) {}
  element(element: Element) {
    const key = element.getAttribute("property") ?? element.getAttribute("name");
    if (key && key in this.tags) element.setAttribute("content", this.tags[key]);
  }
}

class TitleRewriter {
  constructor(private readonly title: string) {}
  element(element: Element) {
    element.setInnerContent(this.title);
  }
}

async function greetingPage(request: Request, env: Env, id: string): Promise<Response> {
  const url = new URL(request.url);
  const asset = await env.ASSETS.fetch(new Request(new URL("/", url).toString(), request));
  const greeting = await getGreeting(env, id).catch(() => null);
  if (!greeting) return asset;
  const newYear = greeting.occasion === "newyear";
  const business = greeting.branding?.businessName;
  const title = business
    ? `A New Year greeting from ${business}`
    : newYear
      ? `A New Year greeting for ${greeting.recipientName}`
      : `A Diwali greeting for ${greeting.recipientName}`;
  const line = newYear
    ? "midnight strikes, the sky fills with fireworks and your name lights up."
    : "a kolam drawn and diyas lit for you.";
  const site = newYear ? "New Year 2027" : "Diwali 2026";
  const description = escapeAttr(
    business
      ? `For ${greeting.recipientName}: ${line} Open your ${site} greeting from ${business}.`
      : greeting.senderName
      ? `From ${greeting.senderName}: ${line} Open your ${site} greeting.`
      : `${line[0].toUpperCase()}${line.slice(1)} Open your ${site} greeting.`,
  );
  const image = `${url.origin}/${newYear ? "og.png" : "og-diwali.png"}`;
  const tags: Record<string, string> = {
    "og:title": escapeAttr(title),
    "og:description": description,
    "og:url": `${url.origin}${greetingPath(greeting.id, greeting.branding?.businessName)}`,
    "og:image": image,
    "twitter:title": escapeAttr(title),
    "twitter:description": description,
    "twitter:image": image,
    description,
    "og:site_name": `${site} · Interioring`,
    "theme-color": newYear ? "#080c1c" : "#1c0a06",
  };
  const rewritten = new HTMLRewriter()
    .on("meta", new MetaRewriter(tags))
    .on("title", new TitleRewriter(`${title} · ${site}`))
    .transform(asset);
  const headers = new Headers(rewritten.headers);
  headers.set("cache-control", "no-store");
  headers.set("x-robots-tag", "noindex");
  return new Response(rewritten.body, { status: 200, headers });
}

/**
 * GET /new-year and /new-year/<card>: the same app, with the New Year cards' own
 * title and link preview in place of the Diwali ones (crawlers don't run the page).
 */
const NEW_YEAR_TITLE = "New Year 2027: make a greeting film";
const NEW_YEAR_DESCRIPTION = "Make a New Year greeting for someone: their name, your wish, midnight fireworks. Send it as a link or a WhatsApp video. Free.";

async function newYearPage(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const asset = await env.ASSETS.fetch(new Request(new URL("/", url).toString(), request));
  const image = `${url.origin}/og.png`;
  const tags: Record<string, string> = {
    description: NEW_YEAR_DESCRIPTION,
    "theme-color": "#10131a",
    "og:site_name": "New Year 2027 · Interioring",
    "og:title": NEW_YEAR_TITLE,
    "og:description": NEW_YEAR_DESCRIPTION,
    "og:url": `${url.origin}/new-year`,
    "og:image": image,
    "twitter:title": NEW_YEAR_TITLE,
    "twitter:description": NEW_YEAR_DESCRIPTION,
    "twitter:image": image,
  };
  const rewritten = new HTMLRewriter()
    .on("meta", new MetaRewriter(tags))
    .on("title", new TitleRewriter(`${NEW_YEAR_TITLE} · Interioring`))
    .transform(asset);
  return new Response(rewritten.body, { status: 200, headers: new Headers(rewritten.headers) });
}

const videoGone = () =>
  new Response("This greeting is no longer available.", {
    status: 404,
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  });

/**
 * GET /v/<id>.mp4: the greeting's video, streamed from R2 with byte ranges so
 * phones can seek. It follows the greeting: once that expires or is reported,
 * the link stops working too. `?download` asks the browser to save it.
 */
async function serveVideo(request: Request, env: Env, id: string): Promise<Response> {
  if (!env.VIDEOS) return videoGone();
  const greeting = await getGreeting(env, id);
  if (!greeting) return videoGone();
  const key = `${id}.mp4`;
  const filename = videoFilename(greeting.recipientName, greeting.occasion, greeting.branding?.businessName);
  const headers = new Headers({
    "content-type": "video/mp4",
    "accept-ranges": "bytes",
    "cache-control": "public, max-age=3600",
    "x-robots-tag": "noindex",
    "content-disposition": `${new URL(request.url).searchParams.has("download") ? "attachment" : "inline"}; filename="${filename}"`,
  });
  if (request.method === "HEAD") {
    const head = await env.VIDEOS.head(key);
    if (!head) return videoGone();
    headers.set("etag", head.httpEtag);
    headers.set("content-length", String(head.size));
    return new Response(null, { headers });
  }
  let object: R2Object | R2ObjectBody | null;
  try {
    object = await env.VIDEOS.get(key, { range: request.headers, onlyIf: request.headers });
  } catch {
    const head = await env.VIDEOS.head(key);
    return new Response(null, { status: 416, headers: { "content-range": `bytes */${head?.size ?? 0}` } });
  }
  if (!object) return videoGone();
  headers.set("etag", object.httpEtag);
  if (!("body" in object)) return new Response(null, { status: request.headers.has("if-none-match") ? 304 : 412, headers });
  const range = request.headers.has("range") ? object.range : undefined;
  if (range) {
    const size = object.size;
    const start = "suffix" in range && range.suffix !== undefined ? size - range.suffix : (range as { offset?: number }).offset ?? 0;
    const length = "length" in range && range.length !== undefined ? range.length : size - start;
    headers.set("content-range", `bytes ${start}-${start + length - 1}/${size}`);
    headers.set("content-length", String(length));
    return new Response(object.body, { status: 206, headers });
  }
  headers.set("content-length", String(object.size));
  return new Response(object.body, { headers });
}

/**
 * Sites on other origins that use this API: the copy of the site on GitHub Pages (the user's
 * request, 10 Dec 2026), whose pages are static and call the API here. Only /api/*. The API
 * sets and reads no cookies, so allowing an origin lets its pages do only what any client can.
 */
export const CORS_ORIGINS: ReadonlySet<string> = new Set(["https://satya-sathvik.github.io"]);

const PREFLIGHT = {
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type, x-lead-token, authorization",
  "access-control-max-age": "86400",
};

/** The API answers an allowed origin's pages (CORS); every other path is the site's own. */
async function withCors(request: Request, env: Env, route: (request: Request, env: Env) => Promise<Response>): Promise<Response> {
  if (!new URL(request.url).pathname.startsWith("/api/")) return route(request, env);
  const origin = request.headers.get("origin");
  const allowed = origin !== null && CORS_ORIGINS.has(origin);
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: allowed ? { ...PREFLIGHT, "access-control-allow-origin": origin, vary: "Origin" } : { vary: "Origin" } });
  }
  const res = await route(request, env);
  // A copy whose headers can change (a fetched or cached response's can't).
  const out = new Response(res.body, res);
  // The answer differs by origin, so no cache may hand one origin's copy to another (the logos are cached).
  out.headers.append("vary", "Origin");
  if (allowed) out.headers.set("access-control-allow-origin", origin);
  return out;
}

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    return withCors(request, env, route);
  },
} satisfies ExportedHandler<Env>;

async function route(request: Request, env: Env): Promise<Response> {
  {
    const url = new URL(request.url);
    const { pathname } = url;
    const method = request.method;

    try {
      if (pathname === "/api/health") return json({ ok: true });
      if (pathname === "/api/greetings" && method === "POST") return await createGreeting(request, env);
      const match = pathname.match(/^\/api\/greetings\/([^/]+)(\/report)?$/);
      if (match) {
        const [, id, report] = match;
        if (report && method === "POST") return await reportGreeting(env, id);
        if (!report && method === "GET") {
          const greeting = await getGreeting(env, id);
          return greeting ? json(greeting) : error(404, "This greeting is no longer available.");
        }
        return error(405, "Method not allowed.");
      }
      if (pathname === "/api/events" && method === "POST") return await trackEvent(request, env);
      if (pathname === "/api/visit" && method === "POST") {
        // Never fails the page: a dropped visit is better than an error.
        if (await allowed(env.RL_VISITS, request)) await recordVisit(request, env).catch(() => undefined);
        return new Response(null, { status: 204 });
      }
      if (pathname === "/api/feedback" && method === "POST") {
        if (!(await allowed(env.RL_FEEDBACK, request))) return error(429, "Thanks! Please wait a minute before sending more.");
        const problem = await saveFeedback(request, env);
        return problem ? error(400, problem) : json({ ok: true });
      }
      if (pathname === "/api/stats" && method === "GET") {
        const auth = await authorised(request, env);
        if (auth === "unset") return error(503, "STATS_KEY isn't set.");
        if (auth === "denied") return error(401, "Wrong key.");
        return json(await stats(env, Number(url.searchParams.get("days") ?? 30)));
      }
      // Business-branded greetings (worker/business.ts).
      if (pathname === "/api/business-leads" && method === "POST") return await createLead(request, env);
      if (pathname === "/api/logos" && method === "POST") return await uploadLogo(request, env);
      const logo = pathname.match(/^\/api\/logos\/([^/]+)$/);
      if (logo && method === "GET") return await serveLogo(env, logo[1]);
      if (pathname === "/api/team/leads" && method === "GET") {
        const auth = await teamAuthorised(request, env);
        if (auth === "unset") return error(503, "The team key isn't set on the server.");
        if (auth === "denied") return error(401, "That team key isn't right.");
        return await listLeads(request, env);
      }
      if (pathname.startsWith("/api/")) return error(404, "Not found.");

      if (pathname === "/stats" && method === "GET") {
        return new Response(statsPage, {
          headers: {
            "content-type": "text/html; charset=utf-8",
            "cache-control": "no-store",
            "x-robots-tag": "noindex",
            "x-frame-options": "DENY",
            "referrer-policy": "no-referrer",
          },
        });
      }

      const clip = pathname.match(/^\/v\/([A-Za-z0-9]{12})\.mp4$/);
      if (clip && (method === "GET" || method === "HEAD")) return await serveVideo(request, env, clip[1]);
      if (pathname.startsWith("/v/")) return videoGone();

      // A business's greeting has its name after the id (/g/<id>/apex-studio); only the id matters.
      const page = pathname.match(/^\/g\/([^/]+)(?:\/[^/]*)?\/?$/);
      if (page && method === "GET") return await greetingPage(request, env, page[1]);
      if (/^\/new-year(\/[^/.]*)?\/?$/.test(pathname) && method === "GET") return await newYearPage(request, env);
      return env.ASSETS.fetch(request);
    } catch (err) {
      console.error("request failed", pathname, err instanceof Error ? err.message : "unknown");
      if (pathname.startsWith("/api/")) return error(500, "Something went wrong on our side. Please try again.");
      return env.ASSETS.fetch(request);
    }
  }
}
