"""`groovedex listens`: how often the person played each song, from ListenBrainz.

A record keeps the sums of everything that was played, also of songs that the library lacks: one that comes later has its earlier plays.
"""

from __future__ import annotations

import fcntl
import json
import os
import sys
import time
import urllib.parse
from collections import defaultdict
from pathlib import Path

from beets.library import Item

from . import discography, discover, playlist, records
from .config import Failed, organizer_data_dir, user_setting, write_whole
from .fields import TYPES, open_library
from .playlist import title_key
from .text import norm_match

LISTENS = "https://api.listenbrainz.org/1/user/{}/listens"
MOST = 1000  # Listens in one answer.
COUNTED = ("plays", "last_played")  # What each song gets.


def record_path(library_db: Path) -> Path:
    """{"user", "until": the newest listen that counts, "from": while older ones lack: they are before this, "songs": {KEY: {"plays", "last", "artist", "title"}}}"""
    return library_db.with_suffix(".listens.json")


def read(library_db: Path) -> dict:
    path = record_path(library_db)
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}


def _add(songs: dict[str, dict], listen: dict) -> None:
    about = listen["track_metadata"]
    mapped = about.get("mbid_mapping") or {}
    # What the player read from the file goes before what ListenBrainz found by the names.
    recording = next((one for one in ((about.get("additional_info") or {}).get("recording_mbid"), mapped.get("recording_mbid"))
                      if isinstance(one, str) and discography.UUID.fullmatch(one)), "")
    artist = next((one["artist_credit_name"] for one in mapped.get("artists") or ()), about["artist_name"])
    song = songs.setdefault(recording or f"{artist}\n{about['track_name']}", {"plays": 0, "last": 0, "artist": artist, "title": about["track_name"]})
    song["plays"] += 1
    song["last"] = max(song["last"], listen["listened_at"])


def _pages(user: str, before: int | None, until: int):
    """The listens after `until` and before `before`, newest first: each time some of them, and before which time the others are."""
    while True:
        params = {"count": MOST} | ({"max_ts": before} if before else {})
        found = discover.of_user(LISTENS.format(urllib.parse.quote(user, safe="")), user, params)["payload"]["listens"]
        times = {one["listened_at"] for one in found}
        end = not found or min(times) <= until
        if len(times) > 1 and not end:  # The answer may have only some of its last second, and `max_ts` leaves that second out: once more with it.
            found, before = [one for one in found if one["listened_at"] > min(times)], min(times) + 1
        elif found:
            before = min(times)
        yield [one for one in found if one["listened_at"] > until], before
        if end:
            return


def update(user: str, library_db: Path) -> int:
    """Read what is new. Returns how many listens."""
    path, count = record_path(library_db), 0
    with path.with_suffix(".lock").open("w") as lock:  # The page, the timer and a terminal may do so at once.
        fcntl.flock(lock, fcntl.LOCK_EX)
        known = read(library_db)
        if known.get("user") != user:
            known = {"user": user, "until": 0, "from": None, "songs": {}}

        def save() -> None:
            write_whole(path, json.dumps(known, ensure_ascii=False))
        with discover.answers():
            if "from" in known:  # The first time. A long history takes minutes: each part is kept.
                for found, before in _pages(user, known["from"], 0):
                    for listen in found:
                        _add(known["songs"], listen)
                    known["until"], known["from"] = max([known["until"], *(one["listened_at"] for one in found)]), before
                    count += len(found)
                    save()
                    print(f"{count} plays read", flush=True)
                del known["from"]
            # shortcut: a play that a player sends later than a newer one is not seen; read all again if that matters.
            fresh = [listen for found, _ in _pages(user, None, known["until"]) for listen in found]  # All or none: the record knows no gap.
        for listen in fresh:
            _add(known["songs"], listen)
        known["until"] = max([known["until"], *(one["listened_at"] for one in fresh)])
        save()
    return count + len(fresh)


def count(library: Path, library_db: Path) -> tuple[int, int]:
    """Give each song its plays. Returns how many songs were played, and how many that the library lacks. The caller holds the lock of the library."""
    if not (known := read(library_db)):
        return 0, 0
    by_recording, by_name, plays, last = defaultdict(set), defaultdict(set), defaultdict(int), defaultdict(int)
    opened = open_library(library, library_db)
    with opened.transaction() as tx:  # Not the objects of beets: this runs after each import, and they take seconds in a large library.
        rows = tx.query("SELECT id, mb_trackid, title, artist, albumartist, artists FROM items")
        edited, *before = ({number: TYPES[name].from_sql(value) for number, value in tx.query("SELECT entity_id, value FROM item_attributes WHERE key = ?", (name,))}
                           for name in ("edited", *COUNTED))
    for number, recording, title, artist, albumartist, artists in rows:
        if recording:
            by_recording[recording].add(number)
        was = {field: change["was"] for field, change in json.loads(edited.get(number) or "{}").items() if "was" in change}
        for name in {artist, albumartist, *(Item._type("artists").from_sql(artists) or ()), was.get("artist", artist)}:
            for song in {title, was.get("title", title)}:
                by_name[norm_match(name or ""), title_key(song or "")].add(number)
    lacks = 0
    for key, song in known["songs"].items():
        name = norm_match(song["artist"]), title_key(song["title"])
        ids = by_recording.get(key) or (by_name.get(name) if all(name) else None) or ()
        lacks += not ids
        for one in ids:
            plays[one] += song["plays"]
            last[one] = max(last[one], song["last"])
    whole = known["songs"] and "from" not in known  # Else nobody knows that a song was never played.
    now = {row["id"]: (plays[row["id"]] if row["id"] in plays else 0 if whole else None, last.get(row["id"])) for row in rows}
    changed = {number for number, values in now.items() if values != tuple(one.get(number) for one in before)}
    with opened.transaction():
        for item in opened.items() if changed else ():
            if item.id not in changed:
                continue
            for name, value in zip(COUNTED, now[item.id], strict=True):
                if value is not None:
                    item[name] = value
                elif item.get(name, with_album=False) is not None:
                    del item[name]
            item.store()
    return len(plays), lacks


def run(user: str, library: Path, library_db: Path) -> int:
    from .importer import lock_library  # It needs this module.
    failed, new = None, 0
    try:
        new = update(user, library_db)
    except Failed as exc:  # What came until then counts.
        failed = exc
    with lock_library(library, library_db, organizer_data_dir()):
        matched, unknown = count(library, library_db)
        playlist.refresh(library, library_db)
    records.data(read=new, matched=matched, unknown=unknown)
    if failed:
        raise failed
    print(f"{new} new play(s). {matched} song(s) of the library were played, and {unknown} that it lacks.")
    return 0


def daily(library: Path, library_db: Path) -> None:
    """The look of the automatic import, once the person has read the plays. The import goes on, whatever happens here."""
    path, user = record_path(library_db), user_setting("listenbrainz_user")
    if not user or not path.exists() or time.time() - path.stat().st_mtime < discover.DAY:
        return
    os.utime(path)  # Not every few minutes, if there is no answer.
    try:
        run(user, library, library_db)
    except Exception as exc:
        print(f"Cannot read the plays: {type(exc).__name__}: {exc}", file=sys.stderr)
