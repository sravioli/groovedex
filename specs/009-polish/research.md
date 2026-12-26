# Research: A page for everyone, polished

## 1. Where the page is today

Measured on 2026-12-26 in the 111 scenes of `specs/008-lit-page/pictures.py`, in Chromium, with axe-core and with checks of our own. Axe
is not part of the project: it was run from outside.

| What                                  | Found                                                                                                        |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Text at 4.5:1 (AA)                    | Met everywhere                                                                                               |
| Text at 7:1 (AAA), light              | Missed in all scenes: grey 4.7, amber 5.0                                                                    |
| Text at 7:1 (AAA), dark               | Missed in 30 scenes: grey on cards 6.9, red 6.9                                                              |
| Edges of fields at 3:1                | Met. `UI-GUIDELINES.md` says 1.3:1, which is no longer true                                                  |
| Edges of outlined buttons             | 1.3 (light), 1.5 (dark): see 3                                                                               |
| 320 px wide                           | The album page is 370 px wide because of its table of songs, and the Inbox because of a download in progress |
| Text size of the browser              | About half of the texts do not follow: 23 rules have sizes in `px`                                           |
| Targets on a phone                    | 40 px high almost everywhere, some links 18 px                                                               |
| Order of headings                     | A level is left out in 3 scenes                                                                              |
| Names of buttons, roles, the language | Nothing found                                                                                                |

## 2. Colors

| Text         | Today     | New       | On white or black | On cards | On the grey of chips |
| ------------ | --------- | --------- | ----------------- | -------- | -------------------- |
| Grey, light  | `#737373` | `#525252` | 7.8               | 7.8      | 7.2                  |
| Amber, light | `#b45309` | `#8a3b0c` | 7.7               | 7.7      | 7.1                  |
| Red, light   | `#e7000b` | `#a51515` | 7.7               | 7.7      | 7.1                  |
| Grey, dark   | `#a1a1a1` | `#b3b3b3` | 9.4               | 8.6      | 7.2                  |
| Red, dark    | `#ff6467` | `#ff8a8c` | 8.7               | 7.9      | 6.7, not used there  |
| Amber, dark  | `#fbbf24` | stays     | 11                | 10.7     | 9.1                  |

The variables of Basecoat change in `page.css`, not in `vendor/`, so an update of Basecoat keeps working.
Rejected: these colors only with the option for more contrast. The page must be readable with no option touched (FR-003).

## 3. Edges of buttons

They stay soft. WCAG 1.4.11 asks for 3:1 only for what is needed to recognise something, and a button has its label. With 3:1 on each,
a list of twenty rows becomes a grid of boxes, and the main button no longer stands out. With more contrast they get the full edge.
The fields keep their 3:1, as an empty field has nothing else.

## 4. The options

- `theme.js` runs before the first thing is drawn, and grows to all four: a class or attribute on `<html>` for each.
- CSS cannot ask a media query about a choice made on the page. So the script writes the result, from the option or else from the computer,
  and the CSS asks only for that: `html[data-still]` in place of `prefers-reduced-motion`, `html[data-contrast]` in place of
  `prefers-contrast`. Rejected: each rule twice.
- Text size sets the size of `<html>` in percent, on top of that of the browser: 100, 115, 130, 150 or 200%.
- Another tab follows by the event `storage`.
- Basecoat has 31 rules of its own for less movement. They ask the computer, so the option "Full" would not win there. For the parts
  that the page uses, the copy in `vendor/` asks for `data-still` too. It is changed already, and `LICENSES.txt` says how.
- `forced-colors` and `prefers-reduced-transparency` stay media queries: they have no option.

## 5. Sizes

- Text, the height of its lines and what holds it in `rem`; borders, gaps and covers stay in `px`. Line heights in `px` would let large
  text overlap. At 100% nothing changes, so the pictures must be the same.
- 44 px for `pointer: coarse`, not for narrow windows: a narrow window on a computer has a mouse.
- The table of songs at 320 px: the quality goes below the title, as other details do already.

## 6. Checks without a new dependency

`test_everyone.py` has the few checks that matter here: contrast of each text on what is behind it, height of targets, width of the page,
growth of the text. They found the same as axe for contrast. Rejected: axe in `vendor/` for tests (0.5 MB, and a second way to update
libraries). It is run by hand from outside at the end of A and at the end of the feature.

Emulated touch, forced colors and real key presses need the protocol of the browser, which `checked()` of `tests/page_browser.py` does not
speak. `pictures.py` and `speed.py` do, by Node. The tests get a small driver of the same kind.

A screen reader cannot be tested by a script in a way that says how it is to use. Orca with Firefox is tried by hand for each main task.

## 7. Motion

- What exists: the album glide, the cover that opens an album, the marks of tabs and sections, a row that closes, notices.
- `close()` makes the press wait 180 ms for the row to go. It is replaced: the row goes at once and the others glide up.
- Candidates, each with what it explains: Inbox rows between their groups (where it went), the queue (what is next), Needs attention
  and duplicates (what is done), Discover (hidden or saved for later). The maintainer may drop or add some.
- Rejected: View Transitions for lists. They take a picture of the page, block it meanwhile, and cannot be interrupted.
- The lists of albums are drawn in parts (`grid.js`) and only what is on the screen is measured. A new animation must not change that.
