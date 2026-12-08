// Small helpers every Worker route uses: JSON replies, rate limits, ids.

export interface RateLimiter {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

export function json(data: unknown, status = 200, extra: HeadersInit = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra },
  });
}

export function error(status: number, message: string): Response {
  return json({ error: message }, status);
}

function clientKey(request: Request): string {
  return request.headers.get("cf-connecting-ip") ?? "anon";
}

/** One limiter can count several things apart: `scope` keeps their counts separate. */
export async function allowed(limiter: RateLimiter | undefined, request: Request, scope = ""): Promise<boolean> {
  if (!limiter) return true;
  try {
    const { success } = await limiter.limit({ key: `${scope}${scope ? ":" : ""}${clientKey(request)}` });
    return success;
  } catch {
    return true;
  }
}

export async function readJson(request: Request, maxBytes = 4096): Promise<unknown> {
  const text = await request.text();
  if (text.length > maxBytes) throw new Error("too large");
  return JSON.parse(text);
}

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
export function newId(): string {
  // 12 base62 chars via rejection sampling: ~71 bits of randomness, unguessable.
  let out = "";
  while (out.length < 12) {
    for (const b of crypto.getRandomValues(new Uint8Array(16))) {
      if (b < 248 && out.length < 12) out += ALPHABET[b % 62];
    }
  }
  return out;
}

/** A secret for the browser to hold: 256 random bits, base64url. */
export function newSecret(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export const RETENTION_MS = 45 * 24 * 60 * 60 * 1000; // greetings (and the logos they show) live 45 days
