# Contract: the shared parts

What `parts.js` gives to the sections. All of them return a template. Values are escaped by Lit, so a caller passes plain
text, never HTML.

| Part                                               | Gives                                                                   |
| -------------------------------------------------- | ----------------------------------------------------------------------- |
| `icon(name, full)`                                 | An icon of `index.html`                                                 |
| `button(label, variant, data, {off, busy, name})`  | A button. `data`: an object, `{ask: '…'}` becomes `data-ask`            |
| `link(label, href, variant, name)`                 | A link that looks like a button. Outside addresses open in a new tab    |
| `menu(label, rows, {side, arrow, name})`           | A menu                                                                  |
| `art(src, behind)`                                 | A cover, or an icon in its place                                        |
| `item({src, title, status, actions, tone, name, href})` | A row. `actions`: a function that gets the name for its buttons    |
| `section(title, about, rows, action)`              | A list with a heading, or nothing without rows                          |
| `note(title, about, actions)`                      | A notice in the page                                                    |
| `head`, `tabs`, `finder`, `empty`, `waiting`       | As today                                                                |

## Rules

- `name` is what a screen reader hears after the label: "Import: Showbiz". A button in a row always has one.
- A function returns `nothing` of Lit, not an empty text, if there is nothing to show.
- An attribute that a click handler reads keeps its name (`data-…`), so the handlers in `page.js` do not change.
- A list whose rows can change uses `repeat`, with a key that does not depend on the place.

## A section

```js
export const inbox = tab => html`…`;
```

`pages` in `page.js` names the function of each section. It returns a template and changes nothing.
