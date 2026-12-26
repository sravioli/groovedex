# Tasks: The whole page in Lit

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [contracts/parts.md](contracts/parts.md),
[quickstart.md](quickstart.md)

**Tests**: asked for by the constitution (IV) and by SC-001.

**Format**: `[ID] [P?] [Story] Description`. **[P]**: needs no unfinished task and touches no file of one.

**Paths**: `page/` stands for `src/groovedex/page/`.

**A task that moves something is done when** its text version is gone from `page/page.js` if nothing else calls it; a new file is
in `PAGE_FILES` (`src/groovedex/ui.py`), `MODULES` (`tests/page_script.py`) and the list in `tests/test_groovedex.py`;
`pictures.py` finds no difference to T002; all tests and ruff pass (`quickstart.md`, part 1), with the policy in `ui.py` as it was (FR-004); nothing joins "Not met yet" in
`UI-GUIDELINES.md` (FR-010); and it is committed. What was
broken before goes to `specs/008-lit-page/found.md` (FR-008).

## Phase 1: Setup

**Purpose**: know how the page is, to compare with later.

- [x] T001 Time the page with 3000 albums, in `specs/008-lit-page/speed.py`, and write the times to `specs/008-lit-page/quickstart.md`
- [x] T002 Write `specs/008-lit-page/pictures.py`: it opens each section, tab and dialog, the player, the lyrics, the setup and the two error screens in Chromium, with the made-up answers of `tests/test_accessibility.py`, a fixed clock and no motion. It saves a picture of each in light and dark, at 1440, 850 and 390 px, and once what a screen reader gets (the accessibility tree of Chromium) as text, to a folder outside the repository. Then it names what differs from an earlier folder. Run it twice without a change: nothing may differ. Keep the first run as "before"

---

## Phase 2: Foundation

**Purpose**: what every section needs. No section moves before this is done. It begins when the maintainer has approved the spec
and the plan.

- [x] T003 Rename the functions for text in `page/page.js` that have the name of a shared part, such as `button` to `buttonText`, and `nothing` to `nothingFits`, with their callers there and in `tests/test_accessibility.py` (FR-005, research 7)
- [x] T004 Change the stand-in in `tests/page_script.py`: `render` writes to the element that it gets, not always to `#view`; `repeat`, `guard` and the directive for attributes give text; all modules share one scope, and a name that is in two of them is an error. For that, use another name for `section` in `page/settings.js`
- [x] T005 Add the parts of `contracts/parts.md` to `page/parts.js`, and use them in `page/settings.js`. In `page/page.js`, a picture that fails gets `hidden` (research 11). In `tests/test_accessibility.py`, test the name of a button in a row, and values with `<`, `&` and quotes as text and in attributes
- [x] T006 Let `askFacts` in `page/page.js` start the requests of `match`, `rematch` and `discover`, and work out `onShow` and `form.kind` (research 10). Test in `tests/test_accessibility.py` that a draw of these pages asks once, also after a second draw
- [x] T007 Test the parts with the real Lit in `tests/test_redraw.py`: a row goes, comes, changes, and changes place, and keeps its element (FR-003); the focus, the caret, a tick, an open menu and open "More options" stay; a redraw waits while a button is pressed; a picture that failed stays an icon; a button that `hold()` switched off is as the template says afterwards. Keep the tests of `renew()` until T023

**Checkpoint**: the page looks the same, and both ways to draw work beside each other.

---

## Phase 3: User Story 1 - The page works as before (P1), first the sections

**Goal**: each section is a template in a file of its own.

**Independent test**: parts 1, 3 and 4 of `quickstart.md`. Each task also adds a pass through its section to `tests/test_lit.py`.

With the first section that needs it, a part that several sections use goes to `page/parts.js`: `waitNote`, `columns`, `dots`,
`picturesOf`, `ask`, `copyOf`, `betterOf`, `songsOf`, `findMissing`, `noKey`, `searchFor`, `hear`, `firstOf`, `rest`, `begin`,
`tool`, `rare`, `field`, `choice`, `files`, `lastOf`, `nothingFits`. A value or a question about it that several sections need goes to
`page/state.js` (research 6).

- [x] T008 [US1] Move Playlists to `page/playlists.js`: `playlist`, `songLists`, `result`, `fromConcert`, `recommended`, `playlistTools`. Take out `part`, if nothing uses it
- [x] T009 [US1] Move Discover to `page/discover.js`: `discover`, `forYou`, `lackingAlbums`, `listenTo`, `LOADING`. Key of a release or an artist: its ID
- [x] T010 [US1] Move the Inbox to `page/inbox.js`: `inbox`, `importRows`, `onTheWay`, `lookingRows`, `imports`, `replaced`, `otherFolders`, `hearOld`. Key of a row: its folder, or the ID of the download
- [x] T011 [US1] Move the choice of a release to `page/matches.js`: `match`, `rematch`, `releases`, `reasonsOf`
- [x] T012 [US1] Move the tabs of Library to `page/library.js`: `attention`, `duplicates`, `checkedLibrary`, `compared`, `numbers`, `maintenance`, "Left to rebuild", `libraryTabs`, `noLibrary`. Key of a row: the path or the folder
- [x] T013 [US1] Move the album to `page/album.js`: `album`, `creditRows`, `marksOf`, `hearFrom`. Test in `tests/test_lit.py`, with motion, that a redraw waits while a cover moves to its album

**Checkpoint**: all but the album grid.

---

## Phase 4: User Story 2 - A large library stays fast (P1)

**Goal**: the album grid is drawn by Lit, and each step is within its limit (SC-002).

