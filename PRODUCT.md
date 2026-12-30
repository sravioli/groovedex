# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Mainly:** careful collectors. They keep their own music files on Linux, want correct tags and real quality, and can
  install a program from Git.
- **Also:** anyone with music files, including people who are new to tags, FLAC or Soulseek. The page must be clear to
  them without a manual.

## Product Purpose

groovedex imports music folders into a clean library, then finds what is broken or missing and helps to fix it.

The page is mostly for looking after the library, in short visits: import what arrived, choose a match, fix what is wrong.
It also plays music, but to examine it, not to enjoy it: to check an album or a song, its sound and its lyrics.

It succeeds when the library is right and the person had little to do for it.

## Positioning

groovedex writes only what it is sure of. Without proof, it leaves things as they are and says so. What leaves the library
can be put back.

## Operating Context

- The page runs in a browser on the same computer as the library. No other computer can open it.
- Tasks can take minutes or hours. The page can be closed meanwhile, and says what is going on when it is opened again.
- Each button that changes the library runs a command that a person can also type.

## Capabilities and Constraints

- Five sections: Library, Inbox, Discover, Playlists and Settings, with a player, lyrics and a queue of tasks.
- Libraries of 3000 albums and more must stay fast.
- Plain HTML, CSS and JavaScript, without a build step. Libraries are kept in the repository, in `vendor/`.
- groovedex does one task at a time. Imports and downloads can wait in a queue.

## Brand Commitments

- **Fixed:** groovedex works offline and privately. No script, font or tracker from another server. Services are asked only
  for what the page says.
- **Wanted of the interface:** snappy, responsive and polished. Animations and effects that are a pleasure, but no slop:
  every detail is thought out.
- **Open to change:** the look, the wording and the sections, but the maintainer takes part in most decisions. Ask before
  you change them.

## Evidence on Hand

- Pictures of Library, an album, the Inbox and the lyrics, in light and dark: `.github/assets/`.
- What the page does: `docs/page.md`. How it looks, moves and speaks: `DESIGN.md`.
- There are no user studies, testimonials or usage numbers. Do not make them up.

## Product Principles

1. Never lose music.
2. Proof before action: a missing lyric is better than a wrong one.
3. Say what happened and what to do next.
4. Answer at once. What takes longer shows that it works.
5. Nothing on the page is there only for decoration.

## Accessibility & Inclusion

Everyone must be able to use groovedex. This is a requirement of the maintainer, not a wish, and comes before looks.

- The standard is WCAG 2.2: all of level A and AA, and AAA wherever it can be met.
- The page follows the settings of the computer for theme, contrast, forced colors, motion and text size, and offers its own
  options for all of them but forced colors.
- The rules, and what is not met yet, are in `UI.md` under "Everyone can use it".
