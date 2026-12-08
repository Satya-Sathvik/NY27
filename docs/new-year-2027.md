# New Year 2027 greeting films

Since 7 Dec 2026 the whole site is New Year, and it has two New Year films:

- **The Midnight film, at `/`** (the site's main maker, "Ring in 2027"). This is the look `sky:midnight`.
  - A starfield, and a clockwork mandala whose hour bead lights twelve jewels up to midnight, when 2026 rolls over to 2027.
  - A chime ring, then a choreography of seeded fireworks with drag, gravity and crackle, plus confetti and champagne bubbles.
  - The name blooms in gold, the wish follows, and "Happy New Year 2027" closes it.
  - Code is in `src/midnight/` (`renderer.ts`, `timeline.ts`, `score.ts`, `film.ts`); the kit is `midnightKit` in `src/lib/occasion.ts`; tests are in `tests/midnight.test.ts`.
  - The bulk WhatsApp tools make this film.
  - Its link preview is `public/og.png` (`node scripts/og-image.mjs`).
- **The room films, at `/new-year`** (4 Dec 2026), described below.

Both are stored as `occasion = "newyear"`; the `look` tells them apart (`isMidnightLook` in `shared/greeting.ts`).

The rest of this page is about the room films.

A second occasion on the same site, built on the Diwali flow. A sender opens `/new-year`, types a name, a wish and (optionally) who it is from, picks a room and a mood, and gets a 14-second film: the room at the end of the old year's last night, the new year's light coming in, then "Happy New Year 2027", the name, the wish and the sign-off. It is shared exactly like the Diwali greeting: a link (`/g/:id`) and a 9:16 MP4 with music for WhatsApp Status or Instagram Stories.

## How it fits together

- **One greetings table, two occasions.** `greetings.occasion` is `diwali` (the default) or `newyear`; `greetings.look` holds a New Year film's scene as `<room>:<light>`, for example `japandi:dream` (`migrations/0006_occasion.sql`). `shared/greeting.ts` validates both; anything else is stored as a Diwali greeting, so old links and the bot are unaffected.
- **A film is a plug-in.** `src/greeting/film.ts` defines `Film` (renderer factory, score, timings, fonts). `SceneCanvas`, the MP4 exporter and `MusicPlayer` take a `Film`; `diwaliFilm` is the default. `src/newyear/film/index.ts` exports `newYearFilm`.
- **The greeting page is shared.** `src/lib/occasion.ts` defines `OccasionKit`: the film plus the occasion's words, maker path and drafts. `GreetingPage` asks `kitFor(greeting)`; the New Year kit (`src/newyear/film/kit.ts`) is a separate chunk, fetched only when a New Year greeting or `/new-year` is opened.
- **The New Year renderer** (`src/newyear/film/renderer.ts`) follows the Diwali renderer's rule: `draw(t)` is a pure function of the greeting and the time, particles are seeded and scheduled by index, and the page, the replay and the video are the same frames. Its timeline is the `T` table at the top of the file; `src/newyear/film/score.ts` is keyed to the same times.
- **The rooms** are the ten procedural scenes in `src/newyear/templates/`, drawn wordless by `drawCard` and relit every frame from a `Light` (`src/newyear/light.ts`). The five lights live in `src/newyear/wishes.ts`; the sender-facing moods and curated wishes are in `shared/newYearWishes.ts`.
- **The maker page** is `src/newyear/film/Create.tsx`. It reuses the shared buttons and fields; `html.ny-night` (`src/newyear/film/film.css`) swaps the Diwali colour tokens for a night palette while a New Year page is on screen, and is removed on leaving.
- **Link previews.** The Worker rewrites the title and Open Graph tags for `/new-year` and for New Year greetings, pointing at `public/og-newyear.png` (regenerate with `node scripts/og-newyear.mjs [baseUrl]`).

## Adding things

- **A room:** write a `TemplateDef` beside the others in `src/newyear/templates/` and list it in `index.ts`. It appears in the picker and plays in the film; nothing else changes. Give it a `legibility()` list so the contrast tests cover it.
- **A mood:** add a light to `src/newyear/wishes.ts` and a matching entry (label and wishes) in `shared/newYearWishes.ts`. A unit test checks the two lists agree.
- **Another occasion:** add its name to `OCCASIONS` in `shared/greeting.ts`, write a `Film` and an `OccasionKit`, add its branch to `kitFor`, and route its maker page in `src/App.tsx`.

## Decisions and limits

- The film is 14 s, the same as Diwali, so the greeting page's timings (`SHOW_ACTIONS_AT`, `SKIP_TO`) serve both.
- The room is drawn at no more than 640 px wide while the light is moving and redrawn sharp once it rests; this keeps phones and the export fast (about 12 s to make the MP4 on the development laptop, against about 40 s for Diwali).
- The exported video ends with "Make a video like this for your family, friends or customers / Free at diwali2026.interioring.com/new-year"; the page version does not draw that line.
- No logo upload: a greeting stores only names, the wish and the look, as for Diwali. A studio signs with its name in "From".
- `scripts/greeting-bot.mjs` and the send desk still make Diwali greetings only.
- The still-card pages built first (a card designer with logo, contact details and PNG/JPEG export) were removed when the brief changed to a video. `src/newyear/model.ts`, `render/brand.ts` and `logo.ts` remain because the room templates are written against them.
