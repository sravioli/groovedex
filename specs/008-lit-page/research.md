# Research

1. **Templates, not Lit components.** A component has its own shadow root, which `page.css` and Basecoat do not reach. The
   page also finds inputs by ID and handles clicks for the whole document. Templates keep all of that, as Settings shows.
   Rejected: components without a shadow root, which add a layer and give nothing here.
2. **`repeat` with a key for each list that can change.** Without keys, Lit turns the row that goes into the one below it, and
   the focus and the picture end up in the wrong row. The key is what identifies the thing: an ID, a folder or a path, not
   the place in the list.
3. **Attributes as an object.** `button()` takes its attributes as text today, such as `data-ask="…"`. Lit cannot put text
   there. A small directive in `parts.js` sets an object of data values instead. Rejected: a full template at each of the 97
   buttons, which would lose their common look.
4. **A row gives its name to its buttons.** `named()` searches finished HTML for buttons and adds the name of the row. There
   is no finished HTML in Lit. So the actions of a row are a function that gets the name. Rejected: changing the elements
   after the draw, as Lit does not expect that.
5. **What the person changes in the browser needs `live`.** Lit compares with what it drew last, not with what is there now.
   This concerns typed text, ticks and open folds.
6. **Shared values stay where they are written.** A module can read what another exports with `let`, also after it changed,
   but cannot set it. So a value moves to `state.js` only if a section needs it, together with the function that sets it.
   Rejected: a state library, or one large object, which would touch every line.
7. **The tests in Node keep their form.** They run the page as one script and replace functions such as `call`. The stand-in
   gives text for a template, so the tests stay as they are. It puts all modules in one scope, so names at the top of a
   module are unique over the page. Until the end, the parts for text have names of their own, such as `buttonText`. What only
   a browser can show is tested there.
8. **A redraw still waits** while a button is pressed or a menu is open. Elements now stay, but a row could still move away
   under the pointer.
