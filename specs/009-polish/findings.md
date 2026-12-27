# Findings

What was found on the page, and what became of it. The findings of each section (T024 on) come below this part.

## With a screen reader (T014)

Tried on 2026-12-27 with Orca 51.2 and Firefox, on a library with made-up music. Both ran in a KWin session without a screen, with silent speech:
the words come from Orca's own log. The keys came from a script (WebDriver BiDi), and the script put the focus on most buttons and links itself.

Tried: the link “Skip to the content”; Library, Inbox, Discover, Playlists and Settings; a search with and without a typing error; an album and the way
back; play a song; lyrics; the menu “More”; Edit; the covers; “It’s fine” with Undo; choose a match; the theme; the options under Accessibility.

| What was told                                                                       | Cause                                                                                              | Repair                                                                  |
| ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Nothing, when an album or a match was opened from inside the content                | The focus went from a link in `#view` to `#view` itself. For Orca that is no new place             | The heading of the page gets the focus: “Showbiz, heading 1”            |
| “main content, Showbiz” on the way to the Inbox                                     | `#view` had the name of the page, and Orca still knew the one before                               | `#view` has no name. The heading says it                                |
| Nothing, when a song could not be played. So with every error                       | Orca with Firefox does not read a `role="alert"` that gets its text later                          | `#alarm` has `aria-live="assertive"` and no role                        |
| “Message”, not what the message is about, on the way to Undo                        | The region had a fixed name                                                                        | Its text is its name: “‘Uno’ is hidden, region, Undo”                   |
| Only the title of most dialogs                                                      | The line under the title did not belong to the dialog                                              | `aria-describedby`, in all dialogs that have such a line but the log    |
| Nothing, after Undo or Close in the message                                         | The focus went away with the button                                                                | The focus goes to the heading                                           |
| Nothing, after “Get tags again” in the menu “More”                                  | The menu closes, and the focus goes away with its button                                           | The focus goes back to “More”                                           |
| “Settings”, not which tab, after a tab was pressed                                  | The focus went to the heading, which is the same for all tabs                                      | The focus stays on the tab, which says its name                         |
| Only its name, when the theme was changed                                           | The button did not tell its result                                                                 | `#live` says “Dark” or “Light”                                          |

### No fault of the page

- Orca reads a whole dialog when it opens, with all fields. It does so with each dialog on the web, also with a description.

### Not tried

- A person who uses a screen reader each day. This matters most: a log shows what is said, not whether it is good to use.
- A real voice, and a braille display.
- NVDA, VoiceOver and other screen readers; Chromium and Zen.
- Real playing: this session has no sound, so the start of a song was imitated.
- Import, the log, and the lists of Discover and Playlists beyond their first words.

## Forced colors, axe, keyboard and zoom (T020)

Tried in Firefox 162 with real forced colors, light and dark, and with axe in Chromium over all 114 scenes.

- Position and volume showed only their knob in Firefox, not how far they are: a browser hides the gradient of the track then. Both have a
  track of their own now, in Firefox and Chromium.
- axe reports only `target-size`, for buttons behind an open menu.
- Firefox: each stop of the Tab key on 6 pages has a ring and is on the screen. At 400% and with text at 200%, 8 pages need no sideways scrolling.
- Not tried: a private window, a real touch screen, Zen, Safari.

## Library (T024)

Looked at on 2026-12-27 with critique and audit, on made-up music, in both themes at 1440, 850 and 390 px. The pictures are on the maintainer's computer,
in `~/.cache/groovedex-009/library-review`: A is `review-a`, B is `review-b`, L is `review-library`. Nearly every made-up album has a fault, so F1 and F10
look worse there than with real music. Not tried: a real phone, real covers. Found while building, and repaired: with
forced colors the tabs had the color for links, which can be dark blue on black.

P1 matters most, P3 least. "Chosen" is filled in by the maintainer.

