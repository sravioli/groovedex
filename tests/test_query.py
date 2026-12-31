"""Searches by field (007)."""

import ast
import re

import pytest
from test_groovedex import library_item

from groovedex import fields, query


@pytest.fixture
def library(tmp_path):
    root = tmp_path / "lib"
    library = fields.open_library(root, tmp_path / "x.db")
    for album, year, bits, title in (("Drones", 2015, 24, "Psycho"), ("Showbiz", 1999, 16, "Sunburn"), ("For Emma", 2007, 16, "Re:Stacks")):
        item = library_item(root, title.replace(":", "-"), album=album, year=year, bitdepth=bits)
        item.title = title
        library.add_album([item])
    song = library.items("Psycho").get()
    song["producers"], song["plays"] = ["Robert John Lange"], 12
    song.store()
    return library


@pytest.mark.parametrize(("text", "titles"), [
    ("year:1990..1999", ["Sunburn"]), ("bitdepth:24", ["Psycho"]), ("-bitdepth:24 year+", ["Sunburn", "Re:Stacks"]), ("year-", ["Psycho", "Re:Stacks", "Sunburn"]),
    ("drones, album:showbiz year+", ["Sunburn", "Psycho"]), ("Re:Stacks", ["Re:Stacks"]), ("re:stacks year:2007", ["Re:Stacks"]), ("title::^S", ["Sunburn"]),
    ('producers:"john lange"', ["Psycho"]), ("plays:5..", ["Psycho"]), ("year:1800", []), ("muse year+", ["Sunburn", "Re:Stacks", "Psycho"])])
def test_searches(library, text, titles):
    assert [item.title for item in query.songs(library, text)] == titles


@pytest.mark.parametrize("text", ["don't", "don’t", "album:don't", 'album:"don\'t tap"', "album:'don't tap'", "DON'T tap", "artist:jay-z", "don't, year:1800", "-album:drones -album:showbiz -artist:muse", "z's"])
def test_marks_that_no_keyboard_has(library, tmp_path, text):
    item = library_item(tmp_path / "lib", "Glass", album="DON’T TAP THE GLASS", year=2025, bitdepth=24)
    item.title, item.artist = "Z′s: End", "Jay‐Z"
    library.add_album([item])
    assert [song.title for song in query.songs(library, text)] == ["Z′s: End"]
    assert not {"Z′s: End"} & {song.title for song in query.songs(library, "-album:don't")}
    assert [song.title for song in query.songs(library, "z's: album::^DON’T")] == ["Z′s: End"]


def test_what_is_no_text_keeps_its_way_to_compare(library):
    assert query.check(library, "added:2024-01-01..2024-02-01 year- title::it's path:/a/don't album:=it's") == [
        "added:2024-01-01..2024-02-01", "year-", "title::it's", "path:/a/don't", "album:=it's"]


def test_the_page_knows_the_same_marks():
    from page_script import source
    marks = re.search(r"replace\(/\[(.*?)\]/g, mark => PLAIN", source())[1]
    assert set(marks) == set("".join(query.ALIKE)) - set("'\"-")


def test_the_examples_of_the_page(library):
    from page_script import source
    script = source()
    examples = [text for text, _ in ast.literal_eval(re.search(r"^const EXAMPLES = (\[\[.*\]\]);$", script, re.MULTILINE)[1])]
    assert len(examples) > 5 and [query.songs(library, text) for text in examples]


@pytest.mark.parametrize(("text", "said", "meant"), [
    ("yera:1995", "no field 'yera'", "year"), ("-bitdept:24", "no field 'bitdept'", "bitdepth"), ("Year:1995", "no field 'Year'", "year"),
    ("yaer+", "no field 'yaer'", "year"), ("zzqqxx+", "to sort by", None), ("producer:vig", "no field", "producers"),
    ('album:"Drones', "quotation mark", None), ("title::[", "not right", None), ("year:abc", "not right", None)])
def test_wrong_searches_say_why(library, text, said, meant):
    with pytest.raises(query.WrongQuery, match=said) as caught:
        query.songs(library, text)
    assert caught.value.meant == meant and (not meant or f"Did you mean '{meant}'?" in str(caught.value))


def test_our_own_fields_lead_to_albums(library):
    [song] = query.songs(library, "plays:1..")
    assert song.get_album().album == "Drones"


def test_the_year_is_the_one_that_groovedex_shows(library):
    for title, edition, first in (("Psycho", 2015, 1972), ("Sunburn", 1999, 0), ("Re:Stacks", 2007, 1999)):
        song = next(item for item in library.items() if item.title == title)
        song.year, song.original_year = edition, first
        song["plays"] = 1
        song.store()
    for more in ("", " plays:1"):  # beets compares in the database, and by itself as soon as one of our fields is in the search.
        def found(text, more=more):
            return [item.title for item in query.songs(library, text + more)]
        assert found("year:1970..1979") == ["Psycho"] and found("year:2015") == []
        assert sorted(found("year:1999")) == ["Re:Stacks", "Sunburn"] and found("-year:1999") == ["Psycho"]
        assert found("year+")[0] == "Psycho" and found("year-")[-1] == "Psycho"
    assert [item.title for item in query.songs(library, "year- plays+ title+")] == ["Re:Stacks", "Sunburn", "Psycho"]


def test_songs_with_some_fields_are_those_of_beets(library):
    """`fields.songs` reads the database itself: the same songs, order and values, also those that a song has from its album."""
    names = ("title", "artist", "albumartist", "genres", "year", "disc", "length", "bitdepth", "mb_albumid", "plays", "producers", "rating", "mood", "filepath")
    album = library.albums()[0]
    album["mood"], album["rating"] = "calm", 3
    album.store(inherit=False)
    song = library.items("Sunburn").get()
    song["rating"], song["Mood"] = 5, "loud"  # beets finds a field in whatever case.
    song.store()
    for text in ("", "Psycho", "year:1990..2010 title-", "plays:5..", "-plays:5..", "rating:3..", "mood:calm", "mood:loud", "plays+ title+", "path:/", "singleton:true",
                 "producers:lange , year:1999"):
        some = query.songs(library, text, *names)
        assert [(item.id, item.album_id, *(item.filepath if name == "filepath" else item.get(name) for name in names)) for item in query.songs(library, text)] == [
            (item.id, item.album_id, *(getattr(item, name) for name in names)) for item in some], text
        if "Mood" in song.keys():
            del song["Mood"]  # From the second search on as a real library: then the database answers.
            song.store()
    # beets itself sorts by a field like plays; the database gives the others.
    names = tuple(name for name in names if name != "mood")
    assert [vars(song) for song in sorted(query.songs(library, "plays+", *names), key=lambda song: song.id)] == sorted(
        map(vars, query.songs(library, "", *names)), key=lambda song: song["id"])
