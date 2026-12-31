"""The fields that groovedex adds to the songs and albums in the beets database: one name and one type for each
(specs/007-beets/data-model.md). beets finds nothing, and says nothing, in a range of a field without a type."""

from __future__ import annotations

import json
import os
from pathlib import Path
from types import SimpleNamespace
from typing import TYPE_CHECKING

from beets.dbcore import types
from beets.dbcore.query import NumericQuery
from beets.dbcore.sort import FixedFieldSort
from beets.library import Album, Item, Library

if TYPE_CHECKING:
    from beets.dbcore import Query
    from beets.dbcore.sort import Sort

CREDITS = ("producers", "engineers", "mixers", "djmixers", "conductors", "performers")
SERVICES = ("discogs", "bandcamp", "spotify", "deezer", "tidal")  # Those of `external_ids` in the beets configuration.

TYPES = {
    **dict.fromkeys(CREDITS, types.MULTI_VALUE_DSV),
    **{f"{service}_album_id": types.STRING for service in SERVICES},
    "vinyl": types.STRING,
    "rating": types.INTEGER,  # 1 to 5.
    "favorite": types.BOOLEAN,  # Yes, or absent.
    "edited": types.STRING,  # JSON: {field: {"to", "was"}}.
    "plays": types.INTEGER,  # Absent: not known. 0: never played.
    "last_played": types.DATE,
    "artist_country": types.STRING,
    "source_path": types.PathType(),
}
ALBUM_TYPES = {
    "art_source": types.STRING,
    "extras": types.STRING,  # JSON: the names of the files in its folder that came along.
}

MARKS = ("rating", "favorite", "edited")  # What a person gave a song. It lasts as long as the song is here, in whatever file.


def edits(item: Item) -> dict[str, dict]:
    """The fields that a person changed by hand: {field: {"to", "was"}}."""
    return json.loads(item.get("edited", with_album=False) or "{}")  # An album never has it: beets would look for one each time.


def original(item: Item, field: str):
    """The value of a field without the change by hand: other copies of the song have that one."""
    return edits(item).get(field, {}).get("was", item.get(field))


def marks(item: Item) -> dict:
    return {name: item[name] for name in MARKS if item.get(name)}


def extras(album: Album) -> list[str]:
    """The files that came along with an album: their names in its folder, such as "Scans/back.jpg"."""
    return json.loads(album.get("extras") or "[]")


class _FirstYear:
    """In a search, `year` is the year that groovedex shows and names folders by: that in which the album first came out.
    The `year` of beets is that of the edition: 2013 for a new edition of an album of 1972."""

    @property
    def field(self) -> str:
        table = f"{self.table}." if self.table else ""
        return f"COALESCE(NULLIF({table}original_year, 0), {table}year)"


class _YearQuery(_FirstYear, NumericQuery):
    def match(self, obj) -> bool:
        return super().match({self.field_name: obj.get("original_year") or obj.get("year") or 0})


class _YearSort(_FirstYear, FixedFieldSort):
    def sort(self, objs):
        return sorted(objs, key=lambda obj: obj.get("original_year") or obj.get("year") or 0, reverse=not self.ascending)


class _Year(types.Integer):
    query = _YearQuery


def open_library(library: Path, library_db: Path) -> Library:
    """The library with the types of our fields. beets has them from its plugins, which are not loaded here."""
    if not TYPES.items() <= Item._types.items():
        Item._types = {**Item._types, **TYPES, "year": _Year()}
        Item._sorts = {**Item._sorts, "year": _YearSort}
        Album._types = {**Album._types, **ALBUM_TYPES}
    return Library(str(library_db), directory=str(library))


class Song(SimpleNamespace):
    """A song with only some fields, to read. A field that it was not asked for is None in `get`, as one that beets does not know."""

    def get(self, name: str, default=None, with_album: bool = True):  # noqa: ARG002 (`songs` has looked at the album)
        return getattr(self, name, default)


def songs(library: Library, *names: str, query: Query | None = None, sort: Sort | None = None) -> list[Song]:
    """All songs, or those of `query`, with only these fields: the values and the order that beets gives them. beets makes an
    object with all its hundred fields of each song, which takes seconds in a large library. `filepath` is a field too."""
    where, values = query.clause() if query else ("1", ())
    asked = set() if where else {*query.field_names, "original_year", "year"}  # `match` below looks at these.
    sort = sort or library.get_default_item_sort()
    columns = sorted(({*names} | asked) & Item._fields.keys())
    others = sorted(({*names} | asked) - Item._fields.keys() - {"filepath"})
    with library.transaction() as tx:
        stored = [(name, *(tx.query(f"SELECT entity_id, value, key FROM {table} WHERE key = ? COLLATE NOCASE", (name,)) for table in ("item_attributes", "album_attributes")))
                  for name in others]
        computed = {"path", *Item._getters(), *Album._getters(), *Album._fields.keys() - Item._fields.keys()}
        if (sort.is_slow() or query and query.field_names & Item.other_db_fields or ({*others} | asked) & computed
                or any(row["key"] != name for name, own, of_album in stored for row in (*own, *of_album))):  # Only beets itself can do this.
            return [Song(id=item.id, album_id=item.album_id, **{name: item.filepath if name == "filepath" else item.get(name) for name in names})
                    for item in library.items(query, sort)]
        rows = tx.query(f"SELECT {', '.join(('id', 'album_id', 'path', *columns))} FROM items WHERE {where or 1} ORDER BY {sort.order_clause() or 'id'}, id", values)
    root = Path(os.fsdecode(library.directory))
    read = [(name, Item._type(name).from_sql) for name in columns]
    flexible = [(name, *({row["entity_id"]: model._type(name).from_sql(row["value"]) for row in found} for model, found in ((Item, own), (Album, of_album))))
                for name, own, of_album in stored]
    found = []
    for number, album, path, *cells in rows:
        song = {name: value(cell) for (name, value), cell in zip(read, cells, strict=True)}
        for name, own, of_album in flexible:  # beets takes the one of the album too, if the song has none.
            if number in own or album in of_album:
                song[name] = own[number] if number in own else of_album[album]
        if where or query.match(song):
            found.append(Song(**dict.fromkeys(others) | song | {"id": number, "album_id": album, "filepath": root / os.fsdecode(path)}))
    return found


def names(library: Library) -> set[str]:
    """Every field that a search for songs can use."""
    with library.transaction() as tx:
        found = {row[0] for row in tx.query("SELECT DISTINCT key FROM item_attributes")}
    return found | set(Item.all_keys()) | set(TYPES)
