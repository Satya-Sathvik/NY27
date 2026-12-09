-- Rate-limit counters for the Vercel deploy (vercel/adapters.ts). Cloudflare uses its own
-- rate-limit bindings and never touches this table. One row per limiter and client, reset
-- when its window passes; old rows are swept now and then.
CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT PRIMARY KEY,
  expires_at INTEGER NOT NULL,
  count INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS rate_limits_expires ON rate_limits (expires_at);
