// The Vercel Function behind /api/*, /g/*, /v/*, /stats and /new-year (see scripts/vercel-build.mjs):
// the same worker/index.ts the Cloudflare deploy runs, given Vercel's equivalents by adapters.ts.
import { createClient } from "@libsql/client/web";
import { BlobNotFoundError, get, head } from "@vercel/blob";
import worker from "../worker/index.ts";
import { adaptRequest, installHTMLRewriter, makeEnv, type BlobApi } from "./adapters.ts";

declare const process: { env: Record<string, string | undefined> };
/** dist/client/index.html, inlined by scripts/vercel-build.mjs. */
declare const __INDEX_HTML__: string;

installHTMLRewriter();

// Videos live in a private Blob store (scripts/greeting-bot.mjs uploads them as videos/<id>.mp4).
const blobs: BlobApi = {
  async head(pathname) {
    try {
      const info = await head(pathname);
      return { size: info.size, etag: `"${info.uploadedAt.getTime().toString(36)}-${info.size.toString(36)}"` };
    } catch (err) {
      if (err instanceof BlobNotFoundError) return null;
      throw err;
    }
  },
  async read(pathname, range) {
    try {
      const got = await get(pathname, { access: "private", ...(range ? { headers: { range } } : {}) });
      if (!got || !got.stream) return null;
      return new Response(got.stream, { status: got.headers.get("content-range") ? 206 : 200, headers: got.headers });
    } catch (err) {
      if (err instanceof BlobNotFoundError) return null;
      // A range past the end: serveVideo answers 416.
      if (/416|range/i.test(err instanceof Error ? err.message : "")) return new Response(null, { status: 416 });
      throw err;
    }
  },
};

let env: ReturnType<typeof makeEnv> | null = null;

export default async function handler(request: Request): Promise<Response> {
  if (!env) {
    const url = process.env.TURSO_DATABASE_URL;
    if (!url) return new Response("TURSO_DATABASE_URL isn't set on this Vercel project.", { status: 503 });
    env = makeEnv({
      client: createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN }),
      indexHtml: __INDEX_HTML__,
      ...(process.env.BLOB_READ_WRITE_TOKEN ? { blobs } : {}),
      vars: process.env,
    });
  }
  return worker.fetch(adaptRequest(request), env);
}
