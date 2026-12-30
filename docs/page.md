# The page

`groovedex ui` opens the page in your browser. Its buttons run [commands](commands.md) that you can also type. Only your
computer can open the page, and the page never shows the saved keys.

The page is light or dark, as your computer is set. The button with the sun or the moon switches to the other theme, and
your browser remembers it. Press the button again to follow the computer.

While you have no library, the page shows only a setup screen. Only the library folder is needed: source folders,
downloads and lyrics are optional. "Accessibility" there has the choices for the theme, the contrast, the movement and
the text size. The setup saves everything at once and then opens the Inbox, or the Library if you gave no source folder.

## Library

<picture>
  <source media="(prefers-color-scheme: light)" srcset="../.github/assets/library/light.png">
  <img src="../.github/assets/library/dark.png" alt="The Library section: a grid of album covers, with a search field, filters and a menu for groups" width="1920">
</picture>

Your albums are here, with search, filters and groups. The search and the groups stay in view while you scroll, and your
browser remembers the groups. "Newest first" shows what came last. Point at a cover to play the album from there. Live
albums, EPs, compilations and other kinds have a mark, and their own filter if you have any.

The search looks in albums, artists, songs and genres. Accents do not matter. If nothing has the words as you typed
them, the search shows what is close: the words in another order, or with a wrong letter. The songs with these words in
their title are above the albums, three at first.

