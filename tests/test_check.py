"""What `groovedex check` says of the sound, and the person's word about it."""

import json
import os
import subprocess

import pytest
from beets.library import Item, Library

from groovedex import check, config, scan, spectrum


@pytest.fixture
def library(tmp_path):
    root = tmp_path / "lib"
    db = config.organizer_library_db(root)
    beets = Library(str(db), directory=str(root))
    for number in range(1, 6):
        path = root / f"Art/Alb/{number}.flac"
        path.parent.mkdir(parents=True, exist_ok=True)
        path.touch()
        beets.add(Item(title=str(number), album="Alb", artist="Art", path=os.fsencode(path)))
    return root, db


def entries(db):
    path = config.verdicts_path(db)
    return json.loads(path.read_text()) if path.exists() else {}


def test_a_stop_keeps_what_was_analyzed(library, monkeypatch):
    root, db = library
    seen = []

    def analyze(self, path):
        if len(seen) == 3:
            raise KeyboardInterrupt
        seen.append(path)
        self.entries[str(path)] = {"stamp": "s", "notes": ["stops at 16 kHz"] if path.name == "1.flac" else [], "ok": False}
        self.changed.add(str(path))
        return self.entries[str(path)]["notes"]
    monkeypatch.setattr(spectrum.Verdicts, "notes", analyze)
    monkeypatch.setattr(check.os, "cpu_count", lambda: 1)  # One after the other.
    with pytest.raises(KeyboardInterrupt):
        check.analyze_new(root, db)
    assert len(entries(db)) == 3
    seen.clear()
    assert check.analyze_new(root, db) == 0 and len(seen) == 2 and len(entries(db)) == 5  # Only the others.


def test_the_word_of_the_person(library, capsys):
    root, db = library
    path = root / "Art/Alb/1.flac"
    config.verdicts_path(db).write_text(json.dumps({str(path): {"stamp": "s", "notes": ["bad"], "ok": False}}))
    assert check.mark_fine(root, db, [path], True) == 0 and entries(db)[str(path)]["ok"] is True
    assert str(path) in capsys.readouterr().out
    check.mark_fine(root, db, [path], True)
    assert "Nothing to change" in capsys.readouterr().out
    check.mark_fine(root, db, [path.relative_to(root)], False)  # As the check writes it.
    assert entries(db)[str(path)]["ok"] is False
    with pytest.raises(ValueError, match="2.flac"):
        check.mark_fine(root, db, [path, root / "Art/Alb/2.flac"], True)
    assert entries(db)[str(path)]["ok"] is False


def test_the_rows_are_those_of_beet_ls(tmp_path):
    """`song_rows` reads the database itself. An album of several discs counts the tracks of each disc once."""
    root = tmp_path / "lib"
    db = config.organizer_library_db(root)
    beets = Library(str(db), directory=str(root))

    def song(name, **fields):
        path = root / f"{name}.flac"
        path.parent.mkdir(parents=True, exist_ok=True)
        path.touch()
        return Item(title=path.stem, path=os.fsencode(path), **fields)
    two = {"album": "Two", "albumartist": "Art", "artist": "Guest", "disctotal": 2, "albumtypes": ["album", "live"]}
    beets.add_album([song("Two/1", disc=1, track=1, tracktotal=9, **two), song("Two/2", disc=1, track=2, tracktotal=8, **two), song("Two/3", disc=2, track=1, tracktotal=5, **two)])
    beets.add_album([song("One/1", album="One", artist="Alone", disc=1, disctotal=1, tracktotal=3), song("One/2", album="One", artist="Alone", disc=2, disctotal=1, tracktotal=4)])
    beets.add(song("Loose", artist="Zed", tracktotal=7))
    listed = subprocess.run([*config.BEET, "-c", str(config.write_config(root, db)), "ls", "-f",
                             "$album_id\t$albumtotal\t$albumartist - $album\t$albumartist\t$title\t$trackdisambig\t$albumtypes\t$path"], capture_output=True, text=True, check=True)
    known, rows = check.song_rows(root, db)
    assert [row.split("\t") for row in rows if not row.startswith("\t")] == [row.split("\t") for row in listed.stdout.splitlines() if not row.startswith("\t")]
    # Loose songs have no album, so nobody asks for its size.
    assert [row.split("\t")[2:] for row in rows] == [row.split("\t")[2:] for row in listed.stdout.splitlines()] and known == set(root.rglob("*.flac"))


def test_the_songs_of_a_folder(tmp_path):
    """Links to songs count as the song itself, links to folders do not count, and a folder that cannot be read is passed over."""
    top, other = tmp_path / "top", tmp_path / "other"
    for path in (top / "a/1.flac", top / "a/b/2.MP3", top / "a/.flac", top / "a/notes.txt", top / ".hidden/3.flac", top / "shut/4.flac", other / "5.flac"):
        path.parent.mkdir(parents=True, exist_ok=True)
        path.touch()
    (top / "folder.flac").mkdir()
    (top / "link.flac").symlink_to(other / "5.flac")
    (top / "gone.flac").symlink_to(other / "gone.flac")
    (top / "elsewhere").symlink_to(other)
    (tmp_path / "way").symlink_to(top)
    songs = {top / "a/1.flac", top / "a/b/2.MP3", top / ".hidden/3.flac", other / "5.flac"}
    (top / "shut").chmod(0)
    try:
        assert scan.audio_files(top) == scan.audio_files(tmp_path / "way") == songs | (set() if os.geteuid() else {top / "shut/4.flac"})
    finally:
        (top / "shut").chmod(0o755)
    assert scan.audio_files(top / "a/1.flac") == {top / "a/1.flac"} and scan.audio_files(top / "none") == set()


def test_a_folder_that_goes_away_meanwhile(tmp_path, monkeypatch):
    """A download may end, or a disk fail, while the folders are read: the songs of the others count."""
    for name in ("a", "b", "c"):
        (tmp_path / name).mkdir()
        (tmp_path / name / "1.flac").touch()
    scandir = os.scandir

    def gone(folder):
        if os.path.basename(folder) in ("a", "b"):
            raise FileNotFoundError(2, "gone") if os.path.basename(folder) == "a" else OSError(5, "I/O error")
        return scandir(folder)
    monkeypatch.setattr(scan.os, "scandir", gone)
    assert scan.audio_files(tmp_path) == {tmp_path / "c/1.flac"}
