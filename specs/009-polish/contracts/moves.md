# Contract: `moves.js`

All motion that JavaScript makes. It knows no section and no class of an album.

- An element that may glide has `data-moves="KEY"`. The key is the same before and after a redraw, and once on the page.
- `const before = measure(boxes, order)` before the draw, `settle(before)` after it. `boxes()` gives what holds the parts that glide,
  `order` the keys of all of them. For a row that is taken off or comes back, `measure(boxes, null, beyond, parts)`: `parts` is a selector
  for all that lies there, `beyond` how far outside of the screen it looks. A part without `data-moves` is known by its element, and
  what is new only fades in. `draw()` does both, no section calls them. (`look` and `play` are taken: the tests put all modules
  in one scope.)
- `go(find, draw)` for the cover: `find()` gives it, before and after `draw()`. The new page is drawn at once, and then its cover moves
  from the place of the old one. No redraw has to wait. The module imports nothing from `page.js`.
- `const was = markOf(chosen)` before the draw, `glide(chosen, was)` after it, for the mark of the chosen tab or section.
- `closeGap(rows, draw)`: what is above a row that goes glides down into its place. It tells whether something moved.
- `move(element, frames, duration)` for what CSS cannot do alone.
- `still()`: whether nothing may move.

| Rule                                       | How it is tested                                              |
| ------------------------------------------ | ------------------------------------------------------------- |
| Only what is on the screen is measured     | 3000 albums: the places asked for are fewer than 200          |
| A new change goes on from where things are | A second change halfway: no jump of more than a few pixels    |
| Nothing moves when nothing has changed     | A redraw with the same content starts no animation            |
| With `still()` nothing moves               | No animation runs                                             |
| Nothing is left behind                     | No `style` attribute after the end, nor after an interruption |
| The focus stays                            | The same element has it before, during and after              |
| Nothing waits                              | The new content is there before the first frame of the motion |
