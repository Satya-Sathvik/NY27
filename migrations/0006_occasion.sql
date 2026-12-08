-- New Year 2027 greetings share the greetings table with Diwali.
-- occasion: which film plays ('diwali' for every greeting made before this).
-- look: New Year only, "<room>:<light>", the scene the sender chose.
ALTER TABLE greetings ADD COLUMN occasion TEXT NOT NULL DEFAULT 'diwali';
ALTER TABLE greetings ADD COLUMN look TEXT;
