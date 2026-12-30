# Contract: `moves.js`

All motion that JavaScript makes. It knows no section and no class of an album.

- An element that may glide has `data-moves="KEY"`. The key is the same before and after a redraw, and once on the page.
- `const before = measure(boxes, order)` before the draw, `settle(before)` after it. `boxes()` gives what holds the parts that glide,
  `order` the keys of all of them. `draw()` does both, no section calls them. (`look` and `play` are taken: the tests put all modules
  in one scope.)
- `go(find, draw)` for the cover: `find()` gives it, before and after `draw()`. The module imports nothing from `page.js`, and tells by
  `moving()` whether a redraw must wait.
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
