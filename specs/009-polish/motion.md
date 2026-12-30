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
