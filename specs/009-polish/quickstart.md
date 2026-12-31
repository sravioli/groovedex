# Quickstart: can everyone use it, and is it polished?

## 1. Tests

```sh
uv run --locked --with pytest-xdist pytest -q -rs -n auto
uv run ruff check .
uv run python specs/008-lit-page/speed.py
```

All pass, and each step of the timings is within its limit.

## 2. The main tasks

Import what arrived, choose a match, correct an album, play a song and read its lyrics. Each one from start to end, on a made-up
library, never the real one:

| With                                    | Good is                                  |
| --------------------------------------- | ---------------------------------------- |
| The keyboard alone                      | The focus is always seen, and never lost |
| Orca and Firefox, with the screen off   | Each step is told, once                  |
| 400% zoom at 1280 px                    | No scrolling sideways, nothing covered   |
| Text at 200% in the browser             | Nothing cut off                          |
| Forced colors, light and dark           | Edges, focus, states and icons are seen  |
| More contrast, light and dark           | No grey text                             |
| A touch screen, or one that is emulated | Nothing is pressed by mistake            |

## 3. The options

Set each one, load the page again, look at each section, and set it back. Then in a private window, and with two tabs.

## 4. The rules

Take ten rules at random. Each is in `DESIGN.md` or in `UI.md`, not in both.

## 5. Motion

For each animation in `motion.md`: type fast, press twice, scroll meanwhile, use the keyboard, on a phone's width, in light and dark, in
Chromium and Firefox, with 3000 albums, and with less movement.

## Last run: 2026-12-31

- 1574 tests passed, none skipped. ruff found nothing.
- axe 4 on 210 scenes in Chromium, light and dark: one report, that two buttons of a row lie under the open menu of that row.
- `POLICY` is that of `main`. New in `vendor/`: Motion and uFuzzy, both agreed.
- Not done by hand: Orca, a real phone, a real touch screen.

`speed.py 3000`, medians in milliseconds:

| Step             | Limit | Chromium | Firefox |
| ---------------- | ----- | -------- | ------- |
| Search           | 110   | 52       | 67      |
| Clear the search | 110   | 36       | 52      |
| Nothing new      | 110   | 17       | 29      |
| Group by decade  | 330   | 104      | 75      |
| Open an album    | 330   | 53       | 87      |
| Back to the list | 330   | 80       | 91      |
| Slowest tab      | 330   | 62       | 75      |
| Slowest section  | 330   | 47       | 70      |
