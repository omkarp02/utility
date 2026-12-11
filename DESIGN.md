---
name: Tab
description: Split bills with friends; faces first, then the money.
colors:
  royal-blue: "#2c46d6"
  royal-blue-deep: "#2139b8"
  blue-wash: "#e5eaff"
  on-blue: "#ffffff"
  on-blue-soft: "#d3dbff"
  get-back-mint: "#0b815a"
  get-back-mint-wash: "#dcf4e9"
  owe-coral: "#cf3a27"
  owe-coral-wash: "#fde5df"
  cool-paper: "#f2f4fb"
  card-white: "#ffffff"
  navy-ink: "#11173a"
  ink-soft: "#394066"
  muted-slate: "#646b92"
  faint-slate: "#9aa0bf"
  hairline: "#e3e7f3"
  hairline-strong: "#cbd2e8"
  selection-periwinkle: "#c9d3ff"
  night-paper: "#0b1028"
  night-card: "#151b3d"
  night-ink: "#eef1ff"
  night-ink-soft: "#c5cbea"
  night-muted: "#9098c4"
  night-hairline: "#232a55"
  night-hairline-strong: "#343d72"
  night-blue: "#3d57ea"
  night-blue-hover: "#4d66f5"
  night-blue-wash: "#1d265e"
  night-blue-text: "#9cadff"
  night-mint: "#4fd6a0"
  night-mint-wash: "#10342a"
  night-coral: "#ff8b77"
  night-coral-wash: "#3b1b21"
  bubble-mint: "#c8f0dc"
  bubble-mint-ink: "#0f5e3e"
  bubble-peach: "#ffd9c2"
  bubble-peach-ink: "#8a3a12"
  bubble-sky: "#cbe6ff"
  bubble-sky-ink: "#11508a"
  bubble-rose: "#ffd3e2"
  bubble-rose-ink: "#8e2350"
  bubble-lime: "#e3f5b8"
  bubble-lime-ink: "#4a6310"
  bubble-aqua: "#c4f1f1"
  bubble-aqua-ink: "#0e5e60"
  bubble-butter: "#ffedb0"
  bubble-butter-ink: "#7a5600"
  bubble-lilac: "#dcd3ff"
  bubble-lilac-ink: "#46309e"
typography:
  display:
    fontFamily: "Bricolage Grotesque, Geist, ui-sans-serif, sans-serif"
    fontSize: "3rem"
    fontWeight: 700
    lineHeight: 1.02
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "Bricolage Grotesque, Geist, ui-sans-serif, sans-serif"
    fontSize: "2rem"
    fontWeight: 700
    lineHeight: 1.02
    letterSpacing: "-0.03em"
  title:
    fontFamily: "Bricolage Grotesque, Geist, ui-sans-serif, sans-serif"
    fontSize: "1.35rem"
    fontWeight: 700
    lineHeight: 1.02
    letterSpacing: "-0.03em"
  body:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "\"ss01\", \"cv11\""
  body-strong:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.4
  amount:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.15rem"
    fontWeight: 700
    lineHeight: 1.3
    fontFeature: "\"tnum\", \"lnum\""
  label:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.85rem"
    fontWeight: 600
    lineHeight: 1.3
  caption:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.82rem"
    fontWeight: 400
    lineHeight: 1.35
rounded:
  pill: "999px"
  hero: "32px"
  card: "24px"
  panel: "22px"
  tile: "18px"
  field: "16px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  gutter: "20px"
  xl: "24px"
  section: "32px"
  section-lg: "40px"
