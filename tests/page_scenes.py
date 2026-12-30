"""Every section, dialog and state of the page, with made-up answers: for pictures, and for tests that look at all of them."""

import io
from urllib.parse import parse_qs, quote

import test_accessibility as made
from PIL import Image

IDLE = made.STATE["job"] | {"running": False, "waiting": [], "request": None, "stuck": [], "title": ""}
VALUES = made.STATE["settings"]["values"] | {"slskd_key": True, "source": "/in", "server": "plex", "server_key": True, "listenbrainz_user": "me", "setlist_key": True, "translator_key": True, "translate_to": "it"}
STATE = made.STATE | {"job": IDLE, "results": made.RESULTS | {
    "lacking": {"when": 1.7e9, "albums": [{"id": made.ID.format(at), "title": title, "kind": "Albums", "date": "1999-01", "artist": "Low <i>", "artist_id": made.ID.format("7e")} for at, title in (("1", "Hey"), ("2", "Ho"))]},
    "concert": {"when": 1.7e9, "file": "/lib/Muse live.m3u8", **{name: made.RESULTS["listenbrainz"]["playlists"][0][name] for name in ("missing", "found")}}}, "settings": made.STATE["settings"] | {"values": VALUES}}
SONGS = STATE["albums"][0]["songs"]
CHECKED = {"name": "Trip", "change": "created", "missing": [{"id": f"Low / Far / {name}", "title": name, "artist": "Low", "album": "Far", "search": "https://www.qobuz.com/it-it/search?q=Low"} for name in ("Lost", "Sexy")],
           "found": [{"id": "Muse / Showbiz / Uno", "title": "Uno", "artist": "Muse", "album": "Showbiz", "item": 11, "how": "isrc"}, {"id": "Muse / Showbiz / To", "title": "To <i>", "artist": "Muse", "album": "Showbiz", "item": 12, "how": "close title"}]}
EDITION = {"release": made.ID.format(1), "media": "CD", "year": 1999, "releases": 2, "tracks": [[1, 1, "Uno", 200], [1, 2, "Two <i>", 100]]}
ANSWERS = {
    "/api/state": STATE, "/api/recent": made.RECENT, "/api/discover": made.MUSIC, "/api/downloads": made.DOWNLOADS, "/api/job": lambda query, sent: IDLE, "/api/imported": ["/in/One/CD", "/in/Two/CD"],
    "/api/album": made.KNOWN, "/api/search": {"songs": [11, 12], "albums": [1]}, "/api/stats": {"songs": 6, "seconds": 9000, "bytes": 5e9, "by": {"decade": {"1990s": 3}, "country": {"GB": 2, "": 1}}},
    "/api/matches": {"matches": [made.release(at) for at in (1, 2, 3)], "song_list": "1. Uno", "unanswered": ["Discogs"]}, "/api/playlist": CHECKED, "/api/picture": "",
    "/api/discography": {"groups": made.DISCO["groups"], "time": 1e9}, "/api/artists": [one | {"exact": False} for one in made.RECENT], "/api/editions": [EDITION, EDITION | {"year": 2001}],
    "/api/covers": [{"number": 1, "source": "iTunes <i>", "width": 1400, "height": 1400}], "/api/scans": {"scans": [{"what": "Back", "note": "<i>", "small": "/cover?id=1", "large": "/cover?id=1"}]},
    "/api/lyrics": {"lines": [{"at": 0, "parts": [[0, "Uno "], [1, "two"]]}, {"at": 5, "parts": [[5, "Three <i>"]]}, {"at": None, "parts": []}], "language": "ita"}, "/api/auto-log": "\x1b[1;32mDone\x1b[0m <i>" + "".join(f"\n\x1b[{code}mColor {code}\x1b[0m" for code in (2, *range(31, 38), 90))}