| No. | How much | What was found                                                                                                       | Suggestion                                                                     | Picture                                      | Chosen |
| --- | -------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | -------------------------------------------- | ------ |
| M1  | P1       | From 768 to about 1000 px the tab "Maintenance" is outside the strip, and nothing shows that there is one more         | The tabs wrap to a second line there                                           | B `live-850-library.png`                     | yes    |
| M2  | P1       | A search in "Needs attention" makes up to 200 rows of each list again at each letter                                 | A search makes the first 30 rows at once and the others after, as a new page does | none: a time                                 | yes    |
| M3  | P2       | The tabs move when one is pressed, by up to 120 px on a phone, as the controls above them differ                    | Below 1000 px the tabs stand directly under the title                          | B `live-390t-library.png`, `…-attention.png` | yes    |
| M4  | P2       | The chosen tab is out of view after a phone is turned                                                                | It is brought into view again                                                  | B `resized-390-maintenance.png`              | yes    |
| M5  | P2       | The magnifier is 4 px too high in the search field on a touch screen                                                 | It is centered at any height                                                   | B `live-390t-library.png`                    | yes    |
| M6  | P3       | The panel in Numbers has corners of 12 px. `DESIGN.md` says 10 px for a card                                        | 10 px                                                                          | L                                            | yes    |
| F1  | P1       | "Needs attention" counts each album under 24-bit, so an ordinary CD is a fault                                       | They get a tab of their own, "Could be better"                                 | A `live-1440-attention.png`                  | yes    |
| F2  | P1       | Far down a large library there is no search, no grouping and no way to a letter; no order by "newest"                | The bar with search and grouping stays on top, "Newest first"                  | A `live-1440-far.png`                        | yes    |
| F3  | P1       | "The sound has changed. Listen to them" has no button to listen                                                      | "Play" in each row                                                             | L `idle-library-checked--1440-light.png`     | yes    |
| F4  | P2       | The lists in "Needs attention" follow each other without a count; the second can be thousands of pixels down         | A count at each title, and links to the lists on top                           | A `live-1440-under24.png`                    | yes    |
| F5  | P2       | A suspect song cannot be called fine in its row, only on another page                                               | "It’s fine" in each row                                                        | L `idle-library-attention--1440-dark.png`    | yes    |
| F6  | P2       | A search for the title of a song shows albums, but not which song fits                                               | The songs that fit are listed too                                              | A `live-songword.png`                        | yes    |
| F7  | P2       | "Check the library" checks only the sound of new songs, as that box is ticked beforehand. The text promises more     | The box is not ticked beforehand                                               | L `idle-library-maintenance--1440-dark.png`  | yes    |
| F8  | P3       | "Make" and "Send" can be pressed before a folder or key is set. groovedex refuses then, so nothing goes wrong        | A link to Settings in place of the button                                      | A `live-1440-maint-end.png`                  | yes    |
| F9  | P2       | "Download all" and "Get copies of all" start at once and do not say how many songs                                   | The number on the button, and a question first                                 | A `live-1440-attention.png`                  | yes    |
| F10 | P2       | In "Needs attention" nothing has the amber that marks the same faults on the covers                                  | The reason of a suspect song is amber, with its icon                           | L `idle-library-attention--1440-light.png`   | yes    |
| F11 | P2       | On a phone the first cover is 404 px down, below three rows of controls                                              | "Shuffle", "Numbers" and the help move beside the search or into a menu        | A `live-390.png`, `live-850.png`             | yes    |
| F12 | P2       | Maintenance is 13 cards of the same weight                                                                           | "Checks" is split into "Look for problems" and "Repair and fetch"              | A `live-390-maintenance.png`                 | yes    |
| F13 | P2       | The results of a check name the tool that helps, but do not lead to it                                               | The name is a link to that card                                                | L `idle-library-checked--390-light.png`      | yes    |
| F14 | P2       | "16/44.1" is explained nowhere                                                                                       | "16-bit, 44.1 kHz" for an album and in "Could be better"; short on the covers    | L `idle-library--1440-light.png`             | yes    |
| F15 | P3       | An empty tab says only "No album here."                                                                              | It says why, with a way back to all albums                                     | L `idle-library-24-bit--1440-light.png`      | yes    |
| F16 | P3       | In an empty library, "Open Inbox" stands last, though it is what helps first                                         | It stands first                                                                | L `empty-library--1440-dark.png`             | yes    |
| F17 | P3       | The grouping is forgotten when the page is loaded again                                                              | The browser remembers it                                                       | none                                         | yes    |

