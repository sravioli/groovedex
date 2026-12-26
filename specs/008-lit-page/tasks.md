# Tasks: The whole page in Lit

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [contracts/parts.md](contracts/parts.md),
[quickstart.md](quickstart.md)

**Tests**: asked for by the constitution (IV) and by SC-001.

**Format**: `[ID] [P?] [Story] Description`. **[P]**: can be done beside the other tasks marked so in its phase.

**Paths**: `page/` stands for `src/groovedex/page/`.

**A task that moves something is done when** its text version is gone from `page/page.js` if nothing else calls it, a new
file is in `PAGE_FILES` (`src/groovedex/ui.py`), `MODULES` (`tests/page_script.py`) and the list in
`tests/test_groovedex.py`, the tests of the page pass, the pictures are the same as those of T002, and it is committed.
What was broken before goes to `specs/008-lit-page/found.md` (FR-008).

## Phase 1: Setup

**Purpose**: know how the page is, to compare with later.

- [x] T001 Time the page with 3000 albums, in `specs/008-lit-page/speed.py`, and write the times to `specs/008-lit-page/quickstart.md`
- [ ] T002 Write `specs/008-lit-page/pictures.py`: it opens each section, tab and dialog in Chromium with `STATE` of `tests/test_accessibility.py`, in light and dark, at 1440, 850 and 390 px, without motion, saves the pictures to a folder outside the repository, and names those that differ from an earlier folder. Run it once for the pictures of before

---

## Phase 2: Foundation

**Purpose**: what every section needs. No section moves before this is done.

- [ ] T003 Rename the functions for text in `page/page.js` that have the name of a shared part, such as `button` to `buttonText`, with their callers there and in `tests/test_accessibility.py`. Then parts and text can be used beside each other (FR-005)
- [ ] T004 Change the stand-in in `tests/page_script.py`: `render` writes to the element that it gets, not always to `#view`; `repeat` and the directive for data values give text; all modules share one scope, so that a value that changes later is seen by each of them. For that, give the functions inside `page/settings.js` that share a name with a part another one, or use the part
- [ ] T005 Add the parts of `contracts/parts.md` to `page/parts.js`: the directive for data values, `button`, `link`, `menu`, `art`, `item`, `section`, `note`, `head`, `tabs`, `finder`, `empty`, `waiting`. Use them in `page/settings.js`. In `tests/test_accessibility.py`, test the name of a button in a row, and values with `<`, `&` and quotes as text and in `data-…`
- [ ] T006 [P] Test the parts with the real Lit in `tests/test_redraw.py`: a row goes, comes, changes, and changes place; the focus, the caret, a tick, an open menu and open "More options" stay. Keep the tests of `renew()` until T020

**Checkpoint**: the page looks the same, and both ways to draw work beside each other.

---

## Phase 3: User Story 1 - The page works as before (P1), first the sections

**Goal**: each section is a template in a file of its own.

**Independent test**: parts 1 and 3 of `quickstart.md`. Each task also adds a pass through its section to `tests/test_lit.py`.

A helper that several sections use goes to `page/parts.js` with the first of them. A shared value goes to `page/state.js` with
the function that sets it, only when a section needs it (research 6).

- [ ] T007 [US1] Move Playlists to `page/playlists.js`: `playlist`, `songLists`, `result`, `fromConcert`, `recommended`, `playlistTools`, `tool`, `rare`, `field`, `choice`, `files`, `lastOf`
- [ ] T008 [US1] Move Discover to `page/discover.js`: `discover`, `forYou`, `lackingAlbums`, `listenTo`, `LOADING`. Key of a release or an artist: its ID
- [ ] T009 [US1] Move the Inbox to `page/inbox.js`: `inbox`, `importRows`, `onTheWay`, `lookingRows`, `imports`, `replaced`, `otherFolders`, `hearOld`. Key of a row: its folder, or the ID of the download
- [ ] T010 [US1] Move the choice of a release to `page/matches.js`: `match`, `rematch`, `releases`, `reasonsOf`
- [ ] T011 [US1] Move the tabs of Library to `page/library.js`: `attention`, `duplicates`, `checkedLibrary`, `compared`, `numbers`, `maintenance`, "Left to rebuild", `libraryTabs`. Key of a row: the path or the folder
- [ ] T012 [US1] Move the album to `page/album.js`: `album`, `creditRows`, `marksOf`, `hearFrom`

**Checkpoint**: all but the album grid.

---

## Phase 4: User Story 2 - A large library stays fast (P1)

