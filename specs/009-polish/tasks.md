# Tasks: A page for everyone, polished

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: asked for by the constitution (IV) and SC-006. Each test is written first and fails before its repair.

Files are in `src/groovedex/`, unless they begin with `tests/`, `specs/` or are in the root. Each task ends with all tests, ruff and
one commit on `lit`; one that touches `draw()`, `page/grid.js`, `page/library.js` or `page/page.css` also with
`specs/008-lit-page/speed.py` (FR-010). A task that changes a rule changes it in `UI-GUIDELINES.md` or `DESIGN.md` too. A task that changes what is seen says so; any other difference in the pictures of
`specs/008-lit-page/pictures.py` is a mistake.

**Gates**: a task in bold waits for the maintainer. Nothing after it begins before the answer, unless the task says so.

## Phase 1: Setup

- [X] T001 Take the pictures of before with `specs/008-lit-page/pictures.py`, in a folder outside the repository, and copy the list "Not met yet" of `UI-GUIDELINES.md` with the numbers of research 1: its line about the edges of fields is no longer true and goes

---

## Phase 2: Foundations

**Purpose**: the measure that all repairs are tested with.

- [X] T002 Add to `tests/page_browser.py` a way to drive Chromium by its protocol, as `specs/008-lit-page/pictures.py` does: width, emulated touch, forced colors, contrast, movement, theme, and real key presses. One browser serves all checks of a test file, so that they stay within a minute
- [X] T003 Create `tests/test_everyone.py`: with that driver it opens each section, the setup, an album, a match, the lyrics and each dialog, in both themes, and gives back for each what is below the limits of "Everyone can use it" in `UI-GUIDELINES.md`: contrast of each text on what is behind it, edges of fields, height and width of targets with a coarse pointer, width of the page at 320 px, texts that are cut off or do not grow at 200%, and texts cut off with the distances of lines, words and letters of WCAG 1.4.12. Each limit is a test of its own. Those that fail are marked `xfail(strict=True)` with the task that repairs them

**Checkpoint**: the tests find what research 1 lists.

---

## Phase 3: User Story 1 - Everyone can use the page (P1)

**Goal**: WCAG 2.2 A and AA everywhere, and the AAA of `UI-GUIDELINES.md`, with no option touched.

**Independent test**: the main tasks of quickstart 2, by keyboard, with a screen reader, at 400% zoom and with forced colors.

- [X] T004 [US1] Set the colors of research 2 in `page/page.css`, for `--muted-foreground`, `--warning` and `--destructive` in both themes. Edges of buttons stay as they are (research 3). Raise the limit in `test_small_text_can_be_read` of `tests/test_accessibility.py` to 7. Seen: grey, amber and red texts
- [X] T005 [US1] Write the sizes of text in `page/page.css` in `rem`, with their line heights, and the widths and heights that hold text (`#side`, `.brand`, `#player`, `--bar`, tabs, buttons). Borders, gaps and covers stay in `px` (research 5). Seen: nothing at 100%
- [X] T006 [US1] At 200% text size, and with the distances of WCAG 1.4.12, repair in `page/page.css` what is cut off or covered in each section, dialog, the side and the player, at 1440 and 390 px. Seen: only with large text
- [X] T007 [US1] Repair 320 px in `page/page.css`: the table of songs of an album, with the quality below the title (`page/album.js`), and a download in progress in the Inbox. Long names break. Seen: only below 390 px
- [X] T008 [US1] Give each target 44 × 44 px with `pointer: coarse` in `page/page.css`, also links in rows, tick boxes and the stars. Links within a sentence may stay smaller (WCAG 2.5.5 allows it). With a mouse at least 24 × 24 px. Seen: only on touch screens
- [X] T009 [US1] Add `forced-colors: active` and `prefers-reduced-transparency` to `page/page.css`: edges, focus, the chosen tab and section, switches, sliders, progress and the sung word are seen without a background or a shadow. Test with emulated forced colors in `tests/test_everyone.py`
- [X] T010 [US1] Add "Skip to the content" to `page/index.html` as the first thing that Tab reaches. It moves the focus to `#view` and leaves the address alone, as the address chooses the section. Repair the order of headings in "Albums you lack" (`page/discover.js`), and put a heading of level one and the landmark `main` where the lyrics cover the page (`page/player.js`). Tests in `tests/test_everyone.py`
- [X] T011 [US1] Go through the main tasks with the keyboard alone, and repair what is missing in `page/page.js` and the module of the section: the order of the focus, a focus that is not seen or is covered by the player or the bar "Save", Escape in menus, the way back. A test in `tests/test_everyone.py` presses Tab through each section with real key events: the focus is always on something seen, in the order of the page, and gets out of each part
- [X] T012 [US1] Go through what is said by `#live` and `#alarm`, in `page/page.js`, `page/player.js` and `page/boxes.js`: once, briefly, and also for a search ("12 albums"), a list that is still loading and a task that ends. Errors name the field and what to do. Tests in `tests/test_everyone.py`
- [ ] T013 [US1] Go through all criteria of WCAG 2.2, A, AA and AAA, one by one, in all sections, dialogs and states, and write to `specs/009-polish/wcag.md` for each: met and how that is checked, does not apply, or not met. Repair each A and AA that is not met, in the module where it is, with a test where one can see it. For AAA: repair it, or write why it cannot be met
- [ ] T014 [US1] Try the main tasks with Orca and Firefox on a made-up library, and write to `specs/009-polish/findings.md` what is told wrongly, twice or not at all. Repair it in the module of the section, each with a test where one can see it. Orca and speech-dispatcher are not installed on this computer: **the maintainer installs them, or tells what to use instead**. All else can go on meanwhile

