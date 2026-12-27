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