**Goal**: the album grid is drawn by Lit, and each step is within its limit (SC-002).

**Independent test**: `specs/008-lit-page/speed.py`, which names the steps over their limit.

- [ ] T013 [US2] Move the album grid to `page/library.js`: the rest of `library`, `hearCover`, `helpToSearch`, `saveRule`, `songsThatFit`, `rest`, `noLibrary`. Key of an album: its ID; of a group: its name. The glide of `settle()` in `page/page.js` still works
- [ ] T014 [US2] Bring each step of `specs/008-lit-page/speed.py` within its limit in `page/library.js`, as in research 9: first the screen, then the rest in small parts. In `page/page.js`, take the pause of 120 ms away from `find` and `inbox`, except for a search with a field (FR-009). Test in `tests/test_lit.py` that all albums arrive, that the next key ends the parts of the old search, and that the way back finds its place. Add the times of two runs to `specs/008-lit-page/quickstart.md`
- [ ] T015 [US1] **The maintainer tries all sections.** Write what they find to `specs/008-lit-page/tasks.md` as new tasks

---

## Phase 5: User Story 1, around the sections

**Goal**: everything else that changes on the page is a template too.

**Independent test**: `quickstart.md`, part 3, steps 1, 4 and 6.

- [ ] T016 [US1] Draw in `page/page.js` with Lit: the navigation, the task box of `drawJob`, the notice of `say`, "groovedex is not running" in `draw`, "The library cannot be read" in `load`, and what is there before the first answer
- [ ] T017 [US1] Move the dialogs to `page/boxes.js`: `openProblems`, `openSpectrum`, `openScans`, `sure`, `drawEdit`, `drawCovers`, `openOptions`, `drawTags`, `drawSongs`. The lines of the log stay as they are (FR-001). Test in `tests/test_lit.py` that a dialog opened twice shows the second thing, and that "Cancel" of `sure` does nothing
- [ ] T018 [US1] Move the player and the lyrics to `page/player.js`: `playSong`, `closePlayer`, `showTime`, `showPlaying`, `showVolume`, `lyricsOf`, `showLyrics`, `translateLyrics`, `hideLyrics`, `followLyrics`. `<audio>` stays in `page/index.html`, and `followLyrics` still lights the words by itself

**Checkpoint**: nothing calls the functions for text any more.

---

## Phase 6: User Story 3 - One way to build the page (P2)

**Goal**: the old way is gone.

**Independent test**: `grep -nE "\b(e|renew|merge|change|subject|named)\(|Text\(|innerHTML" src/groovedex/page/*.js` finds only
what this phase says may stay.

- [ ] T019 [US3] Test in `tests/test_redraw.py`, with the real Lit, when the focus is lost without `keepFocus()`. Then keep of `keepFocus()`, `sign` and `twin` in `page/page.js` only what such a test needs
- [ ] T020 [US3] Delete `e()`, `named()`, `renew()`, `merge()`, `change()`, `subject()`, the parts for text and `host` from `page/page.js`, and what tests them or stands in for them from `tests/test_redraw.py` and `tests/test_accessibility.py`
- [ ] T021 [P] [US3] Update `UI-GUIDELINES.md`: the table of parts, the rule about `e()`, "Speed", and where each section is

---

## Phase 7: The end

- [ ] T022 Go through all of `specs/008-lit-page/quickstart.md`: tests, speed twice, and by eye in Chromium and Firefox. Add the last times to it
- [ ] T023 Run the full test suite (`uv run --with pytest-xdist pytest -q -n auto`) and `uv run ruff check .`, and look for Lit in `docs/page.md` and `README.md`, which describe only what a person sees and should need no change
- [ ] T024 **The maintainer tries the page.** Write the result to `specs/008-lit-page/spec.md` as its status

---

## Order

- Phase 1, then 2, then the rest. T002 is needed before the first change of `page/`.
- T003, T004 and T005 follow each other. T006 can be written beside T005.
- T007 to T013 follow each other, because each takes code out of `page/page.js`. The simple ones come first; the grid is last, as
  it has the most to lose.
- User Story 2 needs the parts and T011, which makes `page/library.js`. User Story 3 needs all of User Stories 1 and 2.
- T021 can be done beside T020.
- 009 begins after T024. Nothing is merged into `main` before the end of 009.

## Smallest useful step

Phases 1 and 2 and T007: one section in Lit beside the old ones shows whether the parts, the tests and the pictures work. If
they do not, the plan changes there, not after six sections.
