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

It makes 3000 albums up, with covers, and takes about 45 seconds in Chromium and as long in Firefox. Name one of them to time only
that one. Run nothing else meanwhile. Before the change, on 2026-12-26, the medians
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

After T018a and T018d. Chromium: 3000 albums, by `speed.py`. Firefox: with covers, by a script that is not kept (T018c), so compare
its columns only with each other:

| Step                  | Chromium, 3000 | Firefox before 008, 1200 | Firefox now, 1200 | Firefox now, 3000 |
| --------------------- | -------------- | ------------------------ | ----------------- | ----------------- |
| Search                | 56             | 332                      | 49                | 78                |
| Clear                 | 38             | 564                      | 38                | 58                |
| Group by decade       | 93             | 729                      | 46                | 72                |
| Group by artist       | 95             | 678                      | 47                | 65                |
| To an album           | 122            | 223                      | 53                | 96                |
| Back to the list      |                | 520                      | 69                | 125               |
| To Needs attention    | 97             | 227                      | 91                | 107               |
| To Maintenance        |                | 109                      | 81                | 103               |
| To All                |                | 523                      | 48                | 65                |
| To Inbox              | 64             | 218                      | 58                | 63                |
| To Library            | 47             | 511                      | 51                | 67                |

At the end (T025), with 3000 albums and covers, both by `speed.py`. All are within the limits. An album opens and closes with a
motion of 260 ms, which ends later:

| Step             | Chromium | Firefox | Limit |
| ---------------- | -------- | ------- | ----- |
| Search           | 76       | 88      | 110   |
| Clear            | 48       | 70      | 110   |
| Group by decade  | 118      | 87      | 330   |
| Group by artist  | 98       | 87      | 330   |
| Nothing new      | 19       | 15      | 110   |
| Open an album    | 112      | 135     | 330   |
| - its motion     | 379      | 377     |       |
| Back to the list | 92       | 137     | 330   |
| - its motion     | 358      | 383     |       |
| Tab 24-bit       | 50       | 77      | 330   |
| Tab Vinyl        | 79       | 73      | 330   |
| Tab Attention    | 105      | 129     | 330   |
| Tab Maintenance  | 83       | 124     | 330   |
| Tab All          | 46       | 96      | 330   |
| To Settings      | 41       | 140     | 330   |
| To Inbox         | 49       | 108     | 330   |
| To Discover      | 24       | 66      | 330   |
| To Playlists     | 26       | 43      | 330   |
| To Library       | 55       | 88      | 330   |

After another grouping, the albums below the screen take up to 4 seconds to be there, with 3000 of them: one part for each frame.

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
