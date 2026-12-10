---
name: New Year 2027 — Midnight Champagne & Starlight
description: The last minute of 2026 turning over for one name, in champagne light on a midnight sky.
colors:
  night-950: "#080c1c"
  night-900: "#0f1633"
  night-800: "#1a234a"
  night-700: "#26305e"
  night-500: "#3b4785"
  starlight: "#fbf8f1"
  ink: "#f6f1e7"
  ink-dim: "#cfc8da"
  ink-faint: "#9d95b0"
  gold: "#ffd86b"
  gold-deep: "#f2b84a"
  champagne-line: "#f0d6a0"
  amber: "#ff9f5a"
  white-gold: "#fff4d6"
  silver: "#d6e2ff"
  rose-gold: "#ffbe9e"
  alert: "#ff8e7a"
typography:
  display:
    fontFamily: "Bodoni Moda, Eczar, Georgia, serif"
    fontSize: "2.75rem"
    fontWeight: 600
    lineHeight: 0.98
    letterSpacing: "-0.02em"
  display-sm:
    fontFamily: "Bodoni Moda, Eczar, Georgia, serif"
    fontSize: "3.3rem"
    fontWeight: 600
    lineHeight: 0.98
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Bodoni Moda, Eczar, Georgia, serif"
    fontSize: "2.3rem"
    fontWeight: 600
    lineHeight: 1.02
    letterSpacing: "-0.015em"
  panel-title:
    fontFamily: "Bodoni Moda, Eczar, Georgia, serif"
    fontSize: "1.35rem"
    fontWeight: 700
    lineHeight: 1.25
  title:
    fontFamily: "Anek Latin, system-ui, sans-serif"
    fontSize: "1.08rem"
    fontWeight: 600
    lineHeight: 1.4
  field:
    fontFamily: "Anek Latin, system-ui, sans-serif"
    fontSize: "1.35rem"
    fontWeight: 500
    lineHeight: 1.25
  wish:
    fontFamily: "Anek Latin, system-ui, sans-serif"
    fontSize: "1.15rem"
    fontWeight: 400
    lineHeight: 1.5
  body:
    fontFamily: "Anek Latin, system-ui, sans-serif"
    fontSize: "1.04rem"
    fontWeight: 400
    lineHeight: 1.375
  label:
    fontFamily: "Anek Latin, system-ui, sans-serif"
    fontSize: "0.9rem"
    fontWeight: 400
    lineHeight: 1.375
  maker:
    fontFamily: "Anek Latin, system-ui, sans-serif"
    fontSize: "0.82rem"
    fontWeight: 400
    lineHeight: 1.375
  tile:
    fontFamily: "Anek Latin, system-ui, sans-serif"
    fontSize: "0.76rem"
    fontWeight: 500
    lineHeight: 1.25
  numeral:
    fontFamily: "Bodoni Moda, Eczar, Georgia, serif"
    fontSize: "0.95rem"
    fontWeight: 600
    lineHeight: 1
  wordmark:
    fontFamily: "Anek Latin, system-ui, sans-serif"
    fontWeight: 760
    letterSpacing: "-0.025em"
    fontVariation: "\"wdth\" 112"
rounded:
  full: "9999px"
  tile: "1rem"
spacing:
  inset: "24px"
  inset-tight: "20px"
  step-gap: "36px"
  control-gap: "8px"
  column: "30rem"
  column-wide: "34rem"
  drawer: "28rem"