components:
  button-primary:
    backgroundColor: "{colors.royal-blue}"
    textColor: "{colors.on-blue}"
    typography: "{typography.body-strong}"
    rounded: "{rounded.pill}"
    padding: "0 22px"
    height: "52px"
  button-primary-hover:
    backgroundColor: "{colors.royal-blue-deep}"
  button-primary-dock:
    backgroundColor: "{colors.royal-blue}"
    textColor: "{colors.on-blue}"
    rounded: "{rounded.pill}"
    height: "56px"
    width: "100%"
  button-ghost:
    backgroundColor: "{colors.card-white}"
    textColor: "{colors.navy-ink}"
    rounded: "{rounded.pill}"
    padding: "0 22px"
    height: "52px"
  button-white:
    backgroundColor: "{colors.on-blue}"
    textColor: "{colors.royal-blue}"
    rounded: "{rounded.pill}"
    padding: "0 17px"
    height: "40px"
  button-small:
    rounded: "{rounded.pill}"
    padding: "0 17px"
    height: "40px"
  card:
    backgroundColor: "{colors.card-white}"
    rounded: "{rounded.card}"
    padding: "16px"
  hero-blue:
    backgroundColor: "{colors.royal-blue}"
    textColor: "{colors.on-blue}"
    rounded: "{rounded.hero}"
    padding: "16px 20px 28px"
  field:
    backgroundColor: "{colors.card-white}"
    textColor: "{colors.navy-ink}"
    rounded: "{rounded.field}"
    padding: "0 16px"
    height: "52px"
  chip:
    backgroundColor: "{colors.card-white}"
    textColor: "{colors.ink-soft}"
    rounded: "{rounded.pill}"
    padding: "0 15px"
    height: "38px"
  chip-selected:
    backgroundColor: "{colors.royal-blue}"
    textColor: "{colors.on-blue}"
  segmented:
    backgroundColor: "{colors.blue-wash}"
    textColor: "{colors.royal-blue}"
    rounded: "{rounded.pill}"
    padding: "4px"
  segmented-selected:
    backgroundColor: "{colors.royal-blue}"
    textColor: "{colors.on-blue}"
    rounded: "{rounded.pill}"
    height: "34px"
  category-tile:
    rounded: "{rounded.tile}"
    size: "52px"
  money-pill-get-back:
    backgroundColor: "{colors.get-back-mint-wash}"
    textColor: "{colors.get-back-mint}"
    rounded: "{rounded.pill}"
    padding: "4px 10px"
  money-pill-owe:
    backgroundColor: "{colors.owe-coral-wash}"
    textColor: "{colors.owe-coral}"
    rounded: "{rounded.pill}"
    padding: "4px 10px"
  avatar-bubble:
    backgroundColor: "{colors.bubble-mint}"
    textColor: "{colors.bubble-mint-ink}"
    rounded: "{rounded.pill}"
    size: "44px"
---

# Design System: Tab

## Overview

**Creative North Star: "Faces on Royal Blue"**

Tab is a bright, phone-first ledger where your friends are the interface. People appear as big pastel face-bubbles everywhere money touches them, so "who" is read before "how much". A single saturated royal blue owns the shell: the full-bleed balance header, every primary action, every selection ring. Everything else sits on a cool near-white ground as pure white, softly lifted cards with generous rounding. The mood is friendly, current and quick, never childish: the playful pieces (pastel faces, pastel category tiles, a pop on the check badge) frame the numbers but never hide or slow them.

Density is low and thumb-sized. Controls are 40 to 56px tall, cards breathe at 16px inside, and each screen answers one question in its first viewport: your balance in one sentence on blue, who is in as bubbles, then bills as cards. The design rejects the category default of grey ledger rows with tiny initials; it also left behind the product's older cream-and-serif look entirely.

Light and dark are equal citizens. Dark is a deep navy ground with indigo cards and a slightly brighter blue, not an inverted light theme; the pastel bubbles and tiles keep their daylight colours in both.

