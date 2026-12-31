"""What a long run does not wait for, with the same result: songs measured at the same time, and releases that MusicBrainz need not send."""

import shutil
import struct
import threading
from types import SimpleNamespace

import pytest
from beets.autotag import AlbumInfo, TrackInfo
from beets.library import Item
from beets.plugins import BeetsPlugin
from beetsplug.replaygain import FfmpegBackend, ReplayGainError
from test_groovedex import noise

from beetsplug import clean_stop, title_retry
from groovedex import fingerprint

SONGS = 4


class Backend(FfmpegBackend):
    def __init__(self) -> None:
        self._log = SimpleNamespace(debug=lambda *_: None)
        self.all_here = threading.Barrier(SONGS)
        self.bad: set[int] = set()

    def _analyse_item(self, item, target_level, peak_method, count_blocks=True):
        self.all_here.wait(5)  # Breaks if they come one after another.
        if item in self.bad:
            raise ReplayGainError(f"song {item}")
        return SimpleNamespace(gain=float(item), peak=item / 10), item


def test_the_songs_of_an_album_are_measured_at_the_same_time():
    task = lambda: SimpleNamespace(items=list(range(1, SONGS + 1)), target_level=89, peak_method=None, album=None)  # noqa: E731
    backend = Backend()
    with clean_stop.ThreadPool(SONGS) as songs:
        clean_stop.measure_together(backend, songs)
        found = backend.compute_album_gain(task())
        assert [gain.gain for gain in found.track_gains] == [1, 2, 3, 4] and found.album_gain.peak == 0.4
        backend.bad = {2, 4}
        with pytest.raises(ReplayGainError, match="song 2"):  # The first by number, as before.
            backend.compute_album_gain(task())


def release(name: str, *titles: str) -> AlbumInfo:
    tracks = [TrackInfo(title=title, track_id=f"{name}{at}", index=at, medium=1, medium_index=at, medium_total=len(titles), length=200)
              for at, title in enumerate(titles, 1)]
    return AlbumInfo(tracks, album="Album", album_id=name, artist="Artist", artist_id="x", mediums=1, data_source="MusicBrainz", va=False)


@pytest.fixture
def lookup(monkeypatch):
    """Search for an album with a MusicBrainz that finds `releases`: which one is best, and which ones were asked for."""
    def run(releases: list[AlbumInfo], quiet: bool, others: int = 0, again: bool = False):
        asked: list[str] = []
        by_id = {info.album_id: info for info in releases}
        source = SimpleNamespace(data_source="MusicBrainz", data_source_mismatch_penalty=0.5, album_for_id=lambda name: asked.append(name) or by_id[name])
        source.candidates = lambda items, *_: (source.album_for_id(name) for name in by_id)
        monkeypatch.setattr(title_retry.metadata_plugins, "get_metadata_source", lambda _: source)
        monkeypatch.setattr(title_retry.metadata_plugins, "find_metadata_source_plugins", lambda: [source] * (1 + others))
        monkeypatch.setattr(title_retry.metadata_plugins, "candidates", lambda *search: list(source.candidates(*search)))
        monkeypatch.setattr(title_retry.tasks, "tag_album", title_retry.match.tag_album)
        monkeypatch.setattr(BeetsPlugin, "register_listener", lambda *_: None)
        monkeypatch.setattr(title_retry, "config", {"import": {"quiet": SimpleNamespace(get=lambda _: quiet)}})
        plugin = title_retry.TitleRetryPlugin()
        plugin.save_requests()
        name = "Album (Deluxe Edition)" if again else "Album"
        items = [Item(artist="Artist", albumartist="Artist", album=name, title=title, track=at, length=200) for at, title in enumerate(("One", "Two"), 1)]
        plugin.config = {"max_distance": SimpleNamespace(as_number=float)}  # 0: each other name is searched again.
        found = plugin.tag_album(title_retry.Source.from_items(items))
        assert plugin.known is None
        return found.candidates[0].info.album_id, found.recommendation, asked
    return run


def test_an_import_that_chooses_by_itself_stops_at_a_release_that_fits(lookup):
    releases = lambda: [release("longer", "One", "Two", "Three"), release("fits", "One", "Two"), release("equal", "One", "Two")]  # noqa: E731
    best, sure, asked = lookup(releases(), quiet=True)
    assert (best, asked) == ("fits", ["longer", "fits"])
    assert lookup(releases(), quiet=False) == (best, sure, ["longer", "fits", "equal"])  # A person sees all of them.
    assert lookup(releases(), quiet=True, others=1)[2] == ["longer", "fits", "equal"]
    assert lookup([release("longer", "One", "Two", "Three"), release("other", "One", "Else")], quiet=True)[2] == ["longer", "other"]


def test_the_second_search_asks_for_no_release_again(lookup):
    assert lookup([release("a", "One", "Two"), release("b", "One", "Two", "Three")], quiet=False, again=True)[2] == ["a", "b"]


def test_how_alike_two_songs_sound(monkeypatch):
    prints = {"song": [(at * 2654435761) % (1 << 32) - (1 << 31) for at in range(300)]}
    prints |= {"late": [7] * 20 + prints["song"], "near": [item ^ 1 for item in prints["song"]], "short": prints["song"][:49]}
    monkeypatch.setattr(fingerprint, "fingerprint", lambda name: (1.0, name))
    monkeypatch.setattr("chromaprint.decode_fingerprint", lambda name: (prints[name], 1))
    assert [fingerprint.similarity("song", name) for name in ("song", "late", "near", "short")] == [1.0, 1.0, 31 / 32, 0.0]
    assert fingerprint.similarity("late", "song") == 1.0 and struct.calcsize("I") == 4


@pytest.mark.skipif(not shutil.which("ffmpeg") or not shutil.which("fpcalc"), reason="needs ffmpeg and fpcalc")
def test_fingerprints_of_many_songs_are_the_same(tmp_path, monkeypatch):
    noise(song := tmp_path / "song.flac", seconds=20)
    (cut := tmp_path / "cut.flac").write_bytes(song.read_bytes()[:song.stat().st_size // 2])  # fpcalc refuses it, the library does not.
    one = fingerprint.fingerprint
    assert one(cut) == one(cut, many=True) is not None
    monkeypatch.setattr(fingerprint, "fingerprint", lambda many: one(song, many))
    assert one(song)[0] == one(song, many=True)[0] and fingerprint.similarity(False, True) > 0.999


@pytest.mark.parametrize("content", [b"", b"f"])
def test_an_empty_file_has_no_fingerprint(tmp_path, capsys, content):
    """It must not end the run for all other songs."""
    (empty := tmp_path / "empty.flac").write_bytes(content)
    assert fingerprint.fingerprint(empty) is None and fingerprint.fingerprint(empty, many=True) is None
    assert "empty.flac" in capsys.readouterr().err
