# Feature Specification: The whole page in Lit

**Feature Directory**: `specs/008-lit-page`

**Created**: 2026-12-26

**Status**: Draft, from the plan of 2026-12-26

**Input**: "plan the full migration of the ui to lit [...] migrate first the whole ui to lit and then fix it"

Settings is made with Lit already. The rest of the page joins HTML as text, escapes each value by hand and has its own code
for redraws. After this change there is one way to build the page. What a person sees and does stays the same: fixes and
animations come after it, in 009.

## User Scenarios & Testing

### User Story 1 - The page works as before (Priority: P1)

A person who uses groovedex every day does not notice the change.

**Independent Test**: compare each section before and after, with the same made-up library, in both themes and at 1440, 850
and 390 px.

**Acceptance Scenarios**:

1. **Given** any section, **When** it is opened, **Then** it shows the same content, names, links and actions as before.
2. **Given** a list with the focus on a button, **When** another row goes, comes or changes place, **Then** the focus stays
   on that button. If its own row goes, the focus is on the page.
3. **Given** a text that is being typed, a tick, an open menu or open "More options", **When** a task sends news, **Then**
   all of them stay as they are.
4. **Given** a song that plays, **When** the person changes the section, **Then** it plays on, and the player shows it.
5. **Given** the way back from an album, **Then** the list is where the person left it.
6. **Given** a name with `<`, `&` or quotes in the tags of a file, **Then** it is shown as text everywhere.

---

### User Story 2 - A large library stays fast (Priority: P1)

**Independent Test**: time the same steps with 3000 made-up albums, before and after ([quickstart.md](quickstart.md)).

**Acceptance Scenarios**:

1. **Given** 3000 albums, **When** the person searches, clears the search, changes the groups or opens Library, **Then** it
   takes no longer than before.

---

### User Story 3 - One way to build the page (Priority: P2)

**Independent Test**: search the code for what must be gone.

**Acceptance Scenarios**:

1. **Given** the finished change, **Then** no value is escaped by hand, and no own code compares or merges elements.
2. **Given** a section, **Then** its templates are in a file of its own, and what sections share is in `parts.js`.

### Edge Cases

- groovedex stops while the page is open, and comes back.
- The library cannot be read at the first load.
- There is no library yet: only the setup is shown.
- A redraw comes while a button is pressed, or while a cover moves to its album.
- A picture does not exist: its icon stays, also after a redraw.

## Requirements

- **FR-001**: Every part of the page that shows changing content MUST be drawn by Lit. Exceptions: the `<audio>` element,
  the lines of the log and the light of the sung word, which change many times a second.
- **FR-002**: Content, names for screen readers, addresses and keyboard use MUST stay the same.
- **FR-003**: Rows of a list MUST keep their elements when others come, go or change place.
- **FR-004**: The security policy in `ui.py` MUST stay as it is. No build step, and no new library.
- **FR-005**: The two draws, by text and by Lit, MUST work beside each other until the last section has moved.
- **FR-006**: The album glide MUST keep working. It is polished in 009.

## Out of scope

- Any change of the look, the wording or the motion.
- Checks by ESLint or TypeScript.
- Requests and the Python side, other than the list of files that the page may load.

## Success Criteria

- **SC-001**: The tests of the page pass, and none was made weaker.
- **SC-002**: With 3000 albums, no step of the quickstart is slower than before by more than what differs between two runs.
- **SC-003**: `e()`, `named()`, `renew()`, `merge()`, `change()`, `subject()` and the parts for text are gone.
- **SC-004**: The maintainer has used the page and found nothing that worked before and does not now.
