# Feature Specification: A page for everyone, polished

**Feature Directory**: `specs/009-polish`

**Created**: 2026-12-26

**Status**: Approved by the maintainer on 2026-12-26. Plan and tasks are written

**Input**: "maximum accessibility [...] literally everyone must be able to use the product"; "ui must feel snappy, responsive and
polished. cool animations and effect NO slop. everything must feel thought out, every detail"

The page is built in one way since 008. Now it may change. The order is fixed, as each part decides things for the next:
accessibility sets colors and sizes, the design rules write them down, the review of each section uses those rules, and motion
comes last. The maintainer decides on the look, on what is fixed and on each animation.

## User Scenarios & Testing

### User Story 1 - Everyone can use the page (Priority: P1)

A person who sees little, uses only a keyboard, listens to a screen reader, has a tremor, gets dizzy from movement or uses a
phone can do all that others can, without looking for an option first.

**Why this priority**: it is a requirement, not a wish. It also decides the colors and sizes that all later work uses.

**Independent Test**: do the main tasks (import what arrived, choose a match, correct an album, play a song and read its
lyrics) with the keyboard alone, then with a screen reader, then at 400% zoom, then with forced colors.

**Acceptance Scenarios**:

1. **Given** the page with no option touched, in light or dark, **Then** text has a contrast of 7:1 (large text 4.5:1), and the
   edges of fields, icons with a meaning and states have 3:1.
2. **Given** a text size of 200% in the browser, **Then** all text of the page grows with it, and nothing is cut off or lost.
3. **Given** a window 320 px wide, **Then** nothing needs scrolling sideways, other than a table that cannot be read otherwise.
4. **Given** a touch screen, **Then** each target is at least 44 × 44 px.
5. **Given** the keyboard, **When** the person presses Tab for the first time, **Then** "Skip to the content" is offered.
   The focus is always seen, never covered, never trapped, and stays where the person was.
6. **Given** a computer set to more contrast, forced colors, less movement or less transparency, **Then** the page follows.
7. **Given** a screen reader, **Then** each main task can be done, and what changes without a press is said once and briefly.

---

### User Story 2 - The person can set the page to their needs (Priority: P1)

Not everyone knows the settings of their computer, or may change them. "Accessibility" in Settings has theme, contrast, movement
and text size.

**Independent Test**: set each option, load the page again, and look at each section. Then set all back.

**Acceptance Scenarios**:

1. **Given** a new person, **Then** each option begins with "As on the computer".
2. **Given** an option that is changed, **Then** the whole page follows at once, without "Save", and it is still so at the next
   visit, before the first thing is drawn.
3. **Given** the setup, where there is no library yet, **Then** these options can be reached too.
4. **Given** a computer set to less movement and the option "Full" for movement, **Then** the option wins: the person chose it here.

---

### User Story 3 - The rules for the look are in one place (Priority: P2)

Whoever changes the page finds the rules for look, motion, icons and feel in `DESIGN.md`, and those for code, tests, speed and
accessibility in `UI-GUIDELINES.md`.

**Independent Test**: take ten rules at random and look for each: it is in one file only.

**Acceptance Scenarios**:

1. **Given** both files, **Then** no rule is in both, and none of today is lost unless the maintainer dropped it.
2. **Given** the list of what is banned (blur, glows, covers that tilt and so on), **Then** the maintainer has decided for each
   whether it stays.

---

### User Story 4 - Each section is reviewed and put right (Priority: P2)

Library, album, Inbox, matches, Discover, Playlists, Settings, the player and the dialogs are looked at one by one. The maintainer
gets the findings, with a picture and a suggestion for each, and chooses what is fixed.

**Independent Test**: for one section, compare the list of what was chosen with the page.

**Acceptance Scenarios**:

1. **Given** the findings of a section, **Then** nothing of it is built before the maintainer has chosen.
2. **Given** a finding that is chosen, **Then** pictures of before and after are shown to the maintainer.
3. **Given** a finding that is not chosen, **Then** it is written down with the reason, and not brought up again.

---

### User Story 5 - Movement that explains (Priority: P3)

What changes on the page moves in a way that shows where it came from or where it went. It answers at once, can be interrupted, and
feels the same everywhere.

