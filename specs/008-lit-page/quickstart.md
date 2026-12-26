# Quickstart: is the page as it was?

## 1. Tests

```sh
uv run pytest tests/test_accessibility.py tests/test_redraw.py tests/test_lit.py tests/test_page.py
uv run ruff check .
```

All pass, and none is skipped: they need Node and Chromium.

## 2. Speed

```sh
uv run python specs/008-lit-page/speed.py
```

It makes 3000 albums up and takes about 40 seconds. Run nothing else meanwhile. Before the change, on 2026-12-26, the medians
of two runs in milliseconds, until the page is painted:

| Step            | Run 1 | Run 2 | Limit | Now  |
| --------------- | ----- | ----- | ----- | ---- |
| Search          | 251   | 243   | 110   | over |
| Clear           | 506   | 425   | 110   | over |
| Group by decade | 437   | 430   | 330   | over |
| Group by artist | 402   | 408   | 330   | over |
| To Settings     | 62    | 67    | 330   | ok   |
| To Library      | 353   | 301   | 330   | both |

The limits are those of `UI-GUIDELINES.md` with 10% leeway (SC-002). A search counts from the key. The times above
still include the pause of 120 ms after a key, which goes (FR-009). The script names each step that is over, and then ends with code 1.

## 3. By eye

For each section, with a made-up library, never the real one: before and after, in light and dark, at 1440, 850 and 390 px.

1. Type in a search field while a task runs: the text and the caret stay.
2. Open a menu and "More options" while a task runs: they stay open.
3. Put the focus on a button of a row and take another row away: the focus stays.
4. Play a song, go through all sections, open the lyrics, go back.
5. Open an album from far down the list, then go back.
6. Stop groovedex and start it again: the page says so and comes back.
