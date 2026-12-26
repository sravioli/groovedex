# Tasks: The whole page in Lit

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [contracts/parts.md](contracts/parts.md),
[quickstart.md](quickstart.md)

Each task from T006 on ends with: the tests of the page pass, pictures of before and after are the same, and one commit.
Paths without a folder are in `src/groovedex/page/`.

## Phase 1: Setup

- [x] T001 Time the page as it is, in `specs/008-lit-page/speed.py` and `quickstart.md`
- [ ] T002 Take pictures of every section, tab and dialog as they are, with the made-up library of `tests/test_accessibility.py`, in light and dark, at 1440, 850 and 390 px

## Phase 2: What all sections need

- [ ] T003 Teach the stand-in for Lit in `tests/page_script.py` `repeat` and the directive for data values
- [ ] T004 Add the shared parts of `contracts/parts.md` to `parts.js`, with a test of names and of values with `<` and quotes in `tests/test_accessibility.py`
- [ ] T005 Test redraws with the real Lit in `tests/test_redraw.py`: rows that go, come, change and change place; focus, caret, ticks, open menus and folds

## Phase 3: User Stories 1 and 2, the same page and as fast (P1)

**Independent test**: `quickstart.md`, all three parts.

- [ ] T006 [US1] Move Playlists to `playlists.js`: tools, the checked playlist, ListenBrainz, concerts, rules, files
- [ ] T007 [US1] Move Discover to `discover.js`: for you, albums you lack, an artist
- [ ] T008 [US1] Move the Inbox to `inbox.js`: now, past imports, other folders, replaced files
- [ ] T009 [US1] Move "Choose a match" and "Wrong match" to `matches.js`
- [ ] T010 [US1] Move the tabs of Library to `library.js`: needs attention, duplicates, checked, compared, left to rebuild, numbers, maintenance
- [ ] T011 [US1] Move the album to `album.js`
- [ ] T012 [US1] [US2] Move the album grid to `library.js`, with keys for groups and albums. The glide of `settle()` still works. Run `speed.py`
- [ ] T013 [US1] The maintainer tries all sections
- [ ] T014 [US1] Draw the navigation, the task box, the notices and the two error screens in `page.js` with Lit
- [ ] T015 [US1] Move the dialogs to `boxes.js`, all but the lines of the log
- [ ] T016 [US1] Move the player and the lyrics to `player.js`. `<audio>` stays in `index.html`

## Phase 4: User Story 3, one way to build the page (P2)

**Independent test**: a search for the old functions finds nothing.

- [ ] T017 [US3] Delete `e()`, `renew()`, `merge()`, `change()`, `subject()` and the parts for text from `page.js`. Keep of `keepFocus()` only what a test in Chromium needs
- [ ] T018 [US3] Update `UI-GUIDELINES.md` and the comments that speak of text

## Phase 5: The end

- [ ] T019 [US2] Run `speed.py` twice and add the times to `quickstart.md`
- [ ] T020 [US1] Run the full test suite, then the maintainer tries the page again

## Order

T003 to T005 come before every section. The sections follow each other, as each takes parts out of `page.js`. T012 is last of
them, because it has the most to lose. T017 needs all before it. 009 begins after T020.
