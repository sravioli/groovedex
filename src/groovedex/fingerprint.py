"""Audio fingerprints (Chromaprint, with the fpcalc that beets' chroma plugin uses).

Two files are compared here, locally. A file can also be looked up on AcoustID, which
lists the MusicBrainz recordings that share its audio: it links recordings that
MusicBrainz has not merged (a deluxe edition's copy of a standard track).
"""

from __future__ import annotations

import os
import struct
import sys
from contextlib import suppress
from pathlib import Path

from .later import acoustid, chromaprint

# Bits that agree between two fingerprints, at their best alignment. Measured on this
# library: the same audio 0.99; an explicit track and its edited version 0.83-0.97;
# different songs about 0.5. Above this, two files are the same song.
SAME_SONG = 0.75
MAX_OFFSET = 80  # Fingerprint items (~0.12 s each): ~10 s of silence or intro before one copy.

_warned = False


def _warn(message: str) -> None:
    global _warned
    if not _warned:
        print(f"Fingerprints: {message}", file=sys.stderr)
        _warned = True


def fingerprint(path: Path, many: bool = False) -> tuple[float, str] | None:
    """(duration, compressed fingerprint) of an audio file; None if fpcalc fails or is missing.
    `many`: threads ask for some at once. Then a process for each is faster than the library. It gives the same, but for a bit in some songs."""
    if many:
        with suppress(acoustid.FingerprintGenerationError):  # It refuses a file that is cut off.
            return acoustid.fingerprint_file(os.fsdecode(path), force_fpcalc=True)
    try:
        return acoustid.fingerprint_file(os.fsdecode(path))
    except acoustid.NoBackendError:
        _warn("fpcalc (chromaprint) is not installed; fingerprint checks are skipped")
    except acoustid.FingerprintGenerationError as exc:
        print(f"Cannot fingerprint {path}: {exc}", file=sys.stderr)
    except EOFError:  # From one of the readers of audioread, for a file with nothing in it.
        print(f"Cannot fingerprint {path}: the file ends too early", file=sys.stderr)
    return None


def similarity(first: Path, second: Path) -> float | None:
    """How alike two audio files sound, from 0.5 (unrelated) to 1 (the same audio); None if unknown."""
    prints = [fingerprint(path) for path in (first, second)]
    if None in prints:
        return None
    # Bytes, four for each item: Python compares two long numbers a hundred times faster than two lists.
    a, b = (struct.pack(f"{len(items)}I", *(item & 0xFFFFFFFF for item in items))
            for _, compressed in prints for items in [chromaprint.decode_fingerprint(compressed)[0]])
    best = 0.0
    for offset in range(-MAX_OFFSET, MAX_OFFSET + 1):
        x, y = (a[4 * offset:], b) if offset >= 0 else (a, b[-4 * offset:])
        size = min(len(x), len(y))
        if size >= 4 * 50:  # ~6 s: shorter overlaps match by chance.
            agree = 8 * size - (int.from_bytes(x[:size]) ^ int.from_bytes(y[:size])).bit_count()
            best = max(best, agree / (8 * size))
    return best


def recordings(path: Path) -> set[str] | None:
    """The MusicBrainz recording IDs AcoustID links to the file's audio; None if it does not know it."""
    print_ = fingerprint(path)
    if print_ is None:
        return None
    from beetsplug.chroma import API_KEY  # Takes long to load.
    duration, compressed = print_
    try:  # pyacoustid keeps to AcoustID's 3 requests per second.
        response = acoustid.lookup(API_KEY, compressed, duration, meta="recordingids", timeout=15)
    except acoustid.AcoustidError as exc:
        _warn(f"AcoustID lookup failed ({exc}); matching by title and length only")
        return None
    found = {recording["id"] for result in response.get("results", []) for recording in result.get("recordings", [])}
    return found or None
