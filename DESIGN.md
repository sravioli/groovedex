---
name: groovedex
description: A plain, even surface on which covers are examined
colors:
  background: "oklch(1 0 0)"
  background-dark: "oklch(.145 0 0)"
  foreground: "oklch(.145 0 0)"
  foreground-dark: "oklch(.985 0 0)"
  card: "oklch(1 0 0)"
  card-dark: "oklch(.205 0 0)"
  sidebar: "oklch(.985 0 0)"
  sidebar-dark: "oklch(.205 0 0)"
  muted: "oklch(.97 0 0)"
  muted-dark: "oklch(.269 0 0)"
  muted-foreground: "#525252"
  muted-foreground-dark: "#b3b3b3"
  border: "oklch(.922 0 0)"
  border-dark: "oklch(1 0 0 / 10%)"
  primary: "oklch(.205 0 0)"
  primary-dark: "oklch(.922 0 0)"
  primary-foreground: "oklch(.985 0 0)"
  primary-foreground-dark: "oklch(.205 0 0)"
  ring: "#737373"
  ring-dark: "oklch(.556 0 0)"
  warning: "#8a3b0c"
  warning-dark: "#fbbf24"
  destructive: "#a51515"
  destructive-dark: "#ff8a8c"
typography:
  album:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 600
    lineHeight: "2.5rem"
  lyrics:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 600
    lineHeight: "2.25rem"
  page:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: "2rem"
  section:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 500
    lineHeight: "1.5rem"
  body:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: ".875rem"
    fontWeight: 400
    lineHeight: "1.25rem"
  small:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: ".75rem"
    fontWeight: 500
    lineHeight: "1rem"
  mono:
    fontFamily: "Geist Mono, ui-monospace, monospace"
    fontSize: ".8125rem"
    fontWeight: 400
    lineHeight: "1.25rem"
rounded:
  small: "6px"
  control: "8px"
  card: "10px"
spacing:
  hair: "4px"
  tight: "8px"
  row: "12px"
  card: "16px"
  group: "24px"
  page: "32px"
components:
  button-filled:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.control}"
    padding: "3px 10px"
    height: "2.25rem"
  button-outline:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.control}"
    padding: "3px 10px"
    height: "2.25rem"
  card:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.card}"
    padding: "14px 16px"
  dialog:
    backgroundColor: "{colors.background}"
    rounded: "{rounded.card}"
    padding: "24px"
---

# Design System: groovedex

How the page looks, moves and speaks. What code, tests, speed and accessibility need is in
[UI.md](UI.md); what groovedex is for, and for whom, in [PRODUCT.md](PRODUCT.md). If a change needs
another rule, change the rule here in the same commit.

## Overview

**Creative North Star: "The Light Table"**

Covers lie on a plain, even surface and are examined, like slides on a light table. The surface is black, white and grey, and
stays out of the way. The covers bring the color. What is wrong with an album stands right beside it, in amber.

The page is calm and answers at once. Most things only appear, fade or slide a little. A few moments get real care, because
they explain where something went. An icon or a movement must tell the person something: if it only decorates, leave it out.

**Key Characteristics:**

- No color of its own: a color on the page is a cover, a warning or an error. Only the log and the spectrum bring theirs along.
- Flat. Only what floats has a shadow.
- One typeface, few sizes, and weight instead of size for what matters in a line.
- Short, plain sentences.
- Everyone can use it. This comes before looks: see "Everyone can use it" in [UI.md](UI.md).

## Colors

Grey without a tint, from white to near black, and two colors that always mean something. Each name has a value for light
and one for dark (`-dark`). In the CSS they are the variables of Basecoat, such as `--muted`, and `--warning`, which is ours.

### Primary

- **Ink** (`primary`): the one filled button of a list, the chosen switch, the play button. Near black on light, near white on dark.

### Neutral

- **Table** (`background`) and **Margin** (`sidebar`): the surface, and the menu beside it.
- **Card** (`card`): notes, the player, menus, messages. In dark it is a step lighter than the table.
- **Text** (`foreground`) and **Quiet text** (`muted-foreground`): what one reads, and what explains it.
- **Shade** (`muted`): empty covers, badges, the bar of the tabs, a row under the pointer.
- **Edge** (`border`): lines between and around things. Fields have a stronger edge, as they must be found.

### Meaning

- **Amber** (`warning`): something needs a look: a suspect or missing song, a setting that was not saved.
- **Red** (`destructive`): an error, or a button that deletes.

### Named Rules

**The Covers Have The Color Rule.** The page takes no color from a cover, and has none that competes with one.

**The Never Alone Rule.** A color never says something alone: "Suspect" also has an icon and a word.

## Typography

**Body Font:** Geist. **Mono Font:** Geist Mono, only for the log. Both come with groovedex, never from another server.

### Hierarchy

- **Album** (600, 2.25rem): the title of an album.
- **Lyrics** (600, 1.75rem): lyrics that follow the song, 1.375rem on phones. Others are 1.25rem and normal.
- **Page** (600, 1.5rem): the one `h1` of a page.
- **Section** (500, 1rem): headings in a page.
- **Body** (400, .875rem): all else. What names a thing is 500, what explains it is quiet text.
- **Small** (500, .75rem): badges, counts, times.

Sizes are in `rem`, so that they follow the person's text size. Numbers that change in place, such as times, have figures of one width.

