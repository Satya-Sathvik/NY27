---
version: 1
slug: "src-newyear-newyear-tsx"
primary_target: "src/newyear/NewYear.tsx"
related_targets: ["src/newyear/render/card.ts", "src/newyear/templates/index.ts", "src/newyear/newyear.css"]
---

# Surface: New Year 2027 card maker for design studios (`/new-year`)

Scope: `/new-year` (the set of ten cards) and `/new-year/<template>` (the desk where one card is finished), plus the card renderer that draws the preview, the thumbnails and the exported image. Visitor mode: **Operate** for the page, since the visitor came to finish a card. The cards themselves are the work on show.

Audience and job: a principal or marketing lead at an interior design studio or architecture practice in India, in the last week of December, at a desk or on a phone between site visits. They want a New Year card for the client list that looks like the studio made it, finished in about a minute, to send on WhatsApp, post on Instagram or attach to an email.

Proof and content: the cards carry the studio's own name, logo and contact details. There are no testimonials or usage numbers to show, and none are invented.

Constraints:
- The studio's details are drawn onto the card in the browser and never sent to the server. Nothing about a card is stored.
- No stock photography. A studio's card must not show someone else's interior as if it were theirs, so every scene is drawn from light, shadow, material and line.
- No runtime AI. Wishes are curated.
- The Diwali site (`/`, `/g/:id`) keeps working unchanged.

What would make a polished result feel wrong (from the brief): a template grid that reads like a generic card-maker; gradients, glow and glass; ten recolours of one layout; branding that reads as an advert.

Unresolved: the launcher was unavailable, so `concept-seed` did not run and no decision page was shown. The user asked for the build to proceed without stopping. Assumptions are listed in `docs/new-year-2027.md`.

## Direction contract

THESIS: A new year is new light in the same room. The studio picks a room, sets the light with its wish, and signs it. It refuses the card-maker dashboard (a sidebar form beside a grid of rounded template tiles) and the black-and-gold "luxury" skin.

OWN-WORLD:
- Ten rooms drawn only from what a designer works with: planes, openings, cast light, shadow, stone, timber, plaster, lattice and drafting line. No furniture clip-art, no photographs.
- Five wishes are five lights across one day: first light, open sky, golden afternoon, lamplight, blue hour. Each is a set of numbers (key colour, shade colour, angle, softness), so every room can be relit and the change can be animated.
- The page takes the same light: its ground, ink and one accent are computed from the chosen wish.
- Anek Latin (Interioring's face) sets the interface. Each card has its own face, chosen as an object from that room's world.
- Controls are the standard ones: text fields, a radio list, tabs, buttons. Prints have square corners.

STORY: The visitor sees ten cards already carrying a studio name. They type their own name and all ten change. They choose a wish and the light crosses every room. They open one, add a logo and contact details, and download it for WhatsApp, Instagram or email.

FIRST VIEWPORT: Desktop 1440×900: a one-line statement of what this is at the top left, with the studio-name field and the five wishes beside it; below, the first row of five portrait cards at about 250px wide, each captioned with its number and name. Mobile 390×844: the statement, the name field, the wishes as a horizontally scrolling row, then cards two across. The primary action is the card itself: selecting one opens the desk, where Download sits in the thumb zone.

FORM: The light study, built on the drawing set and the sun-path diagram, ranked first of seven grounded candidates (sample board, drawing set, shade card, magazine, light study, enfilade of rooms, letterpress card). seed: none (unavailable). Signature interaction: choosing a wish moves the light across the open card as a 700 ms tween of the light's numbers, and relights all ten thumbnails. Motion grammar: the light change is the one authored moment; template changes are a short cross-fade; nothing else moves.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