Chosen on 2026-12-27: all of them. For F1 a tab of its own, "Could be better", and not only a number that leaves them out.

## The album (T025)

Looked at on 2026-12-27, on made-up music, in both themes at 1440, 850 and 390 px. One album has 34 songs on two discs, long names, 3 suspect songs and
56 credits. The pictures are in `~/.cache/groovedex-009/album-review`. Not tried: a real phone, real covers, a screen reader.

Chosen on 2026-12-27: all of them.

| No. | How much | What was found                                                                                                               | Suggestion                                                                       | Picture     | Chosen |
| --- | -------- | ---------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ----------- | ------ |
| A1  | P1       | On a phone the numbers of the songs never show: a play sign takes their place. On two discs nothing says where disc 2 begins | The number stays, with the play sign beside or under it                          | c-numbers   | yes    |
| A2  | P2       | At 850 px the cover stands alone and the right half is empty. "Play" is 488 px down, with a long title 672 px                | A smaller cover beside the title, as on a wide window                            | c-850       | yes    |
| A3  | P2       | Each suspect song has a filled button of its own: 4 on one page. `DESIGN.md` allows one                                      | Only "Play" is filled                                                            | c-top       | yes    |
| A4  | P2       | The address of an album that is gone shows the Library, without a word                                                       | "This album is not in your library", with "Open Library"                         | c-gone      | yes    |
| A5  | P2       | On a phone the credits have uneven gaps, as names with a second line are 64 px high and the others 44 px                     | Each name in a row of its own, with what they did below it                       | c-credits   | yes    |
| A6  | P3       | "113 min"                                                                                                                    | "1 h 53 min"                                                                     | c-top       | yes    |
| A7  | P3       | The button with the star is 28 px high beside buttons of 36 px                                                               | 36 px at the top of the page, 28 px in the rows                                  | c-clean     | yes    |
| A8  | P3       | A screen reader cannot jump to the songs: they have no heading                                                               | A heading "Songs" that only it reads                                             | c-clean     | yes    |
| A9  | P1       | Faults push the songs down. With 3 suspect songs the first song is 774 px down on a wide window and 1781 px on a phone       | One box: "3 suspect songs" with "Get copies of all 3". Press it to see each song | c-phone     | yes    |
| A10 | P1       | The lyrics show only while a song plays, and the spectrum only for suspect songs, but the page is for examining songs        | A menu at the end of each row: lyrics, spectrum, tags. The stars stay beside it  | c-discs     | yes    |
| A11 | P2       | Two discs are one list. The titles of the discs are only in the panel                                                        | A heading for each disc, with its title and length                               | c-discs     | yes    |
| A12 | P2       | The name of the artist leads nowhere                                                                                         | Press it to see all their albums in the Library                                  | c-top       | yes    |
| A13 | P2       | 56 credits make the panel 2800 px high, 3848 px on a phone                                                                   | The first 5 of each role, then "Show all 14"                                     | c-panel     | yes    |
| A14 | P2       | The panel mixes facts of the release (label, barcode) with facts of your copy (folder, added, cover from)                    | Two parts: "About this edition" and "Your copy"                                  | c-panel     | yes    |
| A15 | P2       | "Get a better copy" is the second button even for a 24-bit album without a fault                                             | There it goes into "More"                                                        | c-clean     | yes    |
| A16 | P3       | A long title takes 280 px on a phone, 7 lines                                                                                | Smaller letters on a phone, and for titles over 60 letters                       | c-phone     | yes    |
| A17 | P3       | "More" has 9 entries in no clear order                                                                                       | Two groups: what changes the album, and what only shows something                | c-menu      | yes    |

## The Inbox (T026)

Looked at on 2026-12-27, on made-up music, in both themes at 1440, 850 and 390 px, with 60 folders, and with 2000 for the times. The pictures are in
`~/.cache/groovedex-009/inbox-review`. Not tried: a real phone, real covers, a screen reader.

Chosen on 2026-12-27: all of them. Found on the way and repaired too: "Select all" in Discover selected the albums on every tab (D1 of that review).