The search also takes a field with a value, such as `year:1990..1999`, as [`groovedex search`](commands.md#search) does.
It then lists all songs that fit below the albums, and "Save as playlist" makes a
[playlist that follows the search](playlists.md#playlists-that-follow-a-search). "?" beside the search shows examples.

"Shuffle" plays what is shown in random order.

"Numbers" counts your songs, hours and albums. After a search with a field, it counts only what fits. "Save the list of
albums" there makes a CSV file of the same albums.

### An album

<picture>
  <source media="(prefers-color-scheme: light)" srcset="../.github/assets/album/light.png">
  <img src="../.github/assets/album/dark.png" alt="An album: its cover, its songs with their quality and length, its edition, and the player at the bottom" width="1920">
</picture>

Press a cover to see the songs and the edition of the album. There you can play the songs, get a better copy, correct a
wrong match, or remove the album. Press the name of the artist to see all their albums.

The menu at the end of each song shows its lyrics, its spectrum and its tags. The song does not have to play. "Previous
song" and "Next song" lead through the album, and you can play the song while you see its spectrum. Several suspect
songs share one box: "Show the songs" lists them, and "Get copies of all" asks you first.

You can also [correct the album by hand](library.md#correct-by-hand). In the "More" menu, "Edit" changes its tags or
those of several songs, and "Change cover" shows the present cover and others. Press a cover to see it large. The menu
with the stars, at the title and at each song, also has the heart. "Most stars first" in Library sorts the albums.

Beside the songs are facts about the edition, the [files that came along](import.md#booklets-logs-and-cue-sheets), links
to other services, and the credits. Press a name to see all songs of that person.

The "More" menu also has:

- "Show all tags": the tags of each song, in the file and in the database, with the differences first. It also names the
  other versions of the song in your library.
- "Show back cover and booklet": the [other pictures](services.md#pictures) of the release.
- "Open in player": starts [your own player](services.md#your-own-player).

### Needs attention

This filter lists the suspect songs with their spectrum, the missing songs, and what you hid there. The buttons beside
the search lead to each list. The search field works here too. A long list begins with 200 rows, and "Show all" adds the
rest. "Get copies of all" and "Download all" ask you first.

"It's fine" on a suspect song tells groovedex to treat the song as genuine. [Fake quality](library.md#fake-quality)
explains why a song is suspect.

### Could be better

This filter lists the albums under 24-bit, such as those from a CD. They have no fault, but a
[better edition](library.md#hi-res-editions) may exist. "No better version exists" takes an album off the list.

### Maintenance

The tools are in four groups. Those that look for problems:

- check your library
- find missing songs
- find [duplicate albums](library.md#duplicate-albums), and choose which ones to remove
- see the tags that another program changed in your files, and take them over

Those that repair and fetch:

- get lyrics and [tags](import.md#tags)
- find covers for the albums that lack one, or have a small one
- move the [leftover files](library.md#leftover-files) of your library to the trash

Copies:

- make [backups](library.md#data-and-backups), restore them or download them
- make [the copy for the phone](phone.md)
- [clear the imported downloads](soulseek.md#clear-the-imported-downloads)
- compare your library with another folder

And what you can share, only when you press the button:

- the fingerprints of your songs, with [AcoustID](services.md#acoustid)
- your albums, in [your collection at MusicBrainz](services.md#your-collection-at-musicbrainz)

## Inbox

<picture>
  <source media="(prefers-color-scheme: light)" srcset="../.github/assets/inbox/light.png">
  <img src="../.github/assets/inbox/dark.png" alt="The Inbox section: three albums that are ready to import, each with the buttons Play, Choose a match and Import" width="1920">
</picture>

The Inbox lists the folders, [zips](import.md#zips) and [loose songs](import.md#loose-songs) to import, with the quality
of their files. "Play" lets you hear a folder or a song first. The buttons on top lead to each list and say how long it
is, and the search looks in all of them.

- "Import" works like `groovedex import --auto`: it takes sure matches only.
- "Choose a match" is for the other albums. It shows the MusicBrainz releases with their songs. It is the page's form of
  `groovedex import --skipped`, and also lists the albums that imports from other folders skipped. Each release says
  what cost it points, and why it is higher in the list than one with
  [nearly the same score](commands.md#album-matches). If MusicBrainz lacks the album, "Copy the song list" and "Add it
  to MusicBrainz" help you to add it. A tick marks each song that fits. After your choice, the next folder that needs
  one opens.
- "Import as it is", beside the releases, keeps the tags of the files, without MusicBrainz.
- "Import anyway" takes a folder with [damaged songs](import.md#damaged-songs) as it is.
- "Import by the album tags" is for a folder with
  [songs of several albums](import.md#songs-of-several-albums-in-one-folder).
- "Import options" has the options of [`groovedex import`](import.md). They count for the next import only.
- "Remove from the list" hides a folder, also from the [automatic import](import.md#automatic-import). "Show again", at
  the end of the Inbox, brings back the folders and the downloads that you took off the list.
- "Delete the files" moves a folder to the trash.
- "Copy the path" in the menu of a row shows and copies the whole path. The row leaves out the source folder.
- "Other folders" imports any folder, zip or song by its path, and imports a folder of your sources again.
- "Past imports" lists the last imports and what they added. "Show log" there has the log of an automatic one.

### The queue

The Inbox shows the queue of imports and downloads, and how far each album of an import is. Imports go first. After a
restart of groovedex, the queue goes on, and what cannot start then stays there with the reason and "Try again".

"Stop" lets a task finish the file that it writes. If that takes too long, press "Stop at once". If more tasks wait, the
button says "Stop all", and asks before it empties the queue.

### Replaced files

The Inbox also holds the [files that left your library](library.md#undo), and "Restore" puts them back. Each says its
quality and what your library has now. "Compare" plays the old and the current file: "Switch" in the player changes
between them at the same place in the song. The menu of a row has "Delete for good".

## Discover

Before a search, this section shows what is new from your artists, and artists that you may like. "Listen" plays
previews of an artist, and "Save for later" keeps the artist in a separate list. The tab "Albums you lack" lists what
your library lacks [of all its artists](discover.md#albums-you-lack).

After a search, it shows the albums, EPs, singles and live albums of an artist. "See songs" shows the songs of each
edition. A ring marks each cover that you can select to download. The cover of an album that you have opens it in your
library. If a download fails, the cover says so, and you can select it again.

[Discover](discover.md) describes where the suggestions come from.

## Playlists

Your playlists come first: the `.m3u8` files in the library folder, to play them. A playlist that follows a search also
has "Show songs". Below are the tools to make more:

- check a [playlist from Spotify](playlists.md#playlists-from-spotify)
- make the [playlists from ListenBrainz](playlists.md#playlists-from-listenbrainz)
- make a playlist [of a concert](playlists.md#playlists-of-concerts)
- make [a mix](playlists.md#a-mix) or the [smart playlists](playlists.md#smart-playlists)
- update [your plays](playlists.md#your-plays)

The files that groovedex made are at the end.

## Settings

"Save" and "Discard" show once you change something, and count for "General", "Services" and "Phone and server"
together. A mark shows which tabs have changes, and the browser asks before you close the page with unsaved ones. While
a task runs, you can change settings, but save them only when it is done. If a value is wrong, the page opens its field
and says there what is wrong.

Your changes go to `config.toml`. [Configuration](configuration.md) lists the settings. Only the switch for the
[automatic import](import.md#automatic-import) and the choices under [Accessibility](#accessibility) are not in that
file.

This section also checks slskd. If helper programs are not installed, "General" and the setup name them at the top. "Ask
it now" asks your [music server](services.md#music-server) to look for new files.

## Tasks and messages

The box of the task says how far it is, with a bar where the end is known, and so does the title of the browser tab. If
a task ends while you are elsewhere, the title says how it went until you come back. "Show log" shows what groovedex
does, line by line, and "Copy the log" copies all of it, for example to ask for help. In a narrow window, press the text
of the task to see its log. Once you close a finished task, it stays closed.

After a task, "Show problems" lists what went wrong, with links to the albums and to the tool that helps. In a queue, a
task that fails does not stop the others. The box says "1 failed", and at the end "Show problems" lists the reason of
each if several failed.

Errors and messages with "Undo" stay until you close them. Escape closes the newest. Three show at a time: a fourth
takes the place of the oldest "Undo". If groovedex stops, the page says so. When it runs again, you are back at the same
place, with what you typed.

## Player

<picture>
  <source media="(prefers-color-scheme: light)" srcset="../.github/assets/lyrics/light.png">
  <img src="../.github/assets/lyrics/dark.png" alt="The lyrics of a song in large type, with the current line highlighted, above the player" width="1920">
</picture>

With the player you can check songs by ear. The space bar plays and pauses, and the media keys of your keyboard work
too. A song that cannot be played is skipped, and a message names it. After the last song the player stays until you
close it. The cover and the title lead to the album, the artist to all their albums. The browser remembers the volume.
In a narrow window it is behind its button.

"Lyrics" shows the words as they are sung, so you hear at once if they are wrong or late. Press a line to go there. If
you scroll away, the lyrics stay there. "Back to the line" brings back the line that is sung. "Translate" shows
[a translation](services.md#translated-lyrics) under each line, if you have set a key for it. Escape closes the lyrics.

## Accessibility

The page follows your computer and your browser: light or dark, more contrast, less movement, forced colors, the text
size and the zoom. "Accessibility" in Settings changes four of these for this browser only, at once and without "Save":

| Choice    | What you can choose                                        |
| --------- | ---------------------------------------------------------- |
| Theme     | Light or dark                                              |
| Contrast  | "More" has no grey text, and clear edges around everything |
| Movement  | "None" stops all animations                                |
| Text size | 115% to 200%, on top of the text size of the browser       |

Everything works with the keyboard alone. The first press of Tab offers "Skip to the content", and Escape closes what is
open. The page is made for screen readers too, but nobody who uses one each day has tried it yet. If you cannot use
something, [report it as a bug](https://github.com/sravioli/groovedex/issues/new?template=bug_report.yml).

## How the page is made

The page has no build step. It is made with [Lit](https://lit.dev), and albums glide with [Motion](https://motion.dev).
Its search forgives typing errors with [uFuzzy](https://github.com/leeoniya/uFuzzy). Its look comes from
[Basecoat](https://github.com/hunvreus/basecoat), with [Lucide](https://lucide.dev) icons and the
[Geist](https://github.com/vercel/geist-font) font. The icons are in `src/groovedex/page/index.html`. The other files
are in `src/groovedex/page/vendor`, with the licenses of all six.