**Why this priority**: it is what gives the page its feel, but it needs the final colors, sizes and layouts.

**Independent Test**: for each animation, type fast, press twice, scroll meanwhile, use the keyboard, and turn movement off.

**Acceptance Scenarios**:

1. **Given** the album grid, **When** a search or another grouping changes it, **Then** the albums glide. This one is polished first,
   until the maintainer approves it, and is the model for the others.
2. **Given** a row that is taken off a list, **Then** it goes at once and the others glide into its place. The press never waits
   for it.
3. **Given** an animation that runs, **When** something changes again, **Then** it goes on from where things are at that moment.
4. **Given** less movement, **Then** nothing moves, and what the movement said can still be seen.
5. **Given** news that changes nothing that is seen, **Then** nothing moves.
6. **Given** an animation that is not approved yet, **Then** the next one is not begun.

### Edge Cases

- A song or album with a very long name, at 200% text size and 320 px.
- An option is changed while an animation runs, or while a song plays.
- The page is open in two tabs, and an option is changed in one of them.
- The browser keeps nothing for the page (private window): the options work until it is closed.
- 3000 albums, with more contrast and large text.
- A rule of AAA that cannot be met: it is written down with the reason, and the maintainer knows of it.

## Requirements

- **FR-001**: The page MUST meet all criteria of WCAG 2.2 of level A and AA, in every section, dialog and state, in both themes. It
  MUST meet those of level AAA that `UI-GUIDELINES.md` names, and others where they can be met.
- **FR-002**: Everything under "Not met yet" in `UI-GUIDELINES.md` MUST be repaired, and that list MUST be empty or say why not.
- **FR-003**: The page MUST be accessible with no option touched. Options only add.
- **FR-004**: Settings MUST have "Accessibility" with theme, contrast, movement and text size, each with "As on the computer".
  They apply at once, belong to this browser, and are reachable from the setup.
- **FR-005**: The page MUST follow the settings of the computer for theme, contrast, forced colors, movement, transparency and
  text size.
- **FR-006**: `DESIGN.md` MUST hold the rules for look, motion, icons, words and feel, and `UI-GUIDELINES.md` those for code, tests, speed and
  accessibility, which tests check.
- **FR-007**: The maintainer MUST choose what is fixed in each section, and approve each animation, before the next one begins.
- **FR-008**: Each animation MUST have one line that says what it explains. Without an answer it is not built.
- **FR-009**: Only what is on the screen moves, nothing waits for an animation, and an animation MUST NOT make the page stutter.
- **FR-010**: The page MUST stay as fast as at the end of 008, with 3000 albums, in Chromium and Firefox.
- **FR-011**: The security policy, the offline use and the privacy of the page MUST stay as they are. No new library, but for the search: the maintainer asked for one (uFuzzy).
- **FR-012**: No function may go or move to another section, unless the maintainer chose so in the review.

## Out of scope

- New functions other than the options for accessibility.
- The command line, music, and stored data.
- A translation of the page into other languages.
- An official certificate of accessibility.

## Success Criteria

- **SC-001**: Each main task can be done from start to end with the keyboard alone, with a screen reader, at 400% zoom, and with
  forced colors.
- **SC-002**: No text and no edge in any section, dialog and state is below its contrast, in both themes, with and without more contrast.
- **SC-003**: At 320 px and at 200% text size, nothing is cut off or lost in any section or dialog.
- **SC-004**: Each step is within its limit in the timings of 008: 110 ms for a search, 330 ms for others.
- **SC-005**: The maintainer has approved each section and each animation.
- **SC-006**: All tests pass, and each repair of accessibility has a test that fails without it, wherever a test can see it.

## Assumptions

- The rules for text of 7:1 hold without any option, as `UI-GUIDELINES.md` says. So grey text and the edges of fields get darker
  for everyone in the light theme.
- The options are kept in the browser, as the theme is today, and not in the settings file of groovedex.
- The screen reader to test with is Orca with Firefox, as groovedex is for Linux. The tests can check names, order and what is said,
  but only a person can tell how it is to use.
- All work stays on the branch `lit`. It is merged into `main` once, at the end of this feature.