## Layout

- The menu is on the left (256 px, more with large text), the page beside it, at most 1600 px wide, with 32 px around it. The player
  lies below both.
- Distances: 4 px inside a line, 8 to 12 px between parts of a row, 14 to 16 px inside a card, 24 px between groups.
- Below 768 px the menu becomes a bar at the bottom, and menus open as a sheet from there. Below 1000 px, the groups of Settings have their title above them, not beside them.
- Look at 1440, 850 and 390 px. At 320 px nothing scrolls sideways.

## Elevation & Depth

Flat. Edges and a step of grey separate things.

**Shadow Vocabulary**

- **Over the page** (`0 8px 24px`, 25% to 35% black): menus and messages.
- **On a cover** (`0 2px 8px`, 30% black): the play button, which must be seen on any picture.

Dialogs have no shadow: the page behind them goes dark (65% black).

**The Floating Rule.** If it does not lie over something else, it has no shadow.

## Shapes

- 6 px for small things, 8 px for buttons, fields, covers in a list and the menu, 10 px for cards, dialogs and the cover of an album.
- Badges are pills. Round are only play, the marks on a cover and the switches.
- Covers are square and never cut in another shape. Edges are 1 px.

## Components

### Buttons and lists

- A list has one filled button at most, for the whole list. The buttons in its rows are `outline`. If there is one row
  only, its main action may be filled.
- One action looks the same in every list. What only takes a row off its list is `ghost` (“It’s fine”, “Hide”,
  “Not for me”, “Stop looking”, “Remove”) and comes first. The main action comes last, on the right.
- The text beside a heading begins with the count: “2 albums. …”.
- The label says what happens: "Remove 2 albums", not "OK".
- Rare or dangerous actions go into the menu at the end of the row. What deletes has `data-tone="danger"`.
- Give "Undo" where the action can be taken back. Ask first with `sure()` where it cannot.
- A row that leads to an album opens it wherever it is pressed. Pass the address to `item()` as `href`.
- Say why a button is off.
- Lists that can grow go through `begin()`: 200 rows, then "Show all".

### Icons

- Icons come from [Lucide](https://lucide.dev), as a `<symbol>` in `index.html`. Do not draw your own or mix sets.
- An icon stands beside its label. Only well-known actions go without one (play, close, more), and those need an
  `aria-label`.
- One action has one icon on every page. The list is `ACTIONS` in `parts.js`: `button()`, `link()` and `menu()` find the
  icon by the first words of the label. For a new action, add a line there, not an icon at the button.
- States have their icons in `SIGNS`, tools in `TOOLS`. Each card of Settings has one too, as `card()` in `settings.js`.
- No icons on headings, tabs, "Close", "Cancel" or "It's fine".

### Covers

An album is its cover, its title and what is wrong with it. The cover gets darker under the pointer, and its play button comes in.
Without a picture there is a record on a grey square.

### Tabs and the menu

The chosen one has a surface of its own, which glides from the one before.

## Motion

Movement shows what changed: where something came from, or where it went.

| What                                        | How long      |
| ------------------------------------------- | ------------- |
| Under the pointer, small fades              | 120 to 160 ms |
| Tabs, dialogs, the player, notices          | 120 to 200 ms |
| A switch, fields that come in, "Save"       | 160 to 180 ms |
| What glides to a new place, or closes a gap | 250 ms spring |
| A cover that opens its album                | 260 ms        |
| Progress bars                               | 400 ms        |
| Endless: the bars of the song, the spinners | While it runs |

**The Quiet Page Rule.** What one does many times a day only fades or slides a little. A few moments are highlights, such as albums that
glide to a new place and a cover that opens its album.

**The One Line Rule.** Each animation has one line that says what it explains. Without an answer it is not built. The maintainer approves
each one, and it stays only once it is polished.

- Things leave faster than they come, and use the curve `--ease`. Only what goes to a new place has a spring, from
  [Motion](https://motion.dev), as in `settle()`: it looks done after 250 ms, does not go too far, and keeps its speed when the place
  changes on the way. It goes above the rest as one solid card. What is new fades in from 40% within 140 ms, from 40 px away if it was
  in the list before. What leaves goes at once. For all else, CSS and `move()` are enough.
- Never make a click wait for an animation.
- When nothing changes, nothing moves, except while a song plays or a task runs.
- Effects under the pointer belong in `@media (hover: hover)`. A touch screen must reach the same action without them.
- With reduced motion nothing moves. How the code does that is under "Motion in code" in [UI.md](UI.md).

## Words

Short, plain sentences. Name the thing as the person knows it. Say what happened and what to do next. "The library cannot
be read" and "Try again", not an error code alone. A heading has a capital only at its start.

## Do's and Don'ts

Decided by the maintainer on 2026-12-27.

### Do:

- **Do** let covers be the only large color on the page.
- **Do** use amber only for what needs a look, and red only for errors and deleting.
- **Do** use zoom, tilt, lift, bounce, things that come in one after another and numbers that count up where they make a highlight
  clearer. They were banned before and are allowed now. The two rules under "Motion" hold for them too.

### Don't:

- **Don't** use glows or gradients.
- **Don't** blur what lies behind something.
- **Don't** take colors from covers.
- **Don't** add "sparkles", or anything else that only decorates.
