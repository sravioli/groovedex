# Contract: the shared parts

What `parts.js` gives to the sections. All of them return a template. A label or a text is plain text, which Lit escapes, or a
template. Never HTML as text.

| Part                                                    | Gives                                                                                     |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `icon(name, full)`                                      | An icon of `index.html`                                                                   |
| `labelled(label)`                                       | A label with the icon of its action. A template as label gets none                        |
| `button(label, variant, attributes, {off, name})`       | A button. `attributes`: an object with full names, `{'data-ask': '…', 'aria-label': '…'}` |
| `link(label, href, variant, name)`                      | A link that looks like a button. Outside addresses open in a new tab                      |
| `menu(label, rows, {side, arrow, name})`                | A menu                                                                                    |
| `art(src, behind)`                                      | A cover, or an icon in its place                                                          |
| `entry(label, attributes, {off, alone, name})`          | A button in a menu. `alone`: only while groovedex does nothing else                       |
| `item({key, src, title, status, actions, tone, name, href})` | A row. `actions`: a function that gets the name for its buttons. `key`: else `href` or `name` |
| `kept(rows)`, `keyed(key, row)`                         | Rows that keep their element, by key. `section` does it by itself                         |
| `section(title, about, rows, action)`                   | A list with a heading, or nothing without rows                                            |
| `note(title, about, actions)`                           | A notice in the page. `actions` as in `item`                                              |
| `head`, `tabs`, `finder`, `empty`, `waiting`            | As today                                                                                  |

## Attributes

- `true` gives the attribute without a value; `false`, `null` and `undefined` take it away; all else is its text.
- `disabled` is not among them: `off` sets it.

## Rules

- `name` is what a screen reader hears after the label: "Import: Showbiz". A button in a row always has one, unless its label
  is the name itself.
- A line of text is one value, joined before it goes in: pieces beside each other are drawn a fraction of a pixel elsewhere.
- A function returns `nothing` of Lit, not an empty text, if there is nothing to show.
- An attribute that a click handler reads keeps its name, so the handlers in `page.js` do not change.
- A list whose rows can change uses `repeat`, with a key that does not depend on the place.
- What tests replace, such as `call`, `sure` and `askFor`, stays a `function`, also after it moved.

## A section

```js
export const inboxPage = tab => html`…`;
```

`pages` in `page.js` names the function of each section. It returns a template, changes nothing and asks for nothing (research
10). Its name ends in `Page`, as `match` is also a value.
