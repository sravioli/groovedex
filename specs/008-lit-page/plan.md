# Implementation Plan: The whole page in Lit

**Branch**: `lit` | **Date**: 2026-12-26 | **Spec**: [spec.md](spec.md)

## Summary

The shared parts become Lit templates, then each section moves in a commit of its own, then what is around the sections. The
old code for text goes when nothing uses it. 009 (fix, polish and motion) begins after that, and both are merged into `main`
together.

## Technical Context

- **Language**: JavaScript modules in the browser, Python 3 for the server. No build step.
- **Libraries**: Lit 3.3.3 and Motion 15.0.3, both in `vendor/` already. Nothing new.
- **Storage**: no change. So there is no `data-model.md`.
- **Tests**: pytest, which runs the page in Node with a stand-in for Lit, and in Chromium with the real one.
- **Speed**: a search in 0.1 s, a whole page in 0.3 s, with 3000 albums. The page misses both today
  ([quickstart.md](quickstart.md)). 008 must meet them, with 10% leeway (SC-002).
- **Size**: `page.js` has 1808 lines and 247 uses of `e()`.

## Constitution Check

| Principle                | Result                                                                             |
| ------------------------ | ---------------------------------------------------------------------------------- |
| I. Music is never lost   | No action changes. The questions before a removal are tested                       |
| II. beets is the engine  | No change                                                                          |
| III. One behavior        | The page sends the same requests                                                   |
| IV. Tests                | The tests of the page stay, and each section gets a pass in Chromium               |
| V. Simple first          | Deletes the own code for escaping and redraws. No components, no state library     |
| VI. Accuracy             | No change                                                                          |
| Work straight on `main`  | **Exception**, asked for by the user: work on `lit`, one merge after 009           |

Nothing else is worked on until then (FR-007), so `main` stays as it is and the merge has no conflicts.

## Structure

```text
src/groovedex/page/
├── page.js       # state, requests, events, the draw
├── parts.js      # what sections share
├── settings.js   # done
├── playlists.js, discover.js, inbox.js, matches.js, library.js, album.js
├── boxes.js      # the dialogs
└── player.js     # the player and the lyrics
tests/
├── page_script.py    # the stand-in for Lit learns what the sections use
├── test_redraw.py    # with the real Lit
└── test_lit.py       # one pass through each section
```

A new file also joins `PAGE_FILES` in `ui.py`, `MODULES` in `page_script.py` and the list in `test_groovedex.py`.

## Order

1. Shared parts, and the test of redraws with the real Lit.
2. Playlists, Discover, Inbox, matches, the other tabs of Library, album, album grid.
3. Navigation, task box, notices, the two error screens, dialogs, player, lyrics.
4. Delete the old code. Update `UI-GUIDELINES.md`.

After each section: the tests of the page, and pictures of before and after. After steps 2 and 4 the maintainer tries it.
Decisions are in [research.md](research.md), the parts in [contracts/parts.md](contracts/parts.md).