**Independent test**: `specs/008-lit-page/speed.py`, which names the steps over their limit.

- [x] T014 [US2] Move the album grid to `page/library.js`: the rest of `library`, `hearCover`, `helpToSearch`, `saveRule`, `songsThatFit`. Key of an album: its ID; of a group: its name. Test in `tests/test_lit.py`, with motion, that albums still begin to glide after a search (FR-006)
- [x] T015 [US2] Let `specs/008-lit-page/speed.py` stop the clock when the first screen has the right albums, not when some came or went, and then check that all the others arrive
- [x] T016 [US2] Bring each step within its limit in `page/library.js`: first the screen, then the rest in small parts (research 9), and `guard` for a redraw without news (research 12). Test in `tests/test_lit.py` that all albums arrive, that the next key ends the parts of the old search, and that the way back finds its place
- [x] T017 [US2] In `page/page.js`, take the pause of 120 ms away from `find` and `inbox`, except for a search with a field (FR-009). While a letter is being composed, still nothing is searched. Test both in `tests/test_lit.py`. Then run `speed.py` twice and add the times to `specs/008-lit-page/quickstart.md`

---

## Phase 5: User Story 1, around the sections

**Goal**: everything else that changes on the page is a template too.

**Independent test**: `quickstart.md`, part 4, steps 1, 4 and 6.

- [x] T018 [US1] **The maintainer tries all sections.** Add what they find to `specs/008-lit-page/tasks.md` as new tasks, before going on
- [x] T018a [US2] Found by the maintainer: opening an album, the way back and the tabs of Library are slow, in Firefox above all. The albums stay in their place, hidden, while another page is shown (`draw`); the play button needs no container; long lists begin with 40 rows (`firstOf`); no rule of `page.css` or `basecoat.css` searches the whole page. Tests in `tests/test_lit.py`
- [x] T018b [US2] Found by the maintainer: after a search, an album from further down the list only fades in, and does not glide. Chosen: it glides in over 64 px from the side where it was, and fades in (`settle`). Tests in `tests/test_lit.py`
- [x] T018d [US2] Found by the maintainer: closing an album is still not snappy. `page/grid.js`: the list of the whole library stays, folded, and a search, a filter or another tab gets a list of its own; what nobody waits for is done in small parts, one for each frame. Tests in `tests/test_lit.py`
- [ ] T018c [US2] Let `specs/008-lit-page/speed.py` time Firefox too, with covers, and with the time until an album has opened
- [x] T019 [US1] Draw in `page/page.js` with Lit: the navigation, the task box of `drawJob`, the notice of `say`, "groovedex is not running" in `draw`, "The library cannot be read" in `load`, and what is there before the first answer. Test in `tests/test_lit.py` that groovedex goes away and comes back, and that a first load that fails can be tried again
- [x] T020 [US1] Move the dialogs to `page/boxes.js`: `openProblems`, `openSpectrum`, `openScans`, `sure`, `drawEdit`, `drawCovers`, `openOptions`, `drawTags`, `drawSongs`. The lines of the log stay as they are (FR-001). Test in `tests/test_lit.py` that a dialog opened twice shows the second thing, and that "Cancel" of `sure` does nothing
- [x] T021 [US1] Move the player and the lyrics to `page/player.js`: `playSong`, `closePlayer`, `showTime`, `showPlaying`, `showVolume`, `lyricsOf`, `showLyrics`, `translateLyrics`, `hideLyrics`, `followLyrics`. `<audio>` stays in `page/index.html`; `showTime` and `followLyrics` still write by themselves (FR-001). Test in `tests/test_lit.py` that a song plays on when the section changes

**Checkpoint**: nothing calls the functions for text any more.

---

## Phase 6: User Story 3 - One way to build the page (P2)

**Goal**: the old way is gone.

**Independent test**: `grep -nE "\b(e|renew|merge|change|subject|named)\(|Text\(|innerHTML" src/groovedex/page/*.js` finds only
what this phase says may stay.

- [x] T022 [US3] Test in `tests/test_redraw.py`, with the real Lit, when the focus is lost without `keepFocus()`. Then keep of `keepFocus()`, `sign` and `twin` in `page/page.js` only what such a test needs
- [x] T023 [US3] Delete `e()`, `named()`, `renew()`, `merge()`, `change()`, `subject()`, and the parts for text from `page/page.js` (`host` stays: it is the box that a page is drawn in), and what tests them or stands in for them from `tests/test_redraw.py` and `tests/test_accessibility.py` (SC-001)
- [x] T024 [US3] Update `UI-GUIDELINES.md`: the table of parts, the rule about `e()`, "Speed", and where each section is

---

## Phase 7: The end

- [ ] T025 Go through all of `specs/008-lit-page/quickstart.md`, by eye in Chromium and Firefox. Add the last times to it
- [ ] T026 Look for what is no longer true in `docs/page.md`, `README.md` and `PRODUCT.md`. They describe what a person sees, so little should change
- [ ] T027 **The maintainer tries the page.** Write the result to `specs/008-lit-page/spec.md` as its status

---

## Order

- One task after the other, in the order of the list. Each one changes `page/page.js` or needs the one before, so none has [P].
- T002 is needed before the first change of `page/`.
- The simple sections come first; the grid is last, as it has the most to lose. T014 needs T012, which makes `page/library.js`.
- User Story 3 needs all of User Stories 1 and 2.
- 009 begins after T027. Nothing is merged into `main` before the end of 009.

## Smallest useful step

T002 to T008: one section in Lit beside the old ones shows whether the parts, the tests and the pictures work. If they do
not, the plan changes there, not after six sections.
