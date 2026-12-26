# Contract: `looks.js`

A plain script in the `<head>`, not a module: it must run before the first thing is drawn. It takes the place of `theme.js`.

| Option   | Key in `localStorage` | Values                             | What it writes on `<html>`                 |
| -------- | --------------------- | ---------------------------------- | ------------------------------------------ |
| Theme    | `theme`               | `light`, `dark`                    | class `dark`                               |
| Contrast | `contrast`            | `more`, `usual`                    | `data-contrast="more"`                     |
| Movement | `movement`            | `none`, `full`                     | `data-still`                               |
| Text     | `text`                | `115`, `130`, `150`, `200`         | `style="font-size:130%"`                   |

- No value, or one that is unknown: as on the computer. A theme that was chosen before this change stays.
- `window.looks.get(name)`: the value, or `''` for "As on the computer".
- `window.looks.set(name, value)`: applies at once and keeps it. `''` takes it away. If the browser keeps nothing, it lasts until a reload.
- A change on the computer, or in another tab, applies at once.
- It dispatches `looks` on `document` after each change.
- The button for light and dark stays where it is, and sets the same option.
