# Guidelines for the page

Rules for everyone who changes `src/groovedex/page/`, people and agents. They describe what the page does now, and
"Not met yet" says where it does not. If a change needs another rule, change the rule here in the same commit.

The aim: a calm page that answers at once. An icon or a movement must tell the person something. If it only decorates,
leave it out.

## Before you add something

1. The page is made with [Lit](https://lit.dev). Look for a part that exists: they are in `parts.js`, and `sure()` is in
   `boxes.js`, `say()` in `page.js`.

   | You need                               | Use                                             |
   | -------------------------------------- | ----------------------------------------------- |
   | A button, a link that looks like one   | `button()`, `link()`                            |
   | A button that puts a task in the queue | `ask()`: it also shows when the task is waiting |
   | A menu                                 | `menu()`                                        |
   | A row with a cover, text and actions   | `item()`, in a `section()`                      |
   | Tabs, a search field                   | `tabs()`, `finder()`                            |
   | A cover, or an icon in its place       | `art()`                                         |
   | A page with nothing to show            | `empty()`                                       |
   | A page that still loads                | `waiting()`                                     |
   | A question before something is lost    | `sure()`                                        |
   | A short message, with "Undo"           | `say()`, and `fail()` for an error              |

2. Take colors from the variables of Basecoat (`--muted`, `--border`, `--primary`) and our `--warning`. Never write a
   color for one theme only.
3. Write HTML only in templates of Lit: they escape every value. No `innerHTML`, and no text put together as HTML.
   A line of text is one value in its template, such as `${`Edit “${name}”`}`: in pieces, the spaces and the distance of
   the letters change.
4. Lit, Motion and uFuzzy (for the search) are the only libraries for scripts, in `vendor/`. Add no other one, no build step, and nothing from another server.
   The security policy in `ui.py` stays as it is.

## Where things are

All in `src/groovedex/page/`. A new file also goes into `PAGE_FILES` of `ui.py` and `MODULES` of `tests/page_script.py`.

| File                                                                                             | Holds                                                     |
| ------------------------------------------------------------------------------------------------ | --------------------------------------------------------- |
| `state.js`                                                                                       | What groovedex said, what the person typed, small helpers |
| `parts.js`                                                                                       | The parts of more than one section                        |
| `library.js`, `album.js`, `matches.js`, `inbox.js`, `discover.js`, `playlists.js`, `settings.js` | One section each: they return templates                   |
| `grid.js`                                                                                        | The lists of albums, drawn in parts                       |
| `boxes.js`                                                                                       | The dialogs                                               |
| `player.js`                                                                                      | The player and the lyrics                                 |
| `looks.js`                                                                                       | The choices in Accessibility, before the first drawing    |
| `page.js`                                                                                        | `draw()`, the task box, notices, requests, presses        |

## Icons

- Icons come from [Lucide](https://lucide.dev), as a `<symbol>` in `index.html`. Do not draw your own or mix sets.
- An icon stands beside its label. Only well-known actions go without one (play, close, more), and those need an
  `aria-label`.
- One action has one icon on every page. The list is `ACTIONS` in `parts.js`: `button()`, `link()` and `menu()` find the
  icon by the first words of the label. For a new action, add a line there, not an icon at the button.
- States have their icons in `SIGNS`, tools in `TOOLS`. Each card of Settings has one too, as `card()` in `settings.js`.
- No icons on headings, tabs, "Close", "Cancel" or "It's fine".

## Buttons and lists

- A list has one filled button at most, for the whole list. The buttons in its rows are `outline`. If there is one row
  only, its main action may be filled.
- The label says what happens: "Remove 2 albums", not "OK".
- Rare or dangerous actions go into the menu at the end of the row. What deletes has `data-tone="danger"`.
- Give "Undo" where the action can be taken back. Ask first with `sure()` where it cannot.
- A row that leads to an album opens it wherever it is pressed. Pass the address to `item()` as `href`.
- Say why a button is off.
- Lists that can grow go through `begin()`: 200 rows, then "Show all".

## Motion

Movement shows what changed: where something came from, or where it went.

| What                                        | How long      |
| ------------------------------------------- | ------------- |
| Under the pointer, small fades              | 120 to 160 ms |
| Tabs, rows that close, dialogs, the player  | 120 to 200 ms |
| A switch, fields that come in, "Save"       | 160 to 180 ms |
| Albums that glide to a new place            | About 300 ms  |
| A cover that opens its album                | 260 ms        |
| Progress bars                               | 400 ms        |
| Endless: the bars of the song, the spinners | While it runs |

- Things leave faster than they come, and use the curve `--ease`. Only what goes to a new place has a spring, from
  [Motion](https://motion.dev), as in `settle()`. For all else, CSS and `move()` are enough.
- Never make a click wait for an animation.
- Move only `transform`, `translate`, `scale`, `rotate` and `opacity`. Colors may fade. The row that closes and the
  progress bars are the exceptions.
- With reduced motion nothing moves. `looks.js` puts `data-still` on `<html>`, by the computer or by Settings, and one rule in `page.css` then stops all. Never ask for
  `prefers-reduced-motion` or `prefers-contrast` (`data-contrast="more"`) in CSS: the choice of the person would not count. In
  JavaScript, use `move()`, which checks it.
- Effects under the pointer belong in `@media (hover: hover)`. A touch screen must reach the same action without them.
- When nothing changes, nothing moves, except while a song plays or a task runs.

Do not add: covers that zoom or tilt, rows that lift, glows, gradients, blur, a bounce that one can count, cards that come in one after
another, numbers that count up, colors taken from covers, or "sparkles".

## Speed

- A page returns a template, and `draw()` puts it in place. Lit changes only what differs, so the focus, open menus and
  running animations stay. Do not write to `#view` yourself.
- Rows that come, go or change place need `kept()` and a key: `item()` has one. A row that moves would lose the focus, and
  `keepFocus()` gives it back.
- Leave work that nobody waits for to `afterFrame()`, in small parts. The albums do so in `grid.js`.
- Do not put a new element beside the list of albums, and write no rule that searches the whole page (`html:has(.x)`): with
  thousands of albums, each costs a tenth of a second.
- Show the result of a press at once. If groovedex must answer first, use `hold()`: the button shows that it works.
- Show what is known, and fill in the rest when it comes. No empty page while something loads.
- Think of 3000 albums. A search or a change to one album should take less than 0.1 s, and a whole page less than 0.3 s.

## Everyone can use it

This comes before looks and effects. If a design leaves someone out, it is the design that changes.

**The standard** is [WCAG 2.2](https://www.w3.org/TR/WCAG22/) of the W3C, also ISO/IEC 40500. All of level A and AA is a
must, on every page and in every state: both themes, dialogs, menus, errors, while something loads. Level AAA is the aim,
and the criteria marked AAA below are a must here too. The W3C itself says that AAA cannot be met for all content, and that
even AAA does not reach every person. So a report that someone cannot use something is a bug, whatever the standard says.

### See

| What                                                  | At least                      | WCAG        |
| ----------------------------------------------------- | ----------------------------- | ----------- |
| Text                                                  | 7:1 (large text 4.5:1)        | 1.4.6 (AAA) |
| Edges of fields, icons with a meaning, states, charts | 3:1 to what is beside them    | 1.4.11      |
| Text made larger                                      | 200%, and nothing is lost     | 1.4.4       |
| A window 320 px wide, which is also 400% zoom         | No scrolling sideways         | 1.4.10      |
| Wider lines, words and letters, set by the person     | Nothing is cut off or covered | 1.4.12      |

- Sizes of text, its lines, icons and what holds text are in `rem`, so that they follow the text size of the browser. Borders, gaps and
  covers are in `px`.
- The bars of a phone stay in view only while they take less than 40% of the window: `measureBars()` in `page.js`.
- A table of songs asks for its own width, in `rem` (`.fit`): with little room, note and quality stand below the title.
- Color is never the only sign: "Suspect" also has an icon and a word.
- A picture that says something has a text. One that only decorates is hidden from screen readers.

### Use

- Everything works with the keyboard alone, in the order in which one reads. The focus is never trapped, and stays where the
  person was, also after a redraw and on the way back.
- The focus is always seen: a ring of 2 px with 3:1 (2.4.13, AAA), and nothing covers what has it (2.4.12, AAA).
- Targets are at least 24 × 24 px with a mouse (2.5.8), and 44 × 44 px on a touch screen (2.5.5, AAA).
- What needs dragging, hovering or a gesture can also be done with a simple press (2.5.7).
- What appears under the pointer also appears with the focus. It stays while the pointer is on it, and Escape closes it.
- No shortcut is a letter alone. Nothing runs out of time. A message with an action stays long enough, or can be found again.
- The first Tab offers "Skip to the content".

### Understand

- Each button and field has a name of its own that begins with what is seen. `item()` adds the album or song to it.
- The page has one `h1`, and headings in order. The parts of the page are `nav`, `main`, `section`.
- Use the element of HTML that does the job. ARIA only for what HTML cannot say: no ARIA is better than bad ARIA.
- After a change of page the focus goes to its heading (`h1`), or to the link one came from: `land()` in `page.js`. A pressed tab keeps it. Not to
  `#view`: Orca says nothing when the focus goes from something in it to `#view` itself.
- What changes without a press is said through `#live`, and errors through `#alarm`, once and briefly. `#alarm` has
  `aria-live="assertive"` and no role: Orca with Firefox does not read a `role="alert"` that gets its text later.
- An error names the field, says what is wrong and how to put it right, and keeps what was typed.
- What deletes can be undone or asks first.
- Plain words. Explain FLAC, slskd, ReplayGain and the like where they first matter.

### Settings of the computer

The page follows them without being asked. For forced colors, take only `Canvas`, `CanvasText`, `GrayText` and `Highlight`, and look at
it in Firefox (Settings, "Contrast control", "Custom"): Chromium emulates the rules, not the colors.

| Setting                        | The page then                                                              |
| ------------------------------ | -------------------------------------------------------------------------- |
| `prefers-color-scheme`         | Is light or dark                                                           |
| `prefers-reduced-motion`       | Moves nothing. What the motion said is still shown                         |
| `prefers-contrast: more`       | Has black or white text, clear edges, and no text in grey                  |
| `forced-colors: active`        | Uses the colors of the person. Edges and focus do not depend on shadows    |
| `prefers-reduced-transparency` | Has solid backgrounds. Not every browser knows it, so nothing relies on it |
| Text size of the browser, zoom | Grows with them                                                            |

### Options of the page

Not everyone knows these settings or may change them. So Settings has "Accessibility", also reachable during the setup, with
theme, contrast, movement and text size. Each one begins with "As on the computer". They only add to the rules above, and
never stand in for them: the page is accessible with none of them touched.

### Not met yet

Last changed on 2026-12-27. Whoever repairs one takes it off this list. New work must not add to it.

- No person who uses a screen reader each day has tried the page. Orca with Firefox was tried by a script, without a voice
  (`specs/009-polish/findings.md`). NVDA, VoiceOver and Zen were not tried.

## Words

Short, plain sentences. Name the thing as the person knows it. Say what happened and what to do next. "The library cannot
be read" and "Try again", not an error code alone. A heading has a capital only at its start.

## Before you commit

1. Run the tests of the page:
   `uv run pytest tests/test_accessibility.py tests/test_everyone.py tests/test_redraw.py tests/test_lit.py tests/test_page.py`. They
   check the names of buttons, contrast, the size of targets, large text, 320 px, missing icons, the focus and redraws. They do not
   see how the page looks. A new section, dialog or state goes into `tests/page_scenes.py`, so that they see it.
2. Look at the page yourself: dark and light, at 1440, 850 and 390 px, with reduced motion, in Chromium and Firefox. Do
   not use your real library: groovedex may start tasks by itself.
3. Use what you changed with the keyboard alone, at 400% zoom, and with `forced-colors` and `prefers-contrast: more` switched
   on in the developer tools. For a new part also with a screen reader: Orca with Firefox. A tool alone cannot say that a page
   is accessible.
4. If you changed what a person can do, update [docs/page.md](docs/page.md).
