# Quickstart: is the page as it was?

## 1. Tests

```sh
uv run --locked --with pytest-xdist pytest -q -rs -n auto
uv run ruff check .
```

All pass, in about 3 minutes. None of the tests of the page is skipped: they need Node and Chromium.

## 2. Speed

```sh
uv run python specs/008-lit-page/speed.py
```

It makes 3000 albums up and takes about 40 seconds. Run nothing else meanwhile. Before the change, on 2026-12-26, the medians
of two runs in milliseconds, until the page is painted. "Nothing new" is a redraw that changes nothing:

| Step               | Run 1 | Run 2 | Limit | Now         |
| ------------------ | ----- | ----- | ----- | ----------- |
| Search             | 265   | 240   | 110   | over        |
| Clear              | 455   | 432   | 110   | over        |
| Group by decade    | 403   | 430   | 330   | over        |
| Group by artist    | 397   | 372   | 330   | over        |
| Nothing new        | 32    | 36    | 110   | ok          |
| To Settings        | 55    | 62    | 330   | ok          |
| To Needs attention | 251   | 281   | 330   | ok          |
| To an album        | 84    | 80    | 330   | ok          |
| To Inbox           | 31    | 31    | 330   | ok          |
| To Discover        | 19    | 14    | 330   | ok          |
| To Playlists       | 10    | 12    | 330   | ok          |
| To Library         | 300   | 371   | 330   | over once   |

After it, with the albums drawn in parts (T016, T017), on the same day. The time is that of the first screen, and the others
are all there at most 0.9 seconds later:

| Step               | Run 1 | Run 2 | Limit | Now |
| ------------------ | ----- | ----- | ----- | --- |
| Search             | 93    | 93    | 110   | ok  |
| Clear              | 85    | 86    | 110   | ok  |
| Group by decade    | 134   | 137   | 330   | ok  |
| Group by artist    | 98    | 97    | 330   | ok  |
| Nothing new        | 25    | 26    | 110   | ok  |
| To Settings        | 91    | 92    | 330   | ok  |
| To Needs attention | 255   | 257   | 330   | ok  |
| To an album        | 79    | 83    | 330   | ok  |
| To Inbox           | 31    | 31    | 330   | ok  |
| To Discover        | 14    | 14    | 330   | ok  |
| To Playlists       | 17    | 8     | 330   | ok  |
| To Library         | 235   | 229   | 330   | ok  |

After T018a, on the same day. Chromium: 3000 albums, by `speed.py`. Firefox: 1200 albums with covers, two rounds, by a script that
is not kept (T018c), so compare only its two columns with each other:

| Step               | Chromium | Firefox before 008 | Firefox now |
| ------------------ | -------- | ------------------ | ----------- |
| Search             | 71       | 332                | 172         |
| Clear              | 76       | 564                | 55          |
| Group by decade    | 123      | 729                | 230         |
| Group by artist    | 82       | 678                | 199         |
| To an album        | 112      | 223                | 143         |
| Back to the list   |          | 520                | 193         |
| To Needs attention | 94       | 227                | 194         |
| To All             |          | 523                | 104         |
| To Inbox           | 80       | 218                | 140         |
| To Library         | 85       | 511                | 170         |

The search takes longer than 110 ms in Firefox: it takes out the albums that do not fit one by one.

The limits are those of `UI-GUIDELINES.md` with 10% leeway (SC-002). A search counts from the key. The times before
the change include the pause of 120 ms after a key, which is gone (FR-009). The script names each step that is over, and then ends with
code 1.

## 3. Pictures

```sh
uv run python specs/008-lit-page/pictures.py AFTER BEFORE
```

`AFTER` and `BEFORE` are folders outside the repository. It names each picture, and each text of what a screen reader gets, that
is not the same in both. There are none, other than those of FR-008 and FR-009.

## 4. By eye

For each section, with a made-up library, never the real one: before and after, in light and dark, at 1440, 850 and 390 px.

1. Type in a search field while a task runs: the text and the caret stay.
2. Open a menu and "More options" while a task runs: they stay open.
3. Put the focus on a button of a row and take another row away: the focus stays.
4. Play a song, go through all sections, open the lyrics, go back.
5. Open an album from far down the list, then go back.
6. Stop groovedex and start it again: the page says so and comes back.