**Checkpoint**: no `xfail` is left in `tests/test_everyone.py`.

---

## Phase 4: User Story 2 - The person can set the page to their needs (P1)

**Goal**: theme, contrast, movement and text size, in this browser.

**Independent test**: quickstart 3.

- [ ] T015 [US2] Replace `page/theme.js` by `page/looks.js` as in [contracts/looks.md](contracts/looks.md), in `page/index.html`, `PAGE_FILES` of `ui.py`, `tests/test_groovedex.py` and the test of the theme in `tests/test_accessibility.py`. Tests there for each option: each value, one that is unknown, a browser that keeps nothing, a change on the computer and in another tab, and a theme that was chosen before
- [ ] T016 [US2] Ask in `page/page.css` for `html[data-still]` in place of each `prefers-reduced-motion`, and in `still()` of `page/page.js` too. Test in `tests/test_everyone.py` that "None" stops all motion on a computer that wants it, and that "Full" gives it on one that does not. Change the rules of Basecoat in `page/vendor/basecoat.css` too, for the parts that the page uses, and say so in its `LICENSES.txt`. The rule under "Motion" in `UI-GUIDELINES.md` follows
- [ ] T017 [US2] Add more contrast to `page/page.css` with `html[data-contrast="more"]`: no grey text, full edges for buttons, cards and lines, a thicker focus. `tests/test_everyone.py` goes through all sections with it too
- [ ] T018 [US2] Add the tab "Accessibility" to `page/settings.js`, with the four options, each beginning with "As on the computer", and one line on what it does. They apply at once and are no part of "Save". `document` tells by `looks` when one changes, also by the button for the theme. The setup shows them too. Tests of names in `tests/test_accessibility.py`, and in `tests/test_everyone.py` that each works, stays after a reload and does not make "Save" appear
- [ ] T019 [US2] Describe the options in `docs/page.md`, and `page/looks.js` in "Where things are" of `UI-GUIDELINES.md`. Empty "Not met yet" in `UI-GUIDELINES.md`, or say there why something cannot be met, and change "Settings of the computer" and "Options of the page" to what is true
- [ ] T020 [US2] Run axe from outside the project over all scenes, the timings of `specs/008-lit-page/speed.py`, and quickstart 2 and 3 in Chromium and Firefox. Repair what they find
- [ ] T021 [US2] **The maintainer tries the page** with the options, the keyboard and, if they wish, Orca. What they find becomes tasks here, before going on

**Checkpoint**: accessibility is done. From here on no change may take from it: `tests/test_everyone.py` runs with all tests.

---

## Phase 5: User Story 3 - The rules for the look are in one place (P2)

**Goal**: `DESIGN.md` for look, motion, icons, words and feel; `UI-GUIDELINES.md` for code, tests, speed and accessibility.

**Independent test**: quickstart 4.

- [ ] T022 [US3] Write `DESIGN.md` in the root with `/impeccable document`, from the page as it is: colors, sizes, distances, parts, icons, motion, feel. Move the sections "Icons", "Buttons and lists", "Motion", "Words" and the list of bans out of `UI-GUIDELINES.md` into it, and lead from one to the other. The rules of "Everyone can use it" stay in `UI-GUIDELINES.md`, as they are tested; `DESIGN.md` only leads there
- [ ] T023 [US3] **The maintainer decides on each ban** (zoom and tilt, rows that lift, glows, gradients, blur, a bounce that one can count, cards one after another, numbers that count up, colors from covers, sparkles), and approves `DESIGN.md`. Write the decisions into it

---

## Phase 6: User Story 4 - Each section is reviewed and put right (P2)

**Goal**: each section as good as it can be, in the eyes of the maintainer.

**Independent test**: for one section, compare what was chosen in `specs/009-polish/findings.md` with the page.

Each task is one section, in these steps:

1. Look at it with `/impeccable critique` and `/impeccable audit` and the rules of `DESIGN.md`: both themes, 1440, 850 and 390 px, empty, loading, full, with an error, with long names.
2. Write the findings to `specs/009-polish/findings.md`, each with a picture, a suggestion and how much it matters.
3. **The maintainer chooses.** What is not chosen stays there with the reason, and is not brought up again.
4. Build what was chosen, in the module of the section, with tests for each change of behavior.
5. **The maintainer approves** the pictures of before and after.

