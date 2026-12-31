"""Search again without an edition suffix when the album match is very bad.

Streaming downloads tag albums like "Nevermind (Remastered 2021)", which
MusicBrainz titles "Nevermind". The suffix then outranks the artist in the
search and no candidate is the right album. When the best candidate scores
below `title_retry.max_distance` (beets distance; 0.3 = under 70%), this
plugin repeats the search with the suffix removed and offers the candidates
of both searches, best first. A good first match is left alone, so real
titles such as "Origin of Symmetry (XX Anniversary RemiXX)" are kept.

It also saves requests to MusicBrainz, which takes one per second: a release that both searches
find is asked for once, and an import that chooses by itself stops at a release that fits in all.
"""

from __future__ import annotations

from beets import config, metadata_plugins
from beets.autotag import match
from beets.autotag.source import Source
from beets.importer import tasks
from beets.plugins import BeetsPlugin

from groovedex.text import strip_edition


def fits_in_all(items, info) -> bool:
    """Whether nothing differs. No release can be better, and of equal ones beets takes the first."""
    found: dict = {}
    match._add_candidate(Source.from_items(items), found, info)
    return any(one.distance.distance == 0 for one in found.values())


class TitleRetryPlugin(BeetsPlugin):
    def __init__(self) -> None:
        super().__init__()
        self.config.add({"max_distance": 0.3})
        # Internal beets API (2.15): without it the plugin would do nothing.
        if not all(hasattr(match, n) for n in ("Proposal", "_sort_candidates", "_recommendation", "_add_candidate")):
            raise RuntimeError("this beets version changed album matching; update title_retry")
        self.original = tasks.tag_album
        tasks.tag_album = self.tag_album
        self.known: dict | None = None  # During a search: the releases that MusicBrainz gave for this album.
        self.register_listener("pluginload", self.save_requests)

    def save_requests(self) -> None:
        """Not all releases are asked for. Each request takes a second."""
        if not (musicbrainz := metadata_plugins.get_metadata_source("MusicBrainz")):
            return
        album_for_id, candidates = musicbrainz.album_for_id, musicbrainz.candidates

        def known_or_asked(album_id):
            if (known := self.known) is None:
                return album_for_id(album_id)
            if album_id not in known:
                known[album_id] = album_for_id(album_id)
            return known[album_id]

        def until_one_fits(items, *search):
            for info in candidates(items, *search):
                yield info
                if fits_in_all(items, info):
                    return
        musicbrainz.album_for_id = known_or_asked
        # A person sees all of them. And with two sources, the faster one is first among equal releases.
        if config["import"]["quiet"].get(bool) and len(metadata_plugins.find_metadata_source_plugins()) == 1:
            musicbrainz.candidates = until_one_fits

    def tag_album(self, *search, **options):
        self.known = {}  # For one album only: later, the answer may be another one.
        try:
            return self.search(*search, **options)
        finally:
            self.known = None

    def search(self, source, search_artist=None, search_name=None, search_ids=None):
        proposal = self.original(source, search_artist, search_name, search_ids or [])
        # Only the automatic search: an ID or a search you typed is used as given.
        if search_ids or search_artist or search_name:
            return proposal
        best = proposal.candidates[0].distance if proposal.candidates else 1.0
        cleaned = strip_edition(source.name)
        if best <= self.config["max_distance"].as_number() or not cleaned or cleaned == source.name:
            return proposal
        self._log.info("best match {:.0%}: searching again as \"{}\"", 1 - best, cleaned)
        retry = self.original(source, source.artist, cleaned)
        merged = {c.info.album_id: c for c in (*proposal.candidates, *retry.candidates)}
        candidates = match._sort_candidates(merged.values())
        return match.Proposal(candidates, match._recommendation(candidates))