components:
  button-flame:
    backgroundColor: "{colors.gold}"
    textColor: "{colors.night-950}"
    rounded: "{rounded.full}"
    padding: "0 28px"
    height: "56px"
  button-flame-hover:
    backgroundColor: "#ffe08a"
  button-ring:
    backgroundColor: "{colors.night-900}"
    textColor: "{colors.ink}"
    rounded: "{rounded.full}"
    padding: "0 20px"
    height: "48px"
  button-ring-hover:
    backgroundColor: "{colors.night-700}"
    textColor: "{colors.starlight}"
  button-quiet:
    textColor: "{colors.ink-dim}"
    rounded: "{rounded.full}"
    padding: "0 12px"
    height: "44px"
  chip-style:
    textColor: "{colors.ink-dim}"
    rounded: "{rounded.full}"
    padding: "0 16px"
    height: "44px"
  chip-style-selected:
    backgroundColor: "{colors.starlight}"
    textColor: "{colors.night-950}"
  field-star-edge:
    textColor: "{colors.starlight}"
    typography: "{typography.field}"
    padding: "0 0 8px"
  step-number:
    textColor: "{colors.ink-dim}"
    typography: "{typography.numeral}"
    rounded: "{rounded.full}"
    size: "28px"
  step-number-active:
    textColor: "{colors.gold}"
  share-action:
    textColor: "{colors.ink-dim}"
    typography: "{typography.tile}"
    rounded: "{rounded.tile}"
    height: "64px"
  share-action-hover:
    backgroundColor: "{colors.night-700}"
    textColor: "{colors.starlight}"
  message-tile:
    backgroundColor: "{colors.night-900}"
    textColor: "{colors.ink-dim}"
    rounded: "{rounded.tile}"
  maker-mark:
    textColor: "{colors.ink-faint}"
    typography: "{typography.maker}"
  toast:
    backgroundColor: "{colors.starlight}"
    textColor: "{colors.night-900}"
    rounded: "{rounded.full}"
    padding: "8px 16px"
---

# Design System: New Year 2027 — Midnight Champagne & Starlight

## Overview

**Creative North Star: "Midnight Clockwork"**

Every screen is a deep midnight-indigo sky with seeded, twinkling stars. In it turns one clockwork star-mandala in fine champagne linework: a 60-tick dial, twelve hour jewels, a twelve-circle rosette and "2027" at its heart. The greeting is the last minute of 2026 turning over for one name: the hour bead runs the dial, the 6 rolls to a 7, a chime ring breaks outward, fireworks answer, and the recipient's name blooms in champagne gold.

One canvas renderer (`src/midnight/renderer.ts`) on a 1080×1920 logical frame and one 14-second timeline (`src/midnight/timeline.ts`) draw the maker's live preview, the replay and the exported MP4, so the page shows exactly what gets sent. The DOM sits over that sky as a single centred column: starlight-dotted field edges, champagne-ring controls, one gold action. States draw themselves: export progress is a line of starlight dots lighting champagne; failures are short coral notes.

Density is low and type is large. Motion is exponential ease-out for things arriving (staggered rise-in, drawer, panel swaps) and a spring for things you press. Ornament comes from the world's own materials (stars, linework, jewels, fireworks); there are no clip-art flutes, balloons, clock emoji or glitter "2027".