No function goes or moves to another section unless it was chosen in step 3 (FR-012).

- [ ] T024 [US4] Library with its tabs: `page/library.js`, `page/grid.js`
- [ ] T025 [US4] The album: `page/album.js`
- [ ] T026 [US4] Inbox with its tabs: `page/inbox.js`
- [ ] T027 [US4] Matches: `page/matches.js`
- [ ] T028 [US4] Discover: `page/discover.js`
- [ ] T029 [US4] Playlists: `page/playlists.js`
- [ ] T030 [US4] Settings and the setup: `page/settings.js`
- [ ] T031 [US4] The player and the lyrics: `page/player.js`
- [ ] T032 [US4] The dialogs: `page/boxes.js`
- [ ] T033 [US4] What is around the page: the navigation, the task box, notices, the log and the error screens, in `page/page.js` and `page/index.html`

---

## Phase 7: User Story 5 - Movement that explains (P3)

**Goal**: one feel everywhere, approved one by one.

**Independent test**: quickstart 5.

- [ ] T034 [US5] Create `page/moves.js` as in [contracts/moves.md](contracts/moves.md) from `still`, `move`, `spot`, `glide`, `onScreen`, `places`, `settle` and `go` of `page/page.js`. It imports nothing from there. Add it to "Where things are" of `UI-GUIDELINES.md`, `PAGE_FILES` of `ui.py`, `MODULES` of `tests/page_script.py` and `tests/test_groovedex.py`. Albums and their titles get `data-moves` in `page/library.js`. Tests of each rule of the contract in `tests/test_lit.py`. Seen: nothing new
- [ ] T035 [US5] Take `close()` out of `page/page.js`: a row that is taken off a list goes at once and the others glide up, by `page/moves.js`. The press waits for nothing. Tests in `tests/test_lit.py`
- [ ] T036 [US5] Polish the album glide in `page/moves.js` with `/impeccable animate`: frames of the start, middle and end, with and without less movement; typing fast, pressing twice, scrolling, keyboard, 390 px, both themes, both browsers, 3000 albums. The motion reviewer of Impeccable judges the frames, two rounds at most; where it and `DESIGN.md` differ, `DESIGN.md` wins. Write to `specs/009-polish/motion.md` what it explains. **The maintainer approves it.** Its springs and times become the rule in `DESIGN.md`
- [ ] T037 [US5] Polish the rows that go, of T035, in the same way in `page/moves.js`. **The maintainer approves it**
- [ ] T038 [US5] Polish the cover that opens an album and the way back in `page/moves.js`, with its time of 260 ms, in the same way. **The maintainer approves it**
- [ ] T039 [US5] Polish the marks of tabs and sections, and notices, in `page/moves.js`, in the same way. **The maintainer approves it**
- [ ] T040 [US5] **The maintainer chooses** which candidates of research 7 are built: Inbox rows between their groups, the queue, Needs attention and duplicates, Discover. Each one becomes a task here, with what it explains, and is polished and approved like T036 before the next begins

---

## Phase 8: The end

- [ ] T041 Look at the whole page once more with `/impeccable polish` and the rules of `DESIGN.md`. **The maintainer chooses** from what it finds, as in Phase 6
- [ ] T042 Go through all of `specs/009-polish/quickstart.md` in Chromium and Firefox, with axe from outside, and write the last times to it. Compare `POLICY` in `ui.py` and the files in `page/vendor/` with `main`: no wider policy, no new library, no request to another server (FR-011)
- [ ] T043 Bring `docs/page.md`, `README.md`, `PRODUCT.md`, `CHANGELOG.md` and the pictures in `.github/assets/` up to date
- [ ] T044 **The maintainer tries the whole page.** Write the result to `specs/009-polish/spec.md` as its status
- [ ] T045 **After the word of the maintainer**: merge `lit` into `main` once, with all tests before and after. Impeccable is not in git, so ask whether it is to be installed in the main folder too

---

## Dependencies

- Phases follow each other: colors and sizes (3, 4) are what the rules (5) write down, the rules judge the sections (6), and motion
  (7) needs their final layout.
- In Phase 3: T004, then T005 before T006 to T008, as they build on `rem`. T011 and T012 before T013 and T014.
- In Phase 4: T015 before all others.
- In Phase 6 and from T036 on: one at a time, as each waits for the maintainer.

## In parallel

Almost nothing: most tasks change `page/page.css` or wait for an answer. While the maintainer looks at one section, the findings of the
next one can be written (steps 1 and 2), but not built.

## What comes first

Phases 1 to 4 are of use by themselves: a page that everyone can use. Nothing is merged before T045, though, as the maintainer wants
one merge.
