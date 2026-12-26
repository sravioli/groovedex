# Research

1. **Templates, not Lit components.** A component has its own shadow root, which `page.css` and Basecoat do not reach. The
   page also finds inputs by ID and handles clicks for the whole document. Templates keep all of that, as Settings shows.
   Rejected: components without a shadow root, which add a layer and give nothing here.
2. **`repeat` with a key for each list that can change.** Without keys, Lit turns the row that goes into the one below it, and
   the focus and the picture end up in the wrong row. The key is what identifies the thing: an ID, a folder or a path, not
   the place in the list.
3. **Attributes as an object.** `button()` takes its attributes as text today, such as `data-ask="…"`. Lit cannot put text
   there. A small directive in `parts.js` sets an object of attributes instead: `data-…`, but also
   `aria-label`, `title` and others that buttons have. Rejected: a full template at each of the 97
   buttons, which would lose their common look.
4. **A row gives its name to its buttons.** `named()` searches finished HTML for buttons and adds the name of the row. There
   is no finished HTML in Lit. So the actions of a row are a function that gets the name. Rejected: changing the elements
   after the draw, as Lit does not expect that.
5. **What the person changes in the browser needs `live`.** Lit compares with what it drew last, not with what is there now.
   This concerns typed text, ticks and open folds.
6. **Shared values stay where they are written.** A module can read what another exports with `let`, also after it changed,
   but cannot set it. So a value moves to `state.js` only if a section needs it, together with the function that sets it,
   and so do questions about it that several sections ask, such as `albumOf` and `missing`.
   Rejected: a state library, or one large object, which would touch every line.
7. **The tests in Node keep their form.** They run the page as one script and replace functions such as `call`. The stand-in
   gives text for a template, so the tests stay as they are. It puts all modules in one scope, so names at the top of a
   module are unique over the page. Two clash today: `nothing` of Lit with our own, and the state `match` with the page of
   that name. Until the end, the parts for text have names of their own, such as `buttonText`. What only
   a browser can show is tested there.
8. **A redraw still waits** while a button is pressed or a menu is open. Elements now stay, but a row could still move away
   under the pointer.
9. **Speed: first what is on the screen, then the rest.** The page holds all albums, so a search in
   them needs no pause: that is for searches that ask a server. Clearing one takes 305 to 386 ms without the pause and may take 110. Lit
   alone will hardly do that, as 3000 new albums are made at once. If so, the first draw makes the albums on the screen and
   some more, and the rest follows in small parts. Rejected: only ever drawing what is on the screen, because then the search
   of the browser and a screen reader miss the others. To solve on the way: the way back needs the height of the whole list
   before it scrolls. `speed.py` then has to time the first full screen, and check that the rest arrives.
   Measured later (T018a): Firefox needs about 0.3 ms for each album that comes back into the page, so the albums stay in it, hidden.
   Rejected: `cache` of Lit (takes them out one by one) and `content-visibility: hidden` (no faster in Firefox).
   Later still (T018d): `display: none` makes Firefox build everything again too (64 ms away, 129 ms back, with 1200 albums). A list
   that is pulled out of the layout by a negative margin and clipped keeps all of it (12 and 10 ms). Three things undo that: another
   width for the list, another height for the box around it, and a new element beside it, as Firefox then works out the style of all
   that follows. `inert` takes 0.4 ms for each group, so it comes in parts, after the page is shown.
10. **A template asks for nothing.** Today `match`, `rematch` and `discover` start a request while they are drawn, and `library`
    writes `form.kind` and `onShow`. With Lit, a draw inside a draw breaks. So the requests go to `askFacts`, which `draw` calls
    first and which does the same for albums and searches already. `onShow` and `form.kind` are worked out there too.
11. **Nobody else changes what Lit drew.** Lit does not notice it. Three places do that today: a picture that fails is taken
    out (it gets `hidden` instead), `hold()` switches a button off and on (so `button()` compares `disabled` with what is there,
    by `live`), and the first page is written by hand (it is emptied before the first draw by Lit). Styles that the motion sets
    and takes away are fine, as no template sets them on the same elements.
12. **A redraw without news costs time too.** For text, the page compares two texts and stops. Lit goes through all 3000 albums.
    If that takes more than 110 ms, `guard` skips a group whose albums are the same.
