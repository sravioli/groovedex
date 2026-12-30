# What moves, and what it explains

One line for each, as DESIGN.md asks. The maintainer approves each one.

## Albums that glide (T036)

**It explains** where an album went after a search, another order or another filter.

| What                                  | How                                                                                       |
| ------------------------------------- | ----------------------------------------------------------------------------------------- |
| An album that stays, or a group title | Glides from its old place to the new one, above the others. A spring of 250 ms, no bounce |
| One that was further up or down       | Comes in from that side: 40 px, and a fade of 140 ms from 40%                             |
| One that was not in the list          | Fades in from 40%, 140 ms                                                                 |
| One that leaves                       | Goes at once                                                                              |
| Another letter on the way             | Each album goes on with the speed that it has                                             |
| With less movement                    | Nothing moves                                                                             |

What was wrong before, and is repaired:

- New albums came in slowly, so the page looked nearly empty for a tenth of a second.
- Albums went a few pixels too far and came back.
- Some went below the ones that came in, and their words ran through the words below. Now each one is a solid card on its way.
- Each new letter stopped the glide and started it again.
- Groups that the browser had not drawn yet were measured with a guessed height, so albums jumped by about 13 px at each letter.

## Rows that go (T037)

**It explains** that the row is gone and the rest closed the gap, or that it is back and the rest made room.

| What                                             | How                                                                             |
| ------------------------------------------------ | ------------------------------------------------------------------------------- |
| The row that is taken off                        | Goes at once                                                                    |
| All below it: rows, titles, buttons, other parts | Glides to its new place as one. The spring of the albums: 250 ms, no bounce     |
| The page gets shorter than one had scrolled      | All that is in view glides down, also the heading                               |
| "Undo", and "Show again"                         | The row fades in at its place from 40%, 140 ms, and those below glide off it    |
| The row in its other list: "Hidden", "Importing" | Fades in there. It does not fly from one list to the other                      |
| Another row on the way                           | Each part goes on with the speed that it has                                    |
| With less movement                               | Nothing moves                                                                   |

What was wrong before, and is repaired:

- Titles in Discover, and all else without a key, jumped at once, and the rows glided over them.
- "Undo" moved nothing: all rows jumped down by the height of one.
- When groovedex answered, the row came into its other list and pushed the rows below it away in the middle of their glide.
- "No better version exists" let the row fly through the others into "Hidden by you".
- On a phone a row is higher than what was measured below the screen, so the next one came from another distance than the rest.
- "Delete the files" took the row off without a glide.

**Only the draw of that row glides.** A mark for the next draw stayed when the answer did not come, and a list that one opened later faded in by it.
Now the row goes with its own draw, and with the draw of its own answer. A star takes no row off, and moves nothing. A list that was read before the last change does not count: with it a second row that one
took off quickly came back for a moment.

**The focus** goes to the same button of the row below, or above if it was the last. If none is left it goes to the heading, and from there to "Undo"
when the message comes, as before. After "Undo" and "Show again" it goes to the row that is back. "Close" gives it back to where it was.
Enter that is held down presses a button once: else it would take off one row after the other. After the mouse the focus goes to the heading:
Space, that scrolls, would press the button of the next row without a ring to show it.

## The cover that opens an album (T038)

**It explains** which album was opened, and on the way back where it is in the list.

| What                                    | How                                                                                        |
| --------------------------------------- | ------------------------------------------------------------------------------------------ |
| The cover of the album                  | Goes from its place in the list to the page, and back. 260 ms, with the curve `--ease`     |
| Its size and its corners                | Go along, so that it begins and ends exactly on the cover that is there                    |
| The rest of the page                    | Is there at once, and is not covered by anything that blocks a press                       |
| The bars at the top and the bottom      | Stay above the cover. Only a search bar that it does not end under is passed over          |
| Back, or another page, on the way       | The same cover turns round from where it is. Another album starts from its own cover       |
| News on the way                         | Is drawn at once, and the cover goes on                                                    |
| Another picture on the page than before | The old one stays behind it until the new one has come, such as from Discover              |
| A cover that is not on the screen       | Nothing moves, on both pages. The same if the album is no longer in the list               |
| With less movement                      | Nothing moves                                                                              |

What was wrong before, and is repaired:

- On a phone the cover crossed above the bars at the top and the bottom, and at the end it jumped behind them.
- With the button or gesture "back" of the browser, the page scrolled first. So the cover began too high, or did not move at all.
- "Back" on the way let the cover jump to its end. Then it faded in from nothing in the list.
- The new page waited one or two frames for a picture of the old one, and news waited until the end.

## Marks and notices (T039)

**The mark explains** which tab or section was chosen before, and which one is now. **A notice explains** that something new is there,
and which place became free when one is closed.

| What                                    | How                                                                                                |
| --------------------------------------- | -------------------------------------------------------------------------------------------------- |
| The mark of a tab or a section          | Slides to the new one and takes its width, 200 ms with `--ease`, also to another row and on a phone |
| Tabs that do not all fit                | The row goes only as far as the chosen tab needs, and the words go along with the mark             |
| Another tab on the way                  | The mark goes on from where it is                                                                  |
| With the keyboard, or with more contrast | The mark is there at once                                                                          |
| A notice that comes                     | On top of the others, which stay where they are. 8 px up, and a fade of 140 ms from 40%            |
| A notice that is closed                 | Goes at once. The last one fades, 120 ms                                                           |
| The notices above a gap                 | Glide down into it: the spring of 250 ms of the albums. Those below stay                           |
| The fourth one                          | Takes the place at the top as a solid card, and the others glide out from below it                 |
| With less movement                      | Nothing moves                                                                                      |

What was wrong before, and is repaired:

- On a phone the mark of the section did not move at all, only on the desktop.
- To a tab in another row the mark jumped up or down first. A row that scrolls jumped, and the mark began on the wrong word.
- The new tab had its color and its border at once, so two tabs looked chosen until the mark came.
- In the side bar the mark covered the words that it went over.
- A tab pressed on the way began again from the last tab, not from the mark.
- A notice began as an empty card. Its words came later.
- Each new notice pushed the others up, and one that left by itself let them drop: "Undo" went away from below the pointer.
- A wide notice made the narrow ones wider, and their buttons went to another line.
