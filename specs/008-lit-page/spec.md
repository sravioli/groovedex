# Feature Specification: The whole page in Lit

**Feature Directory**: `specs/008-lit-page`

**Created**: 2026-12-26

**Status**: Draft. Nothing in `src/groovedex/page/` changes before the maintainer has approved this spec and the plan

**Input**: "plan the full migration of the ui to lit [...] migrate first the whole ui to lit and then fix it"

Settings is made with Lit already. The rest of the page joins HTML as text, escapes each value by hand and has its own code
for redraws. After this change there is one way to build the page. What a person sees and does stays the same, only
faster: accessibility, fixes and animations come after it, in 009.

## Clarifications

### Session 2026-12-26

- Q: May `main` still get changes to the page while it moves to Lit? → A: No. Only this work goes on, by one agent and its subagents.
- Q: Is something that is broken already fixed at once, or written down? → A: Written down for 009. Only serious things are fixed at once.
- Q: How slow may a step be with 3000 albums? → A: The limits of `UI-GUIDELINES.md` with 10% leeway, before the migration counts as done: 110 ms for a search, 330 ms for a page. A search in what the page has counts from the key, without a pause, as is usual. Only a search with a field, which asks groovedex, keeps its pause.

## User Scenarios & Testing

### User Story 1 - The page works as before (Priority: P1)

A person who uses groovedex every day does not notice the change.

**Independent Test**: compare each section before and after, with the same made-up library, in both themes and at 1440, 850
and 390 px.

**Acceptance Scenarios**:

1. **Given** any section, **When** it is opened, **Then** it shows the same content, names, links and actions as before.
2. **Given** a list with the focus on a button, **When** another row goes, comes or changes place in it, **Then** the focus
   stays on that button. If its own row goes, the focus is on the page.
3. **Given** a text that is being typed, a tick, an open menu or open "More options", **When** a task sends news, **Then**
   all of them stay as they are.
4. **Given** a song that plays, **When** the person changes the section, **Then** it plays on, and the player shows it.
5. **Given** the way back from an album, **Then** the list is where the person left it.
6. **Given** any section, **When** a screen reader reads it, **Then** it gets the same parts, names and states as before.
7. **Given** a name with `<`, `&` or quotes in the tags of a file, **Then** it is shown as text everywhere.

---

### User Story 2 - A large library stays fast (Priority: P1)

Today most steps are over the limits, so this story makes the page faster than it was.

**Independent Test**: time the steps with 3000 made-up albums ([quickstart.md](quickstart.md)).

**Acceptance Scenarios**:

1. **Given** 3000 albums, **When** the person searches or clears the search, **Then** the first screen of the
   result is painted at most 110 ms after the key.
2. **Given** 3000 albums, **When** the person changes the groups or opens a section, **Then** it is painted at most 330 ms
   after the press.
3. **Given** a list that is drawn in parts to be fast, **Then** all its albums are there soon after without a press: for
   scrolling, for the search of the browser, for a screen reader and for the way back.
4. **Given** a list that is still being filled, **When** the person types the next key, **Then** the old one ends, and only
   the new result is shown.
5. **Given** 3000 albums, **When** news comes that changes nothing that is seen, **Then** the redraw takes at most 110 ms, so
   that typing and scrolling do not stop.
6. **Given** a search with a field, such as `year:1990`, **Then** groovedex is asked only after a pause of 120 ms. Until
   the answer comes, the result of the search before stays, as today. An answer that comes too late is left out.

---

### User Story 3 - One way to build the page (Priority: P2)

**Independent Test**: search the code for what must be gone.

**Acceptance Scenarios**:

1. **Given** the finished change, **Then** no value is escaped by hand, and no own code compares or merges elements.
2. **Given** a section, **Then** its templates are in a file of its own, what sections show in common is in
   `parts.js`, and the values that they share are in `state.js`.

### Edge Cases

- groovedex stops while the page is open, and comes back.
- The library cannot be read at the first load.
- There is no library yet: only the setup is shown.
- A redraw comes while a button is pressed, or while a cover moves to its album.
- A picture does not exist: its icon stays, also after a redraw.

## Requirements

- **FR-001**: Every part of the page that shows changing content MUST be drawn by Lit. Exceptions: the `<audio>` element,
  the lines of the log, the place in the song and the light of the sung word, which change many times a second.
- **FR-002**: Content, names for screen readers, addresses and keyboard use MUST stay the same, except as FR-008 and FR-009
  say.
- **FR-003**: Rows of a list MUST keep their elements when others come, go or change place in the same list. An album that
  goes to another group may get a new element.
- **FR-004**: The security policy in `ui.py` MUST stay as it is. No build step, and no new library.
- **FR-005**: The two draws, by text and by Lit, MUST work beside each other until the last section has moved.
- **FR-006**: The album glide MUST keep working. It is polished in 009.
- **FR-007**: Until the merge, the page MUST change only on the branch `lit`. Nothing else is worked on meanwhile.
- **FR-008**: Something that was broken before MUST be written to `found.md` beside this file, for 009, and stay as it is.
  Only two kinds are fixed at once, each in a commit of its own with a test: what could lose music or settings, and an action
  that does not work at all.
- **FR-009**: The search fields of Library and the Inbox MUST answer each key without a pause, other than a search with a
  field. This is the one wanted change of behavior.
- **FR-010**: No change MAY add to "Not met yet" in `UI-GUIDELINES.md`. A new part follows "Everyone can use it" as far as
  that does not change what is seen.

## Out of scope

- Any change of the look, the wording or the motion, other than the fixes of FR-008 and the search of FR-009.
- Repairing what is under "Not met yet" in `UI-GUIDELINES.md`, and the accessibility options: the first part of 009.
- Checks by ESLint or TypeScript.
- Requests and the Python side, other than the list of files that the page may load.

## Success Criteria

- **SC-001**: All tests pass, and none was made weaker. A test of a function that is gone goes only when the real Lit is
  tested for the same.
- **SC-002**: With 3000 albums, the median of each step of the quickstart is within its limit, in two runs one after the
  other.
- **SC-003**: `e()`, `named()`, `renew()`, `merge()`, `change()`, `subject()` and the parts for text are gone.
- **SC-004**: The pictures and what a screen reader gets are the same before and after, but for FR-008 and FR-009.
- **SC-005**: The maintainer has used the page and found nothing that worked before and does not now.