**Key Characteristics:**
- One brand hue (royal blue) carries shell, primary action and selection; money direction uses mint and coral only.
- Pastel face-bubbles with deep-toned initials stand in for people everywhere.
- White cards at 24px radius on a cool paper ground; the blue header has 32px rounded bottom corners.
- Bricolage Grotesque for headings and big amounts; Geist for all UI text, with tabular numerals on every figure.
- Pill-shaped buttons, chips and segmented controls; a fixed full-width blue action docked at the bottom.
- Mobile-first at 375px; desktop is the same phone column centred (max 36rem).

## Colors

A one-accent system: royal blue for identity and action, two money hues for direction, an eight-swatch pastel set for people and categories, and cool blue-tinted neutrals.

### Primary
- **Royal Blue** (#2c46d6): the shell. Fills the hero header, primary buttons, selected chips and segments, the selection ring and check badge on face-bubbles, focus outlines, caret and the browser theme-color in light mode.
- **Royal Blue Deep** (#2139b8): hover on primary buttons only.
- **Blue Wash** (#e5eaff): the soft blue behind icon buttons (WhatsApp remind, receipt camera), the segmented-control track, the "settled" pill and the "other" category tile.
- **On Blue** (#ffffff) and **On Blue Soft** (#d3dbff): text on the blue header; full white for the name and the big amount, the soft tint for supporting lines ("You get back", "Across everyone in this group").

### Secondary
- **Get-Back Mint** (#0b815a) on **Mint Wash** (#dcf4e9): money coming to you. Positive amounts, "+₹" pills on bill cards, recorded payment rows, "settled" ticks.
- **Owe Coral** (#cf3a27) on **Coral Wash** (#fde5df): money you owe. Negative amounts, "−₹" pills, error and deleted notices.

### Tertiary: the Bubble Pastels
Eight pastel backgrounds, each paired with a deep same-hue ink for initials or icons: mint (#c8f0dc / #0f5e3e), peach (#ffd9c2 / #8a3a12), sky (#cbe6ff / #11508a), rose (#ffd3e2 / #8e2350), lime (#e3f5b8 / #4a6310), aqua (#c4f1f1 / #0e5e60), butter (#ffedb0 / #7a5600), lilac (#dcd3ff / #46309e). Members are assigned a pair by a stable hash of their stored colour; categories map to fixed pairs (food peach, travel sky, stay lilac, fuel butter, groceries mint, shopping rose, fun lime, bills aqua).

### Neutral
- **Cool Paper** (#f2f4fb): the page ground, and the fade behind the docked bottom action.
- **Card White** (#ffffff): every card, field, chip and ghost button.
- **Navy Ink** (#11173a): primary text and big dark amounts.
- **Ink Soft** (#394066): secondary text, field labels, chip labels.
- **Muted Slate** (#646b92): captions, day headings, "paid by" lines, placeholders.
- **Faint Slate** (#9aa0bf): the quietest text.
- **Hairline** (#e3e7f3) and **Hairline Strong** (#cbd2e8): field borders, list dividers, chip rings, ghost-button rings, skeletons.
- **Selection Periwinkle** (#c9d3ff): text selection.

### Dark theme
Applied when the person picks Dark, or picks System on a dark device. Night Paper (#0b1028) ground, Night Card (#151b3d) cards, Night Ink (#eef1ff) text, Night Ink Soft (#c5cbea), Night Muted (#9098c4), hairlines #232a55 / #343d72. Blue fills brighten to #3d57ea (hover #4d66f5) with a #1d265e wash; blue *text* becomes #9cadff so it stays legible on navy. Mint becomes #4fd6a0 on #10342a; coral becomes #ff8b77 on #3b1b21. Browser theme-color is the blue in light, night paper in dark.

### Named Rules
**The One Blue Rule.** Royal blue is the only brand hue. It marks the shell, the primary action and what is selected; it is never used for money direction and never shares a screen with a second accent.

**The Words-and-Colour Rule.** Money direction is always carried by mint or coral *and* a word ("gets", "owes", "you lent", "you owe", "+", "−"). Colour alone never states who owes whom.

## Typography

**Display Font:** Bricolage Grotesque (with Geist, ui-sans-serif fallback), weights 600 to 800
**Body Font:** Geist (with ui-sans-serif, system-ui fallback)

**Character:** Bricolage brings a warm, slightly quirky grotesque to names and big rupee figures; Geist keeps every control and line of UI text clean and neutral. Every number uses tabular, lining figures so columns of amounts align.

### Hierarchy
- **Display** (Bricolage 700, 3rem, line-height 1.02, -0.03em): the balance on the blue header ("₹14,340") and the landing headline. The amount input on Add expense runs larger (3.4rem) with a muted 2.4rem ₹.
- **Headline** (Bricolage 700, 2rem to 2.75rem): group name on the header, expense amount on the detail screen, "All square" and empty-state titles.
- **Title** (Bricolage 700, 1.25rem to 1.35rem): section heads ("To settle up", "Bills", "Your groups"), group names in cards, bill amounts (1.3rem).
- **Body** (Geist 400, 1rem, line-height 1.5): sentences and descriptions; Geist stylistic sets ss01 and cv11 are on globally. Keep prose under about 38ch.
- **Body Strong** (Geist 600, 1rem): button labels, bill descriptions, names in rows.
- **Amount** (Geist 700, 1.1rem to 1.15rem, tabular): figures inside settle rows and group cards, coloured mint or coral.
- **Label** (Geist 600, 0.85rem, Ink Soft): form labels ("What for", "Paid by", "Split"); sentence case, never uppercase.
- **Caption** (Geist 400 to 600, 0.72rem to 0.82rem, Muted): "paid" lines, share amounts under bubbles, day headings.

### Named Rules
**The Big Number Rule.** The most important amount on a screen is set in Bricolage at display size; everything else that is money uses Geist bold with tabular numerals.

**The No-Eyebrow Rule.** Labels are sentence case at 0.85rem. There are no uppercase kickers or tracked-out eyebrows above headings.

## Layout

A single centred phone column: max width 36rem (`max-w-xl`), 20px side gutters, top padding that respects the safe-area inset, and 144px bottom padding so content clears the docked action. Designed at 375 to 390px; on desktop the same column sits centred on the paper ground.

The screen rhythm is: blue hero block, then sections separated by 32 to 40px, each opened by a Bricolage title with 12px to its content. Lists of cards stack at 10 to 12px. Card interiors use 16px padding with 12 to 16px between leading tile or avatar and text. Day headings in the bill feed stick to the top with a translucent paper backdrop blur.

The hero block bleeds to the screen edges on phones (negative 20px inline margin, pulled up under the status bar) with 32px rounded bottom corners. From 36rem up it becomes an inset 32px-rounded panel instead.

Horizontal scrollers (category chips, paid-by bubbles) bleed to the screen edge with matching padding and no visible scrollbar. The primary action is docked: fixed to the bottom, full column width, 56px tall, over a paper-to-transparent gradient, padded by the bottom safe area.

## Elevation & Depth

Depth is soft and ambient in light mode, and replaced by hairlines in dark mode. Cards lift off the paper with a tight contact shadow plus a long, low blur; the primary button gets a blue-tinted lift so it reads as the thing to press. The blue hero is flat: its colour alone carries the weight. In dark mode shadows would vanish into navy, so cards switch to a 1px hairline ring and only the primary button keeps a dark drop.

### Shadow Vocabulary
- **Card rest** (`box-shadow: 0 1px 2px rgb(17 23 58 / 0.05), 0 10px 28px -14px rgb(17 23 58 / 0.18)`): every card, the back button off-blue.
- **Blue lift** (`box-shadow: 0 2px 4px rgb(17 23 58 / 0.06), 0 18px 40px -18px rgb(33 57 184 / 0.45)`): primary buttons.
- **White-on-blue lift** (`box-shadow: 0 8px 20px -10px rgb(0 0 0 / 0.35)`): the white "Settle up" pill on the header.
- **Dark card** (`box-shadow: 0 0 0 1px #232a55`) and **dark lift** (`0 18px 40px -18px rgb(0 0 0 / 0.7)`): their dark-theme replacements.

### Named Rules
**The Hairline-in-the-Dark Rule.** In dark mode, separation comes from a 1px hairline ring, never from a shadow.

## Shapes

Everything is rounded and soft; there are no sharp corners. Interactive controls are full pills (999px): buttons, chips, segmented controls and their segments, money pills, icon buttons. Containers step down in radius by size: the hero block 32px, cards 24px, glass stat panels on blue 22px, category tiles 18px, fields and receipt thumbnails 16px. People are always circles. Borders are drawn as inset rings (1.5px) rather than outer borders on pills, so the pill keeps its exact size when the ring changes colour.

## Components

### Buttons
Tactile, rounded and obvious; a press shrinks the button to 97%.
- **Shape:** full pill (999px), 52px tall, 22px side padding; small size 40px tall, 17px padding, 0.92rem text.
- **Primary:** Royal Blue fill, white Geist 600 label, blue lift shadow; hover deepens to Royal Blue Deep. The docked "Add expense" / "Add ₹4,800" is the primary at 56px and full width.
- **Ghost:** white fill with a 1.5px Hairline Strong inset ring and Navy Ink label; hover turns the ring blue. Used for secondary actions ("Got it", "Edit", "New group").
- **On blue:** **White** (white fill, blue label, soft dark drop) for the main header action; **Glass** (white at 14% with a 1.5px white-at-28% ring, white label) for the secondary header action.
- **Disabled:** 45% opacity, no pointer events.
- **Focus:** 2.5px Royal Blue outline at 2px offset; white outline inside the blue header.

### Chips
- **Style:** white pill, 38px tall, Ink Soft label at 0.92rem weight 550, 1.5px Hairline inset ring, optional leading 16px line icon.
- **State:** hover strengthens the ring to Hairline Strong; selected fills Royal Blue with a white label and drops the ring. Used for the category picker in a horizontal scroller.

### Segmented control
- A Blue Wash pill track with 4px padding holding pill segments (34px, 0.88rem, weight 600, blue label). The selected segment fills Royal Blue with white text. Used for split mode (Equally / Amounts / Shares) and the theme switch (System / Light / Dark, with icons).

### Cards / Containers
- **Corner Style:** 24px.
- **Background:** Card White (Night Card in dark).
- **Shadow Strategy:** card rest shadow; hairline ring in dark (see Elevation & Depth).
- **Border:** none in light.
- **Internal Padding:** 16px for list cards, 20px for detail cards; list-style cards use 1px Hairline dividers between rows with 16px side padding.
- **Press:** tappable cards scale to 99% on press.

### Inputs / Fields
- **Style:** white fill, 1.5px Hairline border, 16px radius, 52px tall, 16px side padding, 1rem text, Muted placeholder.
- **Focus:** border turns Royal Blue with a 4px Blue Wash halo; no outline.
- **Error:** inline message in a Coral Wash rounded block (16px radius) with Owe Coral text.
- **Amount entry:** a card holding a centred, borderless Bricolage figure (3.4rem) after a muted ₹; focus draws a 2px blue ring around the card. Sums like 450+120 show "= ₹570" beneath.

### Navigation
- **Top bar:** 56px tall row with a 40px circular back button, a truncated 0.95rem semibold title, and an optional right slot. On paper the back button is a white circle with card shadow; on blue it is white at 15% with a white chevron.
- **People pill:** on the blue header, a white-at-15% pill holding up to three overlapping 30px bubbles ringed in blue, a people icon and the count.
- **Bottom dock:** the fixed full-width primary button; it is the only persistent navigation-like element.

### Hero Blue
The signature shell block on group home, groups and landing. Royal Blue, white text, 32px rounded bottom corners, bleeding edge to edge on phones. Holds the top bar, the Bricolage group name, the one-sentence balance ("You get back" in On Blue Soft, then the display amount in white) and a row of small White and Glass pill buttons. On the groups screen, the balance splits into two glass stat panels (white at 12%, 1px white-at-20% ring, 22px radius).

### Face-Bubbles (signature)
Pastel circular avatars with two Bricolage initials at 38% of the diameter, coloured from the Bubble Pastels. Sizes: 26px stacked in group cards, 30px in the header pill, 34px paired, 44px in settle rows, 48px in "Paid by", 56px in the split grid. Overlapping stacks ring each face in the surface colour (2 to 3px) and overlap by 4 to 8px.

As a control (the Bubble), each face sits inside a 3px padded ring: unselected it carries a 1.5px Hairline Strong ring and a muted first name; hover turns the ring blue; selected it carries a 3px Royal Blue ring, a 24px blue check badge (ringed in paper) that pops in, a Navy Ink first name and the person's share in blue tabular figures beneath. Left members are dimmed to 40% and locked. "Paid by" is a single-select row in a horizontal scroller; the equal split is a four-column grid (five from 640px).

### Category Tiles
18px-rounded pastel squares (48 to 52px) holding a 1.75-stroke line icon at 45% of the tile, coloured from the category's pastel pair. They lead every bill card; recorded payments use a Mint Wash tile with a transfer icon.

### Bill Card and Settle Row
- **Bill card:** card with a 52px category tile, description (1rem semibold, truncated, optional paperclip), the amount in Bricolage 1.3rem, a muted "X paid" line, and a right-aligned Mint or Coral money pill with "you lent" / "you owe" beneath.
- **Settle row:** card with a 44px face (or a pair of 34px faces), "Sneha pays you" in Ink Soft with the name in Navy Ink semibold, the amount in Geist bold coloured by direction, and a small action: primary "Pay", ghost "Got it" beside a Blue Wash WhatsApp remind button, or a blue "Record" text link. Two rows show; the rest fold behind "See all N".

### Motion
- **Press:** 140ms scale to 0.97 on buttons, 0.99 on cards, 0.95 on bubbles, eased `cubic-bezier(.2,.7,.2,1)`.
- **Rise:** content enters 8px up with a fade over 320ms, `cubic-bezier(.16,1,.3,1)`.
- **Pop:** the check badge scales 0.6 to 1.12 to 1 over 260ms.
- **Skeleton:** Hairline blocks at 16px radius pulsing to 50% over 1.4s.
- All of these switch off under reduced motion.

## Do's and Don'ts

### Do:
- **Do** show people as pastel face-bubbles wherever money touches them; read "who" before "how much".
- **Do** keep Royal Blue (#2c46d6) for the shell, the primary action and selection, and nothing else.
- **Do** pair every mint or coral amount with a word or sign that states direction.
- **Do** set every figure with tabular, lining numerals, and the screen's key amount in Bricolage at display size.
- **Do** keep the one common action docked at the bottom as a full-width 56px blue pill.
- **Do** use 24px cards on Cool Paper, pill-shaped controls and 1.5px inset rings for outlines.
- **Do** swap shadows for 1px hairlines in dark mode and lighten blue text to #9cadff on navy.
- **Do** design at 375px first; on desktop keep the same centred 36rem column.

### Don't:
- **Don't** fall back to grey ledger rows with tiny initials; faces are big, pastel and tappable.
- **Don't** introduce a second brand accent or use blue to signal money direction.
- **Don't** rely on colour alone for owe/get-back.
- **Don't** add uppercase eyebrows or kickers above headings.
- **Don't** use sharp corners or square avatars.
- **Don't** let playful touches (pastels, pops, tiles) cover, crowd or delay the numbers.
- **Don't** bring back the old cream ground or serif display type.
