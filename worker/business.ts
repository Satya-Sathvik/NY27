// Business-branded greetings on the Worker (the user's request, 7 Dec 2026):
//   POST /api/business-leads   the lead gate: a business's name, email and phone → a secret token
//   POST /api/logos            a normalised logo (PNG/WebP), for a lead holding a token
//   GET  /api/logos/<id>       the logo, same-origin so the canvas and the MP4 are never tainted
//   GET  /api/team/leads       every lead and the greetings made for it (JSON, or ?format=csv), team key only
// Greeting creation (index.ts) calls resolveBranding: no valid token, no business greeting.
import { BUSINESS_LIMITS, logoMime, validateBrandingInput, validateLeadInput } from "../shared/business.ts";
import { greetingPath } from "../shared/greeting.ts";
import { keyMatches } from "./analytics.ts";
import { RETENTION_MS, allowed, error, json, newId, newSecret, readJson, sha256Hex, type RateLimiter } from "./http.ts";

interface Env {
  DB: D1Database;
  RL_GREETINGS?: RateLimiter;
  RL_FEEDBACK?: RateLimiter;
  STATS_KEY?: string;
  TEAM_KEY?: string;
}

/**
 * The team's key: TEAM_KEY if it is set, else STATS_KEY. Whoever reads /stats (which
 * already lists feedback contacts) also handles leads, so one key is enough until the
 * team wants its own.
 */
export async function teamAuthorised(request: Request, env: Env): Promise<"ok" | "unset" | "denied"> {
  const key = env.TEAM_KEY || env.STATS_KEY;
  if (!key) return "unset";
  const given = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  return given && (await keyMatches(given, key)) ? "ok" : "denied";
}

const TOKEN = /^[A-Za-z0-9_-]{20,100}$/;

async function leadForToken(env: Env, token: string): Promise<{ id: string; business_name: string } | null> {
  if (!TOKEN.test(token)) return null;
  return env.DB.prepare("SELECT id, business_name FROM business_leads WHERE token_hash = ?")
    .bind(await sha256Hex(token))
    .first<{ id: string; business_name: string }>();
}

/** POST /api/business-leads. With the team key, email and phone may be left out. */
export async function createLead(request: Request, env: Env): Promise<Response> {
  let team = false;
  if (request.headers.has("authorization")) {
    const auth = await teamAuthorised(request, env);
    if (auth === "unset") return error(503, "The team key isn't set on the server.");
    if (auth === "denied") return error(401, "That team key isn't right.");
    team = true;
  } else if (!(await allowed(env.RL_FEEDBACK, request, "lead"))) {
    return error(429, "Too many at once. Wait a minute and try again.");
  }
  let body: unknown;
  try {
    body = await readJson(request, 2048);
  } catch {
    return error(400, "We couldn't read your details.");
  }
  const result = validateLeadInput(body, { team });
  if (!result.ok) return json({ error: result.error, field: result.field }, 400);
  const { businessName, email, phone, sourceGreetingId } = result.value;
  const id = newId();
  const token = newSecret();
  await env.DB.prepare(
    "INSERT INTO business_leads (id, token_hash, business_name, email, phone, source, source_greeting_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
  )
    .bind(id, await sha256Hex(token), businessName, email ?? null, phone ?? null, team ? "team" : "public", sourceGreetingId ?? null, Date.now())
    .run();
  return json({ leadId: id, token, businessName, ...(email ? { email } : {}), ...(phone ? { phone } : {}) }, 201);
}

/** POST /api/logos: the image bytes in the body, the lead's token in X-Lead-Token. */
export async function uploadLogo(request: Request, env: Env): Promise<Response> {
  const lead = await leadForToken(env, request.headers.get("x-lead-token") ?? "");
  if (!lead) return error(401, "Tell us about your business first.");
  if (!(await allowed(env.RL_GREETINGS, request, "logo"))) return error(429, "Too many uploads at once. Wait a minute and try again.");
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > BUSINESS_LIMITS.logoBytesMax) return error(413, "That logo is too large. Try a smaller file.");
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.length > BUSINESS_LIMITS.logoBytesMax) return error(413, "That logo is too large. Try a smaller file.");
  const mime = logoMime(bytes);
  if (!mime) return error(415, "We couldn't read that logo. Try a PNG, JPG, WebP or SVG.");
  const id = newId();
  const now = Date.now();
  await env.DB.prepare("INSERT INTO logos (id, lead_id, mime, data, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(id, lead.id, mime, bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), now, now + RETENTION_MS)
    .run();
  return json({ logoId: id, logoUrl: `/api/logos/${id}` }, 201);
}