| No. | How much | What was found                                                                                                                                                                                                                                                                                             | Suggestion                                                                                            | Picture      | Chosen |
| --- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ------------ | ------ |
| I1  | P1       | The Inbox makes all its rows at once. With 2000 folders the page stands still for 3.0 s when it opens, 2.8 s when a search is cleared and about 2 s when one row is removed. "Other folders" takes 2.5 s with 3000 imported folders. The aim in `UI.md` is 0.3 s, and long lists there begin with 200 rows | "Ready to import", "Needs your choice" and "Imported before" use `begin()`: 200 rows, then "Show all" | none: a time | yes    |
| I2  | P1       | Nothing says how long each list is or leads to it. With 60 folders, "Ready to import" and its button "Import all 44" are 2320 px down on a wide window and 4300 px on a phone                                                                                                                              | A count at each title, and links to the lists on top, as in "Needs attention"                         | i2-far       | yes    |
| I3  | P2       | The search leaves out "Importing", "On the way", "Not found yet", "Did not start" and what is hidden. A search for an album that is downloading right now says "Nothing fits"                                                                                                                              | The search looks in all lists of the page                                                             | i3-search    | yes    |
| I4  | P2       | "Damaged" says "Get another copy", but its rows have no button for that. The damaged songs are in quiet grey, while a failed download just above is amber                                                                                                                                                  | The damage in amber with its icon, and words that name only what the row can do                       | i4-damaged   | yes    |
| I5  | P2       | A past import names every album. 14 albums take 11 lines at 850 px, and after a problem all of them are amber, though they were added without a fault                                                                                                                                                      | The first 4 names, then "and 10 more"; only "Finished with problems" is amber                         | i5-past      | yes    |
| I6  | P2       | Every row of "Replaced files" has a red "Delete for good": 29 albums, 29 red buttons, and one more for each open song. `DESIGN.md` puts dangerous actions into the menu at the end of the row                                                                                                              | "Delete for good" goes into the menu of the row                                                       | i6-red       | yes    |
| I7  | P2       | A replaced song shows its old quality, but not what is in the library now, although the page knows it. A row with one song shows no quality at all. So one cannot see if the old file may go                                                                                                               | "MP3, now 24-bit, 96 kHz", also in the row with one song                                              | i7-oldnew    | yes    |
| I8  | P2       | Each row has the whole path. All 60 rows begin with the same 37 letters, and on a phone the path takes 3 of the 5 lines                                                                                                                                                                                    | Show the path from the source folder on, and the whole path in the menu of the row                    | i8-path      | yes    |
| I9  | P2       | No row says the quality of the files. One sees 24-bit, 16-bit or MP3 only if the name of the folder says so. groovedex does not send it yet                                                                                                                                                                | "12 songs · 24-bit, 96 kHz" in each row                                                               | i10-quality  | yes    |
| I10 | P2       | "Imported before" and "Replaced files" have no search. 3000 imported folders are a page 270,000 px high                                                                                                                                                                                                    | The search field on these two tabs too                                                                | none         | yes    |
| I11 | P3       | At 850 px the text beside a title is squeezed into 3 lines, and the two buttons beside the search fall to a second line. The first row begins 340 px down                                                                                                                                                  | Below 1000 px the text stands under its title, and the search field gets narrower                     | i11-850      | yes    |
| I12 | P3       | An artist with one album gets a title of their own right above "Album 2 by Low", so the name stands there twice. These titles are also no headings for a screen reader                                                                                                                                     | A title only from 2 albums on, as an `h3`                                                             | i12-artists  | yes    |
| I13 | P3       | On a phone each replaced song is 141 px high, as "Restore" falls to a line of its own. 12 songs are 1700 px                                                                                                                                                                                                | "Play" and "Compare" stay, the others go into a menu                                                  | i13-phone    | yes    |
| I14 | P3       | In "Imported before" the menu with the dots is before the button. In all other lists it is last                                                                                                                                                                                                            | The menu comes last                                                                                   | i9-order     | yes    |
| I15 | P3       | "Remove from the list" is red for a failed download and not red for a folder. Both have "Undo" and delete nothing                                                                                                                                                                                          | Not red                                                                                               | i15-menu     | yes    |
| I16 | P3       | "Did not start" can only be removed. To try again, one must restart groovedex                                                                                                                                                                                                                              | "Try again" in each row                                                                               | i14-stuck    | yes    |