BUSY = ANSWERS | {"/api/state": STATE | {"job": made.STATE["job"] | {"lines": ["\x1b[1;31mOne\x1b[0m", "Two <i>"], "albums": [{"folder": "/in/One", "step": "gain"}, {"folder": "/in/Two", "step": "failed"}]}}, "/api/job": lambda query, sent: BUSY["/api/state"]["job"]}
FAILED = ANSWERS | {"/api/state": STATE | {"job": IDLE | {"title": "check", "failed": True, "problems": {"server": [{"path": None, "text": "Kodi <i>"}], "no cover": [{"path": "Muse/Showbiz/01-01 - Uno.flac", "text": ""}]}}}}
NEW = ANSWERS | {"/api/state": made.NEW}
READY = ANSWERS | {"/api/state": made.NEW | {"programs": []}}
REFUSED = ANSWERS | {"/api/state": STATE | {"programs": [{"name": "ffmpeg", "without": "groovedex cannot import (it measures the loudness), nor find fake quality"}, {"name": "flac", "without": "`groovedex check` reads FLAC files with ffmpeg, which finds less damage"}]},
                     "/api/settings": "slskd_url must be an address such as http://127.0.0.1:5030"}
# An album with two discs, long names, several suspect songs and many credits.
TITLES = ("Intro", "A Song With a Title That Goes On for Much Longer Than Anybody Would Expect (Live, 1974)", "Donaudampfschifffahrtsgesellschaftskapitän")
LONG = made.album(1, "The Rise and Fall of a Very Long Album Title and the People Who Had to Type It", artist="Somebody & The Long Orchestra Name of Northern Europe", tracks=24, holes=["1-13", "2-13"], fakes=3, plays=3,
                  quality="16/44.1, 24/96", songs=[made.song(TITLES[at % 3], at % 12 + 1, ["stops at 16.0 kHz"] if at in (1, 2, 14) else []) | {"id": 100 + at, "disc": at // 12 + 1, "artist": "Guest" if at % 5 == 0 else ""} for at in range(24)])
SEVERAL = ANSWERS | {"/api/state": STATE | {"albums": [LONG], "suspects": [made.suspect(at, LONG["album"]) | {"album_id": 1, "item": 100 + at} for at in (1, 2, 14)]},
                     "/api/album": made.KNOWN | {"album": made.KNOWN["album"] | {"credits": [{"field": "performers", "people": [{"name": f"Person {at}", "what": "guitar" if at % 2 else "", "songs": ["Intro"] if at % 3 else []} for at in range(9)]}]}}}
# An Inbox with many folders, in two source folders with long names.
FULL = ANSWERS | {"/api/state": STATE | {
    "sources": [{"path": "/home/somebody/Downloads/Music", "found": True}],
    "waiting": [made.folder(f"Album {at}", artist=("Low", "Tool", "A Band With a Rather Long Name", f"Solo {at}")[at % 4], tracks=12, quality=("24/96", "16/44.1", "16/44.1, 24/96", "MP3", "")[at % 5], skipped=at % 5 == 0, damaged=["2.flac"] if at == 7 else [])
                | {"folders": [f"/home/somebody/Downloads/Music/Somebody/{at}. An album with a long folder name (1999) [FLAC 24-96]"]} for at in range(60)],
    "job": IDLE | {"stuck": [{"tool": "download", "songs": ["x"], "title": "Lost by Low", "art": "", "error": "slskd does not answer"}]},
    "imports": [{"when": 1.7e9, "added": [f"Album {at} by Low" for at in range(14)], "waiting": [], "failed": True, "log": "l1"}],
    "replaced": [made.old(1, "Showbiz"), made.old(2, "Drones") | {"files": made.old(2, "Drones")["files"][:1]}]},
    "/api/imported": [f"/home/somebody/Downloads/Music/Somebody/Old {at}" for at in range(230)]}
# Releases that differ only in their label, with file names that have no spaces. The album of the library fits its own release best.
TRACKS = [{"number": at, "title": title, "file": file, "seconds": seconds} for at, title, file, seconds in (
    (1, "Sunburn", "Sunburn", 0), (2, "Muscle Museum", "02_-_muscle_museum_(remastered_2015_edition)_[24-96]_web", 0), (3, "A Title That Goes On for Much Longer Than Anybody Would Expect (Live, 1974)", "Fillip", 9), (4, "Falling Down", "Falling Down", -7))]
RELEASES = [made.release(1) | {"release": made.ID.format(at + 10), "score": 97 - at * 6, "details": ["GB", "CD", *more], "tracks": TRACKS, "missing": ["5. Cave"], "extra": ["Hidden_song_without_any_spaces_in_its_name_at_all"], "reasons": [{"name": "label", "share": 1.5}]}
            for at, more in enumerate((["Mushroom", "MUSH59CD"], ["Taste Media", "TASTE 1", "promo"], ["Maverick", "9 47382-2", "15th anniversary edition"]))]
CHOICES = FULL | {"/api/matches": {"matches": [*RELEASES, made.release(1) | {"score": 99}], "song_list": "1. Uno", "unanswered": []}}
NO_ANSWER = FULL | {"/api/matches": "MusicBrainz does not answer. Try again in a minute."}
CHOOSE = "#match/" + quote("/home/somebody/Downloads/Music/Somebody/0. An album with a long folder name (1999) [FLAC 24-96]", safe="")
# An artist with a long name and many releases, of which one comes and two failed. Long lists in Discover, and a long one of songs.
SOMEBODY = {"id": made.ID.format(9), "name": "Somebody & The Extraordinarily Long Orchestra Name of Northern Europe", "details": ["GB", "rock band"]}
WORDS = ("Intro", "The Rise and Fall of a Very Long Album Title and the People Who Had to Type It (50th Anniversary Edition)", "Drones", "Donaudampfschifffahrtsgesellschaftskapitänsmütze")
MANY = FULL | {
    "/api/recent": [SOMEBODY, *({"id": made.ID.format(at + 40), "name": name, "details": []} for at, name in enumerate(("Tool", "Godspeed You! Black Emperor", "Nick Cave and the Bad Seeds", "Sigur Rós", "Björk", "Low", "…And You Will Know Us by the Trail of Dead")))],
    "/api/discography": {"time": 1e9, "groups": [{"id": made.ID.format(at + 100), "title": f"{WORDS[at % 4]} {at + 1}", "kind": "Albums" if at < 20 else "EPs", "date": f"{1980 + at}", "library": 1 if at == 0 else None, "quality": "24/96" if at == 0 else "",
                                                  "mark": ("have", "", "", "incomplete", "", "waiting", "")[at % 7]} for at in range(28)]},
    "/api/downloads": {made.ID.format(at): made.download("x", state) for at, state in ((101, "active"), (102, "failed"), (104, "partial"), (501, "failed"), (601, "failed"))},
    "/api/discover": made.MUSIC | {
        "releases": [made.MUSIC["releases"][0] | {"id": made.ID.format(at + 500), "title": f"{WORDS[at % 4]} {at}", "artist": SOMEBODY["name"] if at % 3 else "Low"} for at in range(30)],
        "artists": [made.MUSIC["artists"][0] | {"id": made.ID.format(at + 800), "name": f"Artist {at}"} for at in range(12)], "hidden": [{"id": made.ID.format(at + 950), "kind": "artist", "name": f"Hidden {at}"} for at in range(30)]},
    "/api/editions": [EDITION | {"tracks": [[at // 17 + 1, at % 17 + 1, WORDS[at % 4], 230] for at in range(34)]}, EDITION | {"year": 2001}]}
LONG_LIST = {"name": f"The best songs of {SOMEBODY['name']}", "change": "updated", "missing": [CHECKED["missing"][at % 2] | {"id": f"m{at}", "title": f"{WORDS[at % 4]} {at}"} for at in range(60)],
             "found": [*(CHECKED["found"][1] | {"id": f"c{at}"} for at in range(3)), *(CHECKED["found"][0] | {"id": f"f{at}"} for at in range(230))]}
MANY["/api/playlist"] = LONG_LIST
MANY["/api/downloads"] |= {"m0": made.download("x", "failed"), "m1": made.download("x", "active")}
MANY["/api/state"] = FULL["/api/state"] | {"playlists": [*made.STATE["playlists"], *({"name": f"{WORDS[at % 4]} {at}", "kind": "smart", "rule": "", "songs": at * 7 + 1, "when": 1e9} for at in range(30))],
    "files": [{"name": name, "when": 1.7e9} for name in ("Trip - missing.csv", "Trip - missing.m3u8", "Trip - missing.txt", "Trip.csv", "a.m3u8")], "results": STATE["results"] | {"lacking": {"when": 1.7e9, "albums": [
    {"id": made.ID.format(at + 600), "title": f"{WORDS[at % 4]} {at}", "kind": "Albums", "date": "1999-01", "artist": f"Artist {at // 6:03}", "artist_id": made.ID.format(at // 6 + 300)} for at in range(90)]}}}
# Forty lines with times and a translation, a song without lyrics, and one whose lyrics cannot be read.
SUNG = SEVERAL | {"/api/lyrics": {"language": "eng", "lines": [{"at": at * 4, "parts": [[at * 4, "In the middle of the night "], [at * 4 + 2, "I go walking in my sleep" if at % 5 else "through the valley of fear to a river so deep"]]} for at in range(40)]},
                  "/api/translate": {"lines": ["Nel mezzo della notte cammino nel sonno"] * 40}}
NO_LYRICS = SEVERAL | {"/api/lyrics": {"lines": [], "language": ""}}
NOT_READ = SEVERAL | {"/api/lyrics": "The file is gone"}
SILENT = ANSWERS | {"/api/discography": "MusicBrainz does not answer.", "/api/artists": "MusicBrainz does not answer."}
ARTIST = f"#discover/{SOMEBODY['id']}/Albums"
EMPTY = ANSWERS | {"/api/state": STATE | {"albums": [], "suspects": [], "wanted": [], "waiting": [], "looking": [], "hidden": [], "hiddenDownloads": [], "replaced": [], "imports": [], "duplicates": [], "left": [], "results": {}, "playlists": [], "files": [], "found": False,
                                              "sources": [{"path": "/<i>gone", "found": False}], "settings": STATE["settings"] | {"values": VALUES | {"slskd_key": False, "listenbrainz_user": "", "setlist_key": False}}},
                   "/api/downloads": {}, "/api/discover": made.MUSIC | {"looked": 0, "asked": False, "releases": [], "artists": [], "saved": [], "hidden": []}, "/api/playlist": "It is <gone>", "/api/imported": []}
SERVERS = {"idle": ANSWERS, "busy": BUSY, "failed": FAILED, "new": NEW, "ready": READY, "refused": REFUSED, "empty": EMPTY, "long": SEVERAL, "full": FULL, "choices": CHOICES, "no answer": NO_ANSWER, "many": MANY, "sung": SUNG, "no lyrics": NO_LYRICS, "not read": NOT_READ, "silent": SILENT, "broken": ANSWERS | {"/api/state": "It is <broken>"}}


def press(selector: str) -> str:
    return f"await until(() => document.querySelector(`{selector}`)); document.querySelector(`{selector}`).click(); await wait(250);"


def write(field: str, text: str) -> str:
    return f"await until(() => document.getElementById('{field}')); {{ const el = document.getElementById('{field}'); el.focus(); el.value = '{text}'; el.dispatchEvent(new Event('input', {{bubbles: true}})); }} await wait(400);"


FORGET = "Storage.prototype.setItem = () => {};"  # The scenes share a browser: the others keep their order.
PLAY = press("[data-playalbum][data-at]")
LYRICS = press('[data-playalbum][data-at="1"]') + press("[data-lyrics]")
SEEK = "const audio = document.getElementById('audio'); audio.currentTime = 62; audio.dispatchEvent(new Event('timeupdate')); audio.dispatchEvent(new Event('seeked')); await wait(200);"
SCROLL = "{ const panel = document.getElementById('lyrics'); panel.dispatchEvent(new WheelEvent('wheel', {deltaY: 900})); panel.scrollTo(0, 1500); await wait(200); }"
# Name: [server, address, what is done there].
SCENES = {
    **{f"{server} {address or 'library'}".replace("/", " "): [server, f"#{address or 'library'}", ""] for server in ("idle", "busy", "empty") for address in (
        "", "library/attention", "library/better", "library/24-bit", "library/left", "library/maintenance", "library/duplicates", "library/checked", "library/compared", "library/numbers", "album/1", "rematch/1", "inbox", "inbox/replaced", "inbox/automatic",
        "inbox/folders", "match/%2Fin%2FFour", "discover", "discover/lacking", "playlists", "playlists/checked", "playlists/concert", "playlists/listenbrainz/1", "settings", "settings/services", "settings/accessibility", "settings/devices")},
    "artist": ["idle", f"#discover/{made.ID.format(9)}/Albums", ""], "artist chosen": ["idle", f"#discover/{made.ID.format(9)}/Albums", press("[data-selectall]")],
    "hard artist": ["many", ARTIST, ""], "hard artist chosen": ["many", ARTIST, press("[data-selectall]")], "hard songs": ["many", ARTIST, press("[data-group]")], "long discover": ["many", "#discover", ""], "hidden music": ["many", "#discover", press("[data-unfold]")],
    "long lacking": ["many", "#discover/lacking", ""], "search lacking": ["many", "#discover/lacking", write("lack", "drones 2")], "artist without answer": ["silent", f"#discover/{made.ID.format(9)}", ""], "artist unknown": ["idle", f"#discover/{made.ID.format(77)}", ""],
    "search without answer": ["silent", "#discover", write("artist-name", "Muse") + "document.getElementById('artist').requestSubmit(); await wait(300);"],
    "which artist": ["idle", "#discover", write("artist-name", "Muse") + "document.getElementById('artist').requestSubmit(); await wait(300);"],
    "search": ["idle", "#library", write("find", "drones")], "search nothing": ["idle", "#library", write("find", "zzz <i>")], "search field": ["idle", "#library", write("find", "year:1999")], "search songs": ["idle", "#library", write("find", "uno")], "ask for all": ["idle", "#library/attention", press("[data-many]")], "search attention": ["idle", "#library/attention", write("find", "zzz")],
    "search inbox": ["idle", "#inbox", write("find-inbox", "tool")], "groups": ["idle", "#library", FORGET + write("group", "genre")], "stars": ["idle", "#library", FORGET + write("group", "stars")],
    "help to search": ["idle", "#library", press(".menu summary")], "album menu": ["idle", "#album/1", press(".top .menu:last-of-type summary")], "row menu": ["idle", "#inbox", press(".item .menu summary")],
    "replaced songs": ["idle", "#inbox/replaced", press("[data-unfold]")], "full inbox": ["full", "#inbox", ""], "hard match": ["choices", CHOOSE, press("[data-compare]")], "hard rematch": ["choices", "#rematch/1", ""], "match without answer": ["no answer", CHOOSE, ""], "match gone": ["idle", "#match/%2Fnowhere", ""], "rematch gone": ["idle", "#rematch/99", ""],
    "match options": ["choices", "#inbox", press("[data-options]") + press("#import-dry-run") + press("#options [data-yes]") + f"location.hash = '{CHOOSE}'; await wait(300);"], "full row menu": ["full", "#inbox", press(".item:has([data-hide]) .menu summary")], "folder menu": ["full", "#inbox", press(".item:has([data-hearfolder]) .menu summary")], "full past imports": ["full", "#inbox/automatic", ""], "full other folders": ["full", "#inbox/folders", ""],
    "full replaced": ["full", "#inbox/replaced", press("[data-unfold]") + press(".inner .menu summary")], "search downloads": ["idle", "#inbox", write("find-inbox", "rare")], "search replaced": ["idle", "#inbox/replaced", write("find-inbox", "drones")], "duplicate songs": ["idle", "#library/duplicates", press("[data-unfold]") + press("[data-tick]")], "match compared": ["idle", "#match/%2Fin%2FFour", press("[data-compare]")],
    "many playlists": ["many", "#playlists", ""], "long playlist": ["many", "#playlists/checked", "await wait(300);"], "rename playlist": ["idle", "#playlists/checked", "await wait(300);" + press(".more summary")], "playlist files": ["many", "#playlists", press(".item .menu summary")],
    "download all": ["many", "#playlists/checked", press("[data-many]")],
    "unsaved": ["idle", "#settings", write("set-old", "/x")], "error": ["idle", "#library", "navigator.clipboard.writeText = async () => { throw Error(); }; location.hash = '#album/1';" + press("[data-copy]")],
    "undo": ["idle", "#album/1", press("[data-ok]")], "log": ["busy", "#inbox", press("[data-log]")], "past log": ["idle", "#inbox/automatic", press("[data-autolog]")], "problems": ["failed", "#library", press("[data-problems]")],
    "sure": ["idle", "#library/duplicates", press("[data-dedupe]")], "options": ["idle", "#inbox", press("[data-options]")], "edit": ["idle", "#album/1", press("[data-edit]")], "edit song": ["idle", "#album/1", press("[data-edit]") + write("edit-song", "11")],
    "covers": ["idle", "#album/1", press("[data-covers]")], "tags": ["idle", "#album/1", "await wait(200);" + press("[data-alltags]")], "scans": ["idle", "#album/1", press("[data-scans]")], "long album": ["long", "#album/1", ""], "suspect songs": ["long", "#album/1", press("[data-unfold^=suspects]") + press("[data-unfold^=credits]")], "album gone": ["idle", "#album/99", ""],
    "song menu": ["idle", "#album/1", press(".songs .marks:last-child summary")], "song lyrics": ["idle", "#album/1", press("[data-words]") + "await wait(200);"], "song spectrum": ["idle", "#album/1", press("[data-seesong]")], "spectrum": ["idle", "#library/attention", press("[data-spectrum]")],
    "songs": ["idle", f"#discover/{made.ID.format(9)}/Albums", press("[data-group]")], "player": ["idle", "#album/1", PLAY], "lyrics": ["idle", "#album/1", PLAY + press("[data-lyrics]")],
    "long player": ["long", "#album/1", press('[data-playalbum][data-at="1"]')], "comparing": ["idle", "#inbox/replaced", press("[data-unfold]") + press("[data-both]")], "long lyrics": ["sung", "#album/1", LYRICS + SEEK], "lyrics translated": ["sung", "#album/1", LYRICS + SEEK + press("[data-translate]")],
    "lyrics away": ["sung", "#album/1", LYRICS + SEEK + SCROLL], "no lyrics": ["no lyrics", "#album/1", LYRICS], "lyrics not read": ["not read", "#album/1", LYRICS],
    "unsaved during a task": ["busy", "#settings/services", write("set-slskd_url", "http://nas:5030")], "wrong setting": ["refused", "#settings", write("set-slskd_url", "nas").replace("await until", "location.hash = '#settings/services'; await until", 1) + "location.hash = '#settings'; await wait(200);" + press(".save .btn:last-child") + "await wait(300);"],
    "missing programs": ["refused", "#settings", ""], "setup": ["new", "#library", ""], "setup ready": ["ready", "#library", ""], "setup typed": ["ready", "#library", write("set-library", "/home/you/Music")], "setup open": ["ready", "#library", "document.querySelectorAll('.part').forEach(part => { part.open = true; }); await wait(300);"], "setup accessibility": ["ready", "#settings/accessibility", ""], "cannot be read": ["broken", "#library", ""], "not running": ["idle", "#library", "fetch = async () => { throw Error(); }; dispatchEvent(new Event('focus')); await wait(200);"]}

# Dialogs with much in them, and those where something went wrong. The present cover of the album is small.
BOXED = made.album(77, WORDS[1], artist=SOMEBODY["name"], tracks=34, quality="24/96", fakes=2, holes=[], songs=[
    made.song(f"{TITLES[at % 3]} {at + 1}", at % 17 + 1, ["stops at 16.0 kHz"] if at in (3, 9) else []) | {"id": 900 + at, "disc": at // 17 + 1, "quality": "24/96", "edited": ["title", "year", "genres"] if at == 0 else []} for at in range(34)])
IDS = "7e9f1380-2516-4fc9-a3e6-f9f61941d090"
MANY_TAGS = [{"name": name, "file": file, "database": database, "differs": file != database} for name, file, database in (
    ("album", WORDS[1], WORDS[1]), ("lyrics", "In the middle of the night I go walking in my sleep " * 20, "In the middle of the night I go walking in my sleep " * 20), ("musicbrainz_releasegroupid", IDS, IDS), ("musicbrainz_releasetrackid", "", IDS), ("year", "1959", "1997"),
    *((f"tag_{at}", f"Value {at}", f"Value {at}") for at in range(30)))]
FOUND_COVERS = [{"number": at, "source": source, "width": width, "height": height} for at, (source, width, height) in enumerate((
    ("iTunes", 3000, 3000), ("Cover Art Archive", 1400, 1400), ("Cover Art Archive", 600, 592), ("Deezer", 1000, 1000), ("Discogs", 500, 500), ("Bandcamp", 1200, 1200)), 1)]


def painted(query: str, _=None) -> bytes:
    """A cover as large as it says."""
    asked = parse_qs(query)
    number = int(asked.get("candidate", ["0"])[0])
    cover, output = next((cover for cover in FOUND_COVERS if cover["number"] == number), {"width": 500, "height": 500}), io.BytesIO()
    colors = [value * (number + 2) // 8 for value in range(256)] + list(range(256)) + [255 - value for value in range(256)]
    Image.radial_gradient("L").convert("RGB").resize((cover["width"] // 2, cover["height"] // 2) if "large" in asked else (300, 300)).point(colors).save(output, "PNG")
    return output.getvalue()


BOXES = ANSWERS | {
    "/cover": painted,
    "/api/state": STATE | {"albums": [*STATE["albums"], BOXED], "suspects": [*STATE["suspects"], made.suspect(903, BOXED["album"]) | {"album_id": 77, "item": 903, "title": BOXED["songs"][3]["title"], "path": "/lib/3.flac", "artist": BOXED["artist"]}], "job": IDLE | {"title": "check", "failed": True, "lines": [f"\x1b[1;34m[{at}/300]\x1b[0m Somebody/The Album/01-{at:02} - A song with a rather long name that wraps.flac: no loudness value" for at in range(300)], "problems": {
        "decode errors": [{"path": f"{BOXED['folder'].removeprefix('/lib/')}/01-0{at} - Uno.flac", "text": f"invalid residual, at 1:0{at}"} for at in range(1, 4)], "no cover": [{"path": f"Somebody/The Album {at // 12}/01-{at % 12 + 1:02} - Song {at}.flac", "text": ""} for at in range(60)],
        "service": [{"path": None, "text": "ListenBrainz does not answer"}], "not imported": [{"path": "/in/One", "text": "MusicBrainz did not answer"}]}}},
    "/api/album": made.KNOWN | {"album": made.KNOWN["album"] | {"cover": [500, 500]}, "songs": [{"id": song["id"], "number": song["number"], "title": song["title"], "tags": MANY_TAGS, "versions": []} for song in BOXED["songs"]]},
    "/api/lyrics": {"lines": [{"at": at * 4, "parts": [[at * 4, "In the middle of the night "], [at * 4 + 2, "I go walking in my sleep" if at % 5 else "through the valley of fear to a river so deep"]]} for at in range(40)], "language": "eng"},
    "/api/covers": FOUND_COVERS, "/api/scans": {"scans": [{"what": what, "note": note, "small": "/cover?id=1", "large": "/cover?id=1"} for what, note in (("Back", ""), ("Booklet", "Pages 2 and 3, with the words of all songs"), ("Booklet", ""), ("Medium", "Disc 1"), ("Tray", ""))]}}
NO_BOXES = BOXES | {"/api/lyrics": "the file is gone", "/api/covers": "iTunes does not answer", "/api/scans": "The Cover Art Archive does not answer", "/spectrum": "It cannot be drawn", "/api/run": lambda _, sent: "no such file: /music/cover.jpg" if sent["tool"] == "cover" else "Another task is running. Wait until it has finished.", "/api/editions": "MusicBrainz does not answer"}
SERVERS |= {"boxes": BOXES, "no boxes": NO_BOXES}
EDITED = press("[data-edit]") + write("edit-album", "Another name")
SCENES |= {f"{name}{suffix}": [server, "#album/77", steps] for server, suffix, steps_of in (("boxes", "", {
    "box edit": EDITED + write("edit-song", "900"), "box edit changed": EDITED + write("edit-song", "900") + write("edit-title", "Uno"), "box discard": EDITED + press("#edit [data-close]"), "box tags": "await wait(200);" + press("[data-alltags]"), "box whole tag": "await wait(200);" + press("[data-alltags]") + press("#tags [data-wholetag=\"lyrics in the file\"]"),
    "box covers": press("[data-covers]"), "box large cover": press("[data-covers]") + press("[data-large=\"1\"]"), "box scans": press("[data-scans]"), "box lyrics": press("[data-words]"), "box spectrum": press("[data-seesong=\"903\"]"),
    "box buy": press("[data-seesong=\"903\"]") + press("#spectrum .menu summary"), "box problems": press("[data-problems]"), "box log": press("[data-log]"), "box log copied": press("[data-log]") + "navigator.clipboard.writeText = async () => {};" + press("[data-copylog]")}), ("no boxes", " refused", {
    "box edit": EDITED + press("#edit [form]"), "box covers": press("[data-covers]"), "box own cover": press("[data-covers]") + write("cover-from", "/music/cover.jpg") + press("#covers [form]"), "box scans": press("[data-scans]"), "box lyrics": press("[data-words]"), "box spectrum": press("[data-seesong=\"900\"]")}))
    for name, steps in steps_of.items()}
SCENES |= {"box songs refused": ["no boxes", f"#discover/{made.ID.format(9)}/Albums", press("[data-group]")], "box songs copied": ["idle", f"#discover/{made.ID.format(9)}/Albums", press("[data-group]") + "navigator.clipboard.writeText = async () => { throw Error(); };" + press("#songs [data-copy]")]}

# What is around the page: the box of the task, messages, and what is shown instead of a page.
RUNNING = IDLE | {"running": True, "title": "check", "done": 120, "total": 300, "lines": ["One", "Two <i>"]}
LONG_NAME = f"{WORDS[1]} by {SOMEBODY['name']}"
QUEUE = [made.wait("import", f"New {at}", folders=[f"/in/{at}"]) for at in range(12)]
NOT_WRITTEN = "The folder /run/media/somebody/a_disk_with_a_long_name_and_no_spaces_at_all/Music/groovedex_copy_for_the_phone cannot be written. Is it connected?"
LOST = [{"title": "Import", "request": made.wait("import", LONG_NAME, folders=["/in/One"]), "reason": "/in/One is not there"}, {"title": "phone", "request": None, "reason": NOT_WRITTEN}, {"title": "Download", "request": made.wait("download", "Song A", songs=["a"]), "reason": ""}]
JOBS = {
    "task": RUNNING, "task of a queue": RUNNING | {"title": "Import", "request": made.wait("import", LONG_NAME, folders=["/in/One"]), "albums": [{"folder": f"/in/{name}", "step": step} for name, step in (("One", "gain"), ("Two", "added"))], "waiting": QUEUE, "failures": LOST[1:2]},
    "task without an end": RUNNING | {"title": "Download", "done": 0, "total": 0, "request": made.wait("download", "Song A", songs=["a"]), "waiting": QUEUE[:4]}, "task stopping": RUNNING | {"stopping": True, "waiting": []},
    "task failed": IDLE | {"title": "phone", "failed": True, "reason": NOT_WRITTEN, "failures": LOST[1:2]}, "tasks failed": IDLE | {"title": "lyrics", "failed": True, "failures": LOST}, "task done": IDLE | {"title": "lyrics", "lines": ["One"]}, "task stopped": IDLE | {"title": "lyrics", "failed": True, "stopping": True, "lines": ["One"]}}
SERVERS |= {name: ANSWERS | {"/api/state": STATE | {"job": job}, "/api/job": job} for name, job in JOBS.items()}
SAY = "const {fail, say} = await import('/page.js'); "
THREE = SAY + "fail('The browser did not allow copying'); say('“The Rise and Fall of a Very Long Album Title” is in the trash', () => {}); fail('MusicBrainz does not answer. Try again in a minute.'); say('Settings saved'); await wait(250);"
EMPTIED = "fetch = () => new Promise(() => {}); await wait(500); (await import('/state.js')).set.state(null); (await import('/page.js')).draw(); await wait(200);"
SCENES |= {name: [name, "#library", ""] for name in JOBS} | {
    "tasks failed, why": ["tasks failed", "#library", press("[data-problems]")], "messages": ["idle", "#album/1", THREE], "messages and player": ["long", "#album/1", press('[data-playalbum][data-at="1"]') + THREE], "messages and a task": ["task", "#library", THREE],
    "more errors": ["idle", "#library", THREE + "fail('Nothing was saved'); fail('Not played'); await wait(250);"], "message": ["idle", "#library", SAY + "say('Settings saved'); await wait(250);"], "message and unsaved": ["idle", "#settings", write("set-old", "/x") + SAY + "fail('The browser did not allow copying'); await wait(250);"],
    "address": ["idle", "#library", "location.hash = '#nothing'; await wait(300);"], "loading": ["idle", "#inbox", EMPTIED + "location.hash = '#library'; await wait(200);"], "loading album": ["idle", "#album/1", EMPTIED], "loading section": ["idle", "#playlists", EMPTIED],
    "not running in settings": ["idle", "#settings", "fetch = async () => { throw Error(); }; dispatchEvent(new Event('focus')); await wait(200);"]}