/** GET /api/logos/<id>: only ever an image we checked on the way in, and never anything a browser could run. */
export async function serveLogo(env: Env, id: string): Promise<Response> {
  const gone = () => new Response("Not found.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  if (!/^[A-Za-z0-9]{12}$/.test(id)) return gone();
  const row = await env.DB.prepare("SELECT mime, data FROM logos WHERE id = ? AND expires_at > ?")
    .bind(id, Date.now())
    .first<{ mime: string; data: ArrayBuffer | number[] }>();
  if (!row) return gone();
  const bytes = row.data instanceof ArrayBuffer ? new Uint8Array(row.data) : Uint8Array.from(row.data);
  const mime = logoMime(bytes);
  if (!mime) return gone();
  return new Response(bytes, {
    headers: {
      "content-type": mime,
      "content-length": String(bytes.length),
      // The id names these bytes for good: a new logo is a new id.
      "cache-control": "public, max-age=86400, immutable",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'",
      "cross-origin-resource-policy": "same-origin",
      "x-robots-tag": "noindex",
    },
  });
}

export interface ResolvedBranding {
  leadId: string;
  businessName: string;
  businessEmail: string | null;
  showEmail: boolean;
  logoId: string | null;
}

/**
 * A business greeting's branding, checked: the token must belong to a lead, and the
 * logo must still be on file. The logo then lives as long as this greeting.
 */
export async function resolveBranding(
  env: Env,
  raw: unknown,
  expiresAt: number,
): Promise<{ ok: true; value: ResolvedBranding } | { ok: false; status: number; error: string }> {
  const result = validateBrandingInput(raw);
  if (!result.ok) return { ok: false, status: 400, error: result.error };
  const { leadToken, businessName, businessEmail, showEmail, logoId } = result.value;
  const lead = await leadForToken(env, leadToken);
  if (!lead) return { ok: false, status: 403, error: "Tell us about your business first." };
  if (logoId) {
    const updated = await env.DB.prepare("UPDATE logos SET expires_at = MAX(expires_at, ?) WHERE id = ? AND expires_at > ?")
      .bind(expiresAt, logoId, Date.now())
      .run();
    if (!updated.meta.changes) return { ok: false, status: 400, error: "That logo has expired. Upload it again." };
  }
  return { ok: true, value: { leadId: lead.id, businessName, businessEmail: businessEmail ?? null, showEmail, logoId: logoId ?? null } };
}

interface LeadRow {
  id: string;
  business_name: string;
  email: string | null;
  phone: string | null;
  source: string;
  source_greeting_id: string | null;
  created_at: number;
}

interface LeadGreetingRow {
  id: string;
  lead_id: string;
  recipient_name: string;
  business_name: string | null;
  created_at: number;
  expires_at: number;
  reported_at: number | null;
}

const csvCell = (v: unknown) => {
  const s = v === null || v === undefined ? "" : String(v);
  // Quote everything, and keep a cell from being read as a spreadsheet formula.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
};

/** GET /api/team/leads: every lead, newest first, with the greetings made under it. */
export async function listLeads(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const [leads, greetings] = await Promise.all([
    env.DB.prepare("SELECT id, business_name, email, phone, source, source_greeting_id, created_at FROM business_leads ORDER BY created_at DESC LIMIT 5000").all<LeadRow>(),
    env.DB.prepare("SELECT id, lead_id, recipient_name, business_name, created_at, expires_at, reported_at FROM greetings WHERE lead_id IS NOT NULL ORDER BY created_at DESC LIMIT 20000").all<LeadGreetingRow>(),
  ]);
  const byLead = new Map<string, LeadGreetingRow[]>();
  for (const g of greetings.results) byLead.set(g.lead_id, [...(byLead.get(g.lead_id) ?? []), g]);
  const now = Date.now();
  const rows = leads.results.map((l) => ({
    id: l.id,
    businessName: l.business_name,
    email: l.email ?? "",
    phone: l.phone ?? "",
    source: l.source,
    sourceGreetingId: l.source_greeting_id ?? "",
    createdAt: l.created_at,
    greetings: (byLead.get(l.id) ?? []).map((g) => ({
      id: g.id,
      recipientName: g.recipient_name,
      createdAt: g.created_at,
      live: !g.reported_at && g.expires_at > now,
      url: `${url.origin}${greetingPath(g.id, g.business_name ?? undefined)}`,
    })),
  }));
  if (url.searchParams.get("format") === "csv") {
    const header = ["created_at", "business_name", "email", "phone", "source", "source_greeting", "greetings"];
    const lines = rows.map((r) =>
      [
        new Date(r.createdAt).toISOString(),
        r.businessName,
        r.email,
        r.phone,
        r.source,
        r.sourceGreetingId ? `${url.origin}/g/${r.sourceGreetingId}` : "",
        r.greetings.map((g) => g.url).join(" "),
      ]
        .map(csvCell)
        .join(","),
    );
    return new Response([header.map(csvCell).join(","), ...lines].join("\r\n") + "\r\n", {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="business-leads-${new Date().toISOString().slice(0, 10)}.csv"`,
        "cache-control": "no-store",
      },
    });
  }
  return json({ leads: rows });
}
