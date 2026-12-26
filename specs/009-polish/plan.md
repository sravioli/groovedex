# Implementation Plan: A page for everyone, polished

**Branch**: `lit` | **Date**: 2026-12-26 | **Spec**: [spec.md](spec.md)

## Summary

Four parts, each one ending with the maintainer: accessibility, the design rules, the review of each section, motion. The first is
planned in full here. What the third fixes, and which animations the fourth has, is chosen on the way, so their tasks
are added then.

## Technical Context

- **Language**: JavaScript modules and CSS in the browser, Python 3 for the server. No build step.
- **Libraries**: Lit 3.3.3 and Motion 15.0.3, in `vendor/` already. Motion (12 KB, MIT) is there for its springs: an animation that is
  interrupted goes on with its speed, which CSS cannot do. Nothing new.
- **Storage**: four choices in the `localStorage` of the browser, where the theme is already. Nothing in the files of groovedex, so there is
  no `data-model.md`; the names are in [contracts/looks.md](contracts/looks.md).
- **Tests**: pytest, with Node and Chromium. Firefox and Orca by hand.
- **Speed**: the limits of 008, by its `speed.py`.
- **Today**: measured in 111 scenes, in [research.md](research.md) 1.

## Constitution Check

| Principle               | Result                                                                                   |
| ----------------------- | ---------------------------------------------------------------------------------------- |
| I. Music is never lost  | No action changes                                                                        |
| II. beets is the engine | No change                                                                                |
| III. One behavior       | The options are about this browser only, so the command line has nothing to do with them |
| IV. Tests               | Each repair has a test that fails without it, where a test can see it (SC-006)           |
| V. Simple first         | One small script for the four options, one module for motion. No library for either      |
| VI. Accuracy            | No change                                                                                |
| Work straight on `main` | **Exception**, asked for by the user: one merge at the end of this feature               |

Checked again after the design: the same.

## Structure

```text
src/groovedex/page/
├── theme.js      # becomes looks.js: theme, contrast, movement and text size, before the first thing is drawn
├── moves.js      # new: all motion that JavaScript makes, taken out of page.js
├── settings.js   # gets the tab "Accessibility"
├── page.css      # sizes in rem, new colors, more contrast, forced colors, targets, 320 px
└── index.html    # "Skip to the content"
tests/
├── page_browser.py        # gets touch, forced colors and real keys
├── test_accessibility.py  # colors at 7:1, names
└── test_everyone.py       # new, in Chromium: contrast, targets, 320 px, large text, options, forced colors, skip link
DESIGN.md         # new, in the root: look, motion, icons, feel
specs/009-polish/
├── wcag.md       # each criterion, and how it is met
├── findings.md   # for each section: what was found, and what the maintainer chose
└── motion.md     # for each animation: what it explains, and when it was approved
```

## Order

### A. Everyone can use it

1. **Measure**: `test_everyone.py` goes through the sections and dialogs and finds what research 1 lists. What fails is
   marked as expected, with the task that repairs it.
2. **Colors**: text at 7:1 in both themes (research 2). The maintainer has seen pictures of before and after.
3. **Sizes**: text in `rem`, targets of 44 px on touch screens, the album page and the Inbox at 320 px. Forced colors and less
   transparency.
4. **Keyboard and screen reader**: "Skip to the content", the order of headings, what is said, then each main task with the keyboard. Each
   criterion of WCAG 2.2, one by one. Then each main task with Orca.
5. **Options**: `looks.js`, the tab "Accessibility", also in the setup. More contrast.
6. *The maintainer tries it.*

### B. The rules

`DESIGN.md` is written from the page as it is then, with the rules of `UI-GUIDELINES.md` for look, motion and icons moved into it. *The
maintainer decides on each ban.*

### C. Each section

In this order: Library, album, Inbox, matches, Discover, Playlists, Settings and setup, player and lyrics, dialogs, what is around the
page. For each: look at it with the rules of `DESIGN.md` and the review of Impeccable, write the findings with pictures, *the maintainer
chooses*, build, pictures of before and after, *the maintainer approves*.

### D. Motion

1. `moves.js` takes over what `page.js` has, with no change that is seen ([contracts/moves.md](contracts/moves.md)).
2. The album glide, until *the maintainer approves it*.
3. Each other animation in the same way, one at a time. The candidates are in research 7.

### The end

All tests, both browsers, the timings, the last look at the whole page, then one merge into `main`.

After each step all tests pass and a commit follows. From A on, the pictures of 008 are no longer the same: each step says which should
differ, and any other difference is a mistake.