**Key Characteristics:**
- Full-bleed midnight sky with seeded parallax stars, drawn on canvas.
- One clockwork mandala in champagne linework; fireworks after the stroke of midnight.
- Champagne gold reserved for lit things.
- Bodoni Moda for lettering, Anek Latin (Interioring's face) for UI, Eczar as the Devanagari fallback.
- Fields are starlight-dotted lines; controls are champagne rings, never cards.
- Springy controls, ease-out-expo arrivals, one glint.

## Colors

Midnight-indigo grounds, warm starlight inks, a single champagne gold for lit things, and firework pigments that live only on the canvas.

### Primary
- **Champagne Gold** (gold): Lit things only: the recipient's name in the film and the maker preview, the hour jewels, firework cores, the one flame button on a screen, the active step numeral, the focused field's sweeping dots, focus outlines, the caret, text selection, and the export progress dots and percentage. **Deep Champagne** (gold-deep) is defined as its companion but is not used in the DOM; treat it as reserved.

### Secondary
- **Champagne Line** (champagne-line): The stroke of every ring control (`.star-ring`, at 42%). The canvas mandala uses the same family of warm cream linework.
- **Spark Amber** (amber): Spark heat only: firework trails, willow and ring outer shells, the faint warm haze at the sky's foot. Never UI.
- **White Gold** (white-gold), **Silver** (silver), **Rose Gold** (rose-gold): Firework shell pigments in the film's choreography. Canvas only.

### Neutral
- **Midnight** (night-950): The page ground, `theme-color`, and the text on gold and starlight fills. **Night 900** is the ring-button and message-tile wash (40–45%); **Night 700** is the hover wash on ring buttons, share actions and Copy. Night 800 and 500 complete the ramp and are reserved.
- **Starlight** (starlight): Headings, field values, the selected chip and toast fills, the 62% dot rule of field edges.
- **Ink** (ink): Default text, step labels, the wish in the film.
- **Dusk Ink** (ink-dim): Secondary copy, helper notes, quiet buttons, resting share-action labels, the "With love," prefix.
- **Faint Ink** (ink-faint): The maker's mark, privacy note, placeholders, "(optional)".
- **Coral** (alert): Errors only: inline notes, the invalid field's dots, the Hide confirm. Always with text.

### Named Rules
**The Lit Things Rule.** Gold marks only what is lit: the name, the jewels and firework cores, focus, and the single active control. A screen never shows two flame buttons; a selected chip is starlight, not gold.

**The Spark Heat Rule.** Amber, white gold, silver and rose gold are firework pigments. They never fill buttons, text or chrome. Coral is only for errors.

## Typography

**Display Font:** Bodoni Moda (with Eczar, Georgia, serif). Self-hosted, roman and italic, weights 400–900, Latin only.
**Body Font:** Anek Latin (with system-ui, sans-serif). Variable, weights 100–800, width 75–125%.
**Devanagari fallback:** Eczar, self-hosted Latin, Latin-ext and Devanagari subsets, so a name typed in Devanagari falls through Bodoni Moda to Eczar.

**Character:** Bodoni Moda's hairline contrast reads as engraved champagne for names and titles; Anek Latin, Interioring's own face, carries every control. The Interioring wordmark is Anek at 760 weight, 112% width.

### Hierarchy
- **Display** (Bodoni 600, 2.75rem, 3.3rem at sm, 0.98, -0.02em): the maker h1 "Ring in 2027" only, balanced, in starlight.
- **Headline** (Bodoni 600, 2.3rem, 1.02): the faded or missing greeting h1.
- **Panel title** (Bodoni 700, 1.35rem): drawer panels ("Post it with this message", feedback).
- **Title** (Anek 600, 1.08rem): step labels.
- **Field** (Anek 500, 1.35rem): name and sender values. The wish textarea is Anek 400, 1.15rem, 1.5 leading.
- **Body** (Anek 400, 1.04rem, snug): the intro line, capped at 32ch, pretty-wrapped.
- **Label** (Anek 400, 0.9rem): helper notes, counters (tabular), errors. Share-action labels are Anek 500 at 0.76rem; the maker's mark 0.82rem.
- **Canvas lettering (1080×1920):** the name is Bodoni 700, 140px shrinking to 80px within 920px (two lines max), in gold with a champagne aura and one white-gold shimmer. The opening title "A New Year greeting for" is Anek 400 40px over the name in Bodoni 600. The wish is Anek 420, 50 down to 36px within 880px, at most 4 lines, rag balanced. "With love, <name>" is Anek 400 prefix (Dusk Ink) plus 650 name (Ink) at 42px (28px min). The closing settles name ≤104px (84px for two lines), wish ≤42px, sender ≤38px, scaled together no lower than 70%; then "Happy New Year 2027" Bodoni 600 54px, the closing line Anek 400 32px, and the lockup at 28px.

### Named Rules
**The Two Voices Rule.** Bodoni Moda writes names, titles and step numerals. Anek Latin writes everything you operate. Never set UI in Bodoni or a greeting name in Anek.

## Layout

The sky canvas is full-bleed and fixed behind the content. Content is one centred column (30rem, 34rem at md) with a 24px inset and safe-area padding. On `/` the header is followed by a reserved stage box (min(23rem, 46svh), min(26rem, 48svh) at sm) where the canvas draws the mandala and the typed name, then three numbered steps 36px apart. On phones "Light up 2027" is pinned in the thumb zone over a fade to midnight (and `scroll-padding-bottom: 8.5rem` keeps focused fields clear); it returns to the flow at md. The chip row scrolls past the gutter.

`/g/:id` is one 100dvh stage: "Play with music" top-left, Replay top-right. The film plays at full height (repeat greetings keep a 76px strip for "Skip to send"). At 11.8s the share drawer (max 28rem, 20px inset) rises over 700ms ease-out-expo, and the canvas eases up and smaller to make room. Drawer states (actions, message, feedback, progress, ready) replace each other in place with `swap-in`; each reserves its own height.

Breakpoints: sm 640px, md 768px, and a 380px switch for the feedback line's long form.

## Elevation & Depth

Depth is the sky's: a vertical night gradient, parallax star layers, the mandala's champagne glow and firework light, all on canvas. The DOM is flat rings and dotted lines over it, with soft, warm lifts only on controls that respond.

### Shadow Vocabulary
- **Flame lift** (`0 10px 30px -10px rgba(255,216,107,0.55), 0 2px 6px rgba(2,4,14,0.45)`; hover `0 14px 36px -10px rgba(255,216,107,0.7), …`): the flame button.
- **Ring hover glow** (`0 8px 22px -12px rgba(255,216,107,0.55)`): ring buttons and chips on hover; the selected chip holds it at 0.7.
- **Champagne ring** (`inset 0 0 0 1.5px color-mix(in srgb, #f0d6a0 42%, transparent)`): the stroke of ring buttons, unselected chips, resting numerals and message tiles. Not elevation.
- **Active numeral** (`inset 0 0 0 1.5px gold, 0 0 14px -2px gold 45%`).
- **Toast drop** (`0 8px 24px -6px rgba(0,0,0,0.5)`).

### Named Rules
**The Flat Sky Rule.** Nothing is a raised card. Lifts belong to things you press (flame, ring hover) and the transient toast; panels are rings on the sky.

## Shapes

Controls are pills (9999px). Step numerals are 28px rings. Share actions and message tiles are soft 16px-radius shapes; share actions show their fill only on hover. Fields have no box: their only edge is a row of starlight dots (1.3px dots on a 10px pitch at 62%); on focus a line of gold dots sweeps across from the left (700ms ease-out-expo, clip-path), and an invalid field turns coral. The canvas geometry is circular: dial, tick ring, jewels, rosette of twelve circles, orbit of 72 dots.

## Components

### Buttons
- **Shape:** pill, Anek 600. Springy: transitions run 300ms on `cubic-bezier(0.34, 1.56, 0.64, 1)`; press scales to 0.97 in 100ms. Disabled at 55% opacity.
- **Flame (primary):** gold fill, midnight text, 56px, 28px sides, 1.06rem, flame lift and the glint (a white band crossing every 6s after 2.2s). Hovers to #ffe08a and scale 1.015. One per screen: "Light up 2027", "Send on WhatsApp", "Save video", "Send one back to <sender>", "Make one for someone", "Copy message".
- **Ring (secondary):** 40% night-900 wash, champagne ring, ink text, 48px, 20px sides. Hovers to 70% night-700, starlight text, scale 1.03, ring glow.
- **Quiet:** text only, ink-dim, 44px; starlight and underlined on hover.
- **Focus:** a 2px gold outline at 3px offset, following each control's shape.

### Chips
- **Style:** wish-style radio pills, 44px, champagne ring, ink-dim, Anek 500 0.95rem; spring hover to scale 1.05 with ring glow, press 0.95. One Tab stop; arrows move the selection.
- **State:** selected is a starlight fill with midnight text, never gold.

### Inputs / Fields
- **Style:** transparent, starlight-dot bottom edge; values in starlight, placeholders in faint ink. The wish box grows with its text.
- **Focus:** the gold dot sweep is the focus indicator; the caret is gold.
- **Error:** coral dots and a `role="alert"` coral note below.

### Step Numbers
Bodoni numerals in 28px champagne rings. The step in focus (or step 1 while the name is empty) lights gold with a soft gold ring glow.

### Business Studio Wizard
`/business` and `/team` run as four steps: Film, Details (two screens: the business, then the greeting), Preview, Share. A step list sits at the top: the four step numerals joined by starlight hairlines (brighter once a step is done), the current one lit gold with its label beside it (on screens 400px and wider every label shows). Done steps are buttons back. Each screen opens with an uppercase Anek eyebrow ("Your details · 1 of 2") and a Bodoni title that takes focus. Each step has exactly one flame button. On the Film step it is "Choose this style", right under the style's name and line, with a faint "Next: your business details" beside it, so the gold action sits with the choice it makes and never reads as the style arrows' "next"; on a computer that step is two columns (heading, style and button on the left, the film between its arrows on the right, the style's scene fading in from the gap between them). The details and preview steps ("Next: your greeting", "Next: preview", "Save and share") put it beside a ring "Back", in a bar fixed to the foot of a phone screen (a night-950 fade behind it) and following the form on a computer. Step 4 has no bar: its flame action is "Send on WhatsApp" in the share drawer, with a quiet "Back to the preview" at the end. Behind the details screens the style's night is dimmed by a 50% night-950 veil so the fields read; on the other steps it frames the step's film. The preview's summary is a ringed 20px-radius panel of rows (faint term, ink value, a quiet "Change" link).

### Navigation
No nav bar. The greeting page's two corner controls: "Play with music" is a ring pill that becomes quiet "Music off"; "Replay" is quiet.

### Share Drawer
A column of: the one flame action; the message tile (ringed, 16px radius, 45% night-900, two clamped lines in ink-dim plus a starlight "Copy" pill), which opens the full message in place; a grid of 64px share actions (20px Lucide line icon, stroke 1.8, over an Anek 500 label; spring lift of 2px and night-700 wash on hover): "Download video", "WhatsApp", "Copy link", "Edit"; a ring "Make one for someone else" for senders; Report (two-tap "Hide this greeting for everyone?") for recipients; and the quiet "Liked this?" line, which swaps in the feedback form.

### Export Progress
A starlight dot line (1.4px on a 10px pitch at 28%) overdrawn by gold dots with a soft gold drop-shadow, a gold tabular percentage, "Drawing your video", and a quiet Cancel. Never a spinner.

### Maker's Mark
The official Interioring mark (the unaltered `MARK_PATH` from `src/greeting/brand.ts`, one `currentColor` fill) and "Made with love by **Interioring**", faint ink at 0.82rem. In the film it sits at the foot at 62% opacity, 27px (with "· diwali2026.interioring.com" in the video) until the closing lockup takes over.

### Midnight Film (signature)
Seconds: sky 0–1.8; opening title out 0.7–1.4; dial 0.45–2.3, ticks 0.7–2.6, rosette 1.1–3.5, "2026" 2.4–3.3; the hour bead runs the dial 3.6–5.6, quickening; the 6 rolls to 7 at 5.3–5.72; midnight at 5.6 with a chime ring to 7.1; eleven seeded bursts 5.85–12.45 (peony, ring, willow, crackle), all out before 14s; name blooms 8.0–9.2 with a shimmer 8.45–9.75; wish 9.1–10.2; sender 10.1–10.8; gift-first closing 11.7–12.8, then "Happy New Year 2027 / May your lives and homes shine brighter.", the lockup, and in the video only the invitation. The maker preview runs a quicker stage timeline already in 2027, settling at 3.3s, with a quiet idle burst beside the dial every 3.2s. Reduced motion shows the still at 10.9s.

**A business's film: each one its own.** A business's film has no chime ring and no confetti, and only the Firework Crown has fireworks (from 7.3s). Each film brings the logo in its own way and sets it in a holder from its own world (`src/midnight/holders.ts`):

| Film | Midnight | The logo arrives in | The sky after |
|---|---|---|---|
| Midnight Mandala | the hour ring fills with gold, the hands meet at twelve | the petals fold shut over 2027 (6.0–6.5s) and bloom open (6.55–7.35s) round a medallion | golden motes circle the dial |
| Champagne Toast | the flutes clink in a puff of fizz | a glass bubble rising from the clink to the year's place | bubbles through a rosé haze |
| Golden Doors | the doors swing open, light spills over the floor | the doorway's light: a silhouette, then lit from the front | dust in the beam |
| City Windows | every window dark for a heartbeat, then all lit at once | a rooftop neon sign, cyan outside and magenta in, flickering on | two searchlights |
| Sky Lanterns | every flame swells and a flight is let go | a great paper lantern, the logo glowing through its paper | lanterns shrinking as they rise |
| Constellation | a shooting star across the sky | the logo's own outline in stars, joined dot to dot, then a plate in starlight | a turning star-chart ring, an aurora |
| Firework Crown | a rocket bursts into a crown of light | twelve embers settling as the jewels of a ring, a crown on top | ruby, emerald and gold bursts |
| Calendar Flip | the 31 December page tears away | a wax seal pressed onto the new page's corner | old pages drifting down |
| Gift Unwrap | the bow unties, the lid lifts | an ivory gift tag on a ribbon from the box, swinging to rest | ribbon curls |
| Moon Arch | the clouds in the window part | the moon's face, waxing from a crescent to full | thin clouds, rippling water |

Inside every holder the logo sits on a plate shaped to it: a medallion for a square mark, a long pill for a wordmark, an arch for a stacked logo. The plate is ivory for a dark logo, night blue for a light one, and the logo's own background colour for an opaque one. A hard plate (medallion, sign, chart, crown, seal, tag) fills from its centre; a soft one (bubble, doorway, lantern, moon) melts into what holds it. The logo is never cropped. Only the mandala's medallion keeps the engraved ticks, every fifth longer like the dial's, turning once a minute; every colour comes from the style's palette.

### Scoped exceptions (not the main system)
- **`html.diwali`** (`src/greeting/diwali.css`): restores the Diwali 2026 palette (red-oxide grounds #140703–#86341f, rice-powder #f4efe4, flame gold #ffc95c, alert #ff9a7a), Eczar as display, a powder ring and no glint, for old Diwali greeting links until they expire. Do not extend it.
- **`html.ny-night`** (`src/newyear/film/film.css`): the separate `/new-year` room-film maker's graphite-and-champagne look (#080a0f grounds, gold #f0d08c, Eczar display). It belongs to that surface only.
- **Business film styles' palettes** (`src/midnight/palettes.ts`, 9 Dec 2026): each of the nine styles other than the mandala has its own night, so a business can choose by colour as well as by scene. They are Rosé Bubbly (mauve-rosé sky #26101f–#5a2640, rose-gold name #ffc4b0), Copper & Gilt (#241306–#5c3314, gilt #f6c35a), Neon Skyline (violet #0f0a26–#4a1552, cyan name #4de1ff, pink #ff5fa2), Saffron Dusk (plum to orange #25102c–#86372f, saffron #ffc47a), Aurora Violet (#130a29–#2c1f63, lilac #e3d4ff, aurora mint), Emerald & Ruby (#031a14–#0b3d2e, gold name, ruby #ff4d6d), Crimson & Ivory (#230607–#5a1212, ivory name #fff1e0), Fuchsia Ribbon (#260734–#601270, ribbon gold #ffcf5c) and Moonlit Teal (#05191c–#0f3e42, moonlight #f3ecd2). Each recolours the sky, the words, the fireworks, the confetti and the scene's solids (its doors, pages, box). Each is a dark sky with light words that keep 4.5:1. The mandala and every personal greeting keep the Midnight Champagne colours above. The studio page behind the picker takes the colours of the style being shown.

## Do's and Don'ts

### Do:
- **Do** derive every greeting surface from the one Midnight renderer and timeline, so preview, replay and MP4 stay identical.
- **Do** keep gold (#ffd86b) for lit things: the name, jewels, firework cores, focus and the one active control.
- **Do** draw field edges and progress as starlight dot lines and controls as champagne rings.
- **Do** use the spring easing on pills, chips and share actions, and ease-out-expo for arrivals, the drawer and the field sweep.
- **Do** keep the glint to the flame button only, and off under reduced motion.
- **Do** use the official Interioring mark path, filled with one colour, and the copy "Made with love by Interioring".
- **Do** report failures as short coral notes with a working fallback (the link).
- **Do** keep the Diwali and room-film palettes inside `html.diwali` and `html.ny-night`.

### Don't:
- **Don't** redraw, approximate, restyle or recolour the Interioring mark beyond a single fill.
- **Don't** use clip-art flutes, balloons, clock emoji, glitter "2027" or any e-card trope.
- **Don't** put controls on raised cards or frosted panels.
- **Don't** use amber, white gold, silver or rose gold in UI, or coral for anything but errors.
- **Don't** show more than one flame button on a screen.
- **Don't** set UI in Bodoni Moda or a greeting name in Anek Latin.
