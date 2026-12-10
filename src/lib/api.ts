import type { Greeting, GreetingInput } from "../../shared/greeting.ts";
import type { LeadField, LeadInput } from "../../shared/business.ts";

/**
 * Where the API is: the page's own origin, unless the build says otherwise (VITE_API_BASE: the
 * GitHub Pages copy is static and calls the backend on Vercel, which allows it with CORS).
 */
export const API_BASE: string = (import.meta.env.VITE_API_BASE ?? "").replace(/\/$/, "");

/** An API path ("/api/greetings") as a URL to fetch. */
export function apiUrl(path: string): string {
  return API_BASE + path;
}

/** The API hands out logo paths (/api/logos/<id>); on another origin they need the API's address. */
function withLogoUrl<T extends { logoUrl?: string }>(value: T): T {
  return value.logoUrl?.startsWith("/") ? { ...value, logoUrl: apiUrl(value.logoUrl) } : value;
}

function withBranding(g: Greeting): Greeting {
  return g.branding ? { ...g, branding: withLogoUrl(g.branding) } : g;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    /** Which field the server objected to, when it said. */
    readonly field?: string,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit, timeoutMs = 12000): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(apiUrl(path), {
      ...init,
      signal: ctrl.signal,
      headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
    });
    const body = (await res.json().catch(() => ({}))) as { error?: string; field?: string };
    if (!res.ok) throw new ApiError(body.error ?? "Something went wrong.", res.status, body.field);
    return body as T;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError("We couldn't reach the server. Check your connection and try again.", 0);
  } finally {
    clearTimeout(timer);
  }
}

export function createGreeting(input: GreetingInput): Promise<Greeting> {
  return request<Greeting>("/api/greetings", { method: "POST", body: JSON.stringify(input) }).then(withBranding);
}

export function fetchGreeting(id: string): Promise<Greeting> {
  return request<Greeting>(`/api/greetings/${encodeURIComponent(id)}`).then(withBranding);
}

export function reportGreeting(id: string): Promise<{ ok: boolean }> {
  return request(`/api/greetings/${encodeURIComponent(id)}/report`, { method: "POST", body: "{}" });
}

export interface FeedbackInput {
  message: string;
  name?: string;
  business?: string;
  contact?: string;
  role: "sender" | "recipient";
  sender?: string;
}

export function sendFeedback(input: FeedbackInput): Promise<{ ok: boolean }> {
  return request("/api/feedback", { method: "POST", body: JSON.stringify(input) });
}

// ——— Business-branded greetings ———

export interface Lead {
  leadId: string;
  token: string;
  businessName: string;
  email?: string;
  phone?: string;
}

/** The lead gate. With a team key, email and phone may be left out. */
export function createLead(input: LeadInput, teamKey?: string): Promise<Lead> {
  return request<Lead>("/api/business-leads", {
    method: "POST",
    body: JSON.stringify(input),
    ...(teamKey ? { headers: { authorization: `Bearer ${teamKey}` } } : {}),
  });
}

export type { LeadField };

/** Upload a logo already normalised in the browser (src/lib/logoFile.ts). */
export function uploadLogo(blob: Blob, token: string): Promise<{ logoId: string; logoUrl: string }> {
  return request<{ logoId: string; logoUrl: string }>("/api/logos", { method: "POST", body: blob, headers: { "content-type": blob.type, "x-lead-token": token } }, 30000).then(withLogoUrl);
}

export interface TeamLead {
  id: string;
  businessName: string;
  email: string;
  phone: string;
  source: string;
  sourceGreetingId: string;
  createdAt: number;
  greetings: Array<{ id: string; recipientName: string; createdAt: number; live: boolean; url: string }>;
}

export function fetchLeads(teamKey: string): Promise<{ leads: TeamLead[] }> {
  return request("/api/team/leads", { headers: { authorization: `Bearer ${teamKey}` } }, 20000);
}

/** The leads as a CSV file, for the team's spreadsheet. */
export async function fetchLeadsCsv(teamKey: string): Promise<Blob> {
  const res = await fetch(apiUrl("/api/team/leads?format=csv"), { headers: { authorization: `Bearer ${teamKey}` } });
  if (!res.ok) throw new ApiError(res.status === 401 ? "That team key isn't right." : "We couldn't get the leads.", res.status);
  return res.blob();
}
