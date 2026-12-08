-- Business-branded greetings (the user's request, 7 Dec 2026).
-- A business leaves its name, email and phone (the lead gate), then makes a New Year
-- film with its logo. The team can also make one on a business's behalf (source 'team',
-- where email and phone may be empty).
CREATE TABLE business_leads (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,   -- SHA-256 of the secret the browser keeps; the secret itself is never stored
  business_name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  source TEXT NOT NULL DEFAULT 'public',  -- public | team
  source_greeting_id TEXT,           -- the outreach greeting that brought them, if any
  created_at INTEGER NOT NULL
);

CREATE INDEX business_leads_created_at ON business_leads (created_at);

-- Logos, normalised in the browser to a PNG or WebP of at most 512 px a side (600 KB at most).
-- Served same-origin from /api/logos/<id>, so drawing one never taints the canvas.
-- A logo lives as long as the latest greeting that shows it.
CREATE TABLE logos (
  id TEXT PRIMARY KEY,
  lead_id TEXT NOT NULL,
  mime TEXT NOT NULL,
  data BLOB NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE INDEX logos_expires_at ON logos (expires_at);

-- A greeting is 'personal' or 'business'. A business greeting carries its branding.
ALTER TABLE greetings ADD COLUMN kind TEXT NOT NULL DEFAULT 'personal';
ALTER TABLE greetings ADD COLUMN lead_id TEXT;
ALTER TABLE greetings ADD COLUMN business_name TEXT;
ALTER TABLE greetings ADD COLUMN business_email TEXT;
ALTER TABLE greetings ADD COLUMN show_email INTEGER NOT NULL DEFAULT 0;
ALTER TABLE greetings ADD COLUMN logo_id TEXT;

CREATE INDEX greetings_lead_id ON greetings (lead_id);
