#!/usr/bin/env node
// The Vercel deploy's database (Turso, libSQL): the same SQLite schema as Cloudflare's D1.
//
//   node scripts/vercel-db.mjs migrate                 apply migrations/ that haven't run yet
//   node scripts/vercel-db.mjs import d1-dump.sql      load rows exported from Cloudflare D1:
//       npx wrangler d1 export diwali2026 --remote --no-schema --output d1-dump.sql
//
// Reads TURSO_DATABASE_URL and TURSO_AUTH_TOKEN from the environment, or from .env.local
// (written by `npx vercel env pull`) or .env.vercel. A file: URL works too, for a local test.
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@libsql/client";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
for (const envFile of [join(ROOT, ".env.local"), join(ROOT, ".env.vercel")]) {
  if (!existsSync(envFile)) continue;
  for (const line of readFileSync(envFile, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*"?(.*?)"?\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}
const url = process.env.TURSO_DATABASE_URL;
if (!url) {
  console.error("Set TURSO_DATABASE_URL (and TURSO_AUTH_TOKEN), or run: npx vercel env pull");
  process.exit(1);
}
const db = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
const [command, file] = process.argv.slice(2);

if (command === "migrate") {
  await db.execute("CREATE TABLE IF NOT EXISTS _migrations (name TEXT PRIMARY KEY, applied_at INTEGER NOT NULL)");
  const done = new Set((await db.execute("SELECT name FROM _migrations")).rows.map((r) => String(r.name)));
  const files = readdirSync(join(ROOT, "migrations")).filter((f) => f.endsWith(".sql")).sort();
  let applied = 0;
  for (const name of files) {
    if (done.has(name)) continue;
    await db.executeMultiple(readFileSync(join(ROOT, "migrations", name), "utf8"));
    await db.execute({ sql: "INSERT INTO _migrations (name, applied_at) VALUES (?, ?)", args: [name, Date.now()] });
    console.log(`applied ${name}`);
    applied++;
  }
  console.log(applied ? `${applied} migration(s) applied.` : "The database is up to date.");
} else if (command === "import" && file) {
  // D1's export: INSERT statements, plus PRAGMA lines and its own migration table, which aren't ours to copy.
  const sql = readFileSync(resolve(file), "utf8")
    .split(/\r?\n/)
    .filter((line) => !/^\s*PRAGMA\b/i.test(line) && !/\bd1_migrations\b|\b_cf_KV\b|\bsqlite_sequence\b/.test(line))
    .join("\n");
  await db.executeMultiple(`BEGIN;\n${sql}\nCOMMIT;`);
  for (const table of ["greetings", "business_leads", "logos", "visits", "event_counts", "feedback"]) {
    const n = (await db.execute(`SELECT COUNT(*) AS n FROM ${table}`).catch(() => ({ rows: [{ n: "?" }] }))).rows[0].n;
    console.log(`${table}: ${n} rows`);
  }
} else {
  console.error("Usage: node scripts/vercel-db.mjs migrate | import <d1-dump.sql>");
  process.exit(1);
}
db.close();
