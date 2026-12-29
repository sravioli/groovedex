"""The page in a real browser: Lit, the modules, the motion and the policy of the page."""

import io
import re
import wave
from threading import Event

from page_browser import checked
from test_accessibility import STATE
from test_redraw import pytestmark  # noqa: F401

from groovedex import ui

VALUES = {"library": "/<b>lib", "source": "/in", "old": "", "keep": "clean", "server": "", "server_url": "", "slskd_key": True, "genius_token": False, "server_key": False}
CHECKS = """
const $ = id => document.getElementById(id), found = {}, until = async done => { while (!done()) await new Promise(go => setTimeout(go, 10)); };
const type = (id, value) => { $(id).focus(); $(id).value = value; $(id).dispatchEvent(new Event('input', {bubbles: true})); };
const open = async (tab, id) => { location.hash = tab; await until(() => $(id)); };
await until(() => $('set-library'));
found.saved = $('set-library').value === '/<b>lib' && $('set-keep').value === 'clean' && !document.querySelector('#view b b');
const field = $('set-old'); type('set-old', '/old');
const bar = document.querySelector('.save').getBoundingClientRect(); found.near = bar.bottom <= innerHeight + 1 && $('settings').getBoundingClientRect().bottom > innerHeight;
found.kept = $('set-old') === field && document.activeElement === field && document.body.textContent.includes('Unsaved changes');
await open('#settings/services', 'set-genius_token');
found.empty = $('set-slskd_key').value === '' && $('set-genius_token').value === ''; type('set-genius_token', 'secret');
await open('#settings/devices', 'set-server');
found.hidden = !$('set-server_url'); type('set-server', 'plex');
found.shown = !!$('set-server_url') && !$('set-server_user') && document.activeElement === $('set-server');
type('set-server_url', 'http://x');
document.querySelector('[data-discard]').click(); await until(() => !$('set-server_url'));
found.discarded = $('set-server').value === '' && !document.querySelector('.save button');
document.querySelector('[data-undo]').click(); await until(() => $('set-server_url'));
found.undone = $('set-server').value === 'plex' && $('set-server_url').value === 'http://x';
document.querySelector('.save button:not([type])').click();
await until(() => $('notice')?.textContent.includes('Settings saved'));
found.all = await (await fetch('/sent')).json();
await open('#settings/services', 'set-genius_token');
found.cleared = $('set-genius_token').value === '' && !document.body.textContent.includes('Unsaved changes');
await open('#settings', 'set-library'); type('set-library', ''); await open('#settings/devices', 'set-server');
document.querySelector('.save button:not([type])').click(); await until(() => $('set-library'));
found.needed = (await (await fetch('/sent')).json()).library === '/<b>lib';
location.hash = '#library'; await until(() => !$('settings')); await open('#settings', 'set-library');
found.back = $('set-library').value === '';
document.title = JSON.stringify(found);
"""


def test_settings_in_a_browser(tmp_path):
    values, sent = dict(VALUES), []

    def save(_, body):
        sent.append(body)
        values.update({name: name == "genius_token" or value for name, value in body.items() if name != "auto"})
        return {}
    state = STATE | {"settings": {"path": "/config.toml", "auto": False, "values": values}, "job": STATE["job"] | {"running": False, "waiting": [], "request": None}}
    found = checked(tmp_path, "#settings", CHECKS, {"/api/state": state, "/api/settings": save, "/sent": lambda *_: sent[-1] if sent else {}})
    everything = found.pop("all")
    assert everything["old"] == "/old" and everything["genius_token"] == "secret" and (everything["server"], everything["server_url"]) == ("plex", "http://x")
    assert "slskd_key" not in everything  # Empty: the saved one stays.
    assert all(found.values()), found


GRID = """
const found = {}, $ = one => document.querySelector(one), until = async (what, done) => { for (let i = 0; i < 300 && !done(); i++) await new Promise(go => setTimeout(go, 10)); if (!done()) throw Error(what); };
const seen = '.fold:not([data-away]) .tile', titles = () => [...document.querySelectorAll(`${seen} b`)].map(el => el.textContent).join(), glides = el => el.getAnimations().length > 0 || !!el.style.transform;
const search = text => { $('#find').focus(); $('#find').value = text; $('#find').dispatchEvent(new Event('input', {bubbles: true})); };
await until('the albums', () => $('.tile'));
const all = titles(), kept = [...document.querySelectorAll('.tile')].find(el => el.textContent.includes('Drones')); found.all = all.split(',').length === 3;
search('drones'); await until('the search', () => titles() === 'Drones');
const one = $(seen); found.focus = document.activeElement === $('#find'); await until('the glide', () => glides(one)); // It begins with the next frame.
$('#group').dispatchEvent(new Event('input', {bubbles: true})); found.goesOn = $(seen) === one && glides(one); // A redraw without news does not stop it.
await until('the end of the glide', () => !glides(one)); found.clean = !one.getAttribute('style');
search(''); await until('all albums', () => titles() === all); found.back = [...document.querySelectorAll(seen)].includes(kept); // The same elements.

// The cover moves to its album. News of groovedex waits until it is there.
const moving = () => document.getAnimations().some(one => one.effect.pseudoElement?.startsWith('::view-transition')), shown = () => $('.top .artist')?.textContent.split(':')[0];
await until('the glide back', () => ![...document.querySelectorAll('.tile')].some(glides));
kept.querySelector('a').click(); await until('the album', () => shown()); await until('the motion', moving); found.moves = true;
await fetch('/news', {method: 'POST', body: '{}'}); dispatchEvent(new Event('focus'));
let early = false; await until('the news', () => { if (moving() && shown() === 'Other') early = true; return shown() === 'Other'; });
found.waits = !early;
document.title = JSON.stringify(found);
"""


def test_the_motion_of_the_albums(tmp_path):
    state = STATE | {"job": STATE["job"] | {"running": False, "waiting": [], "request": None}}

    def news(*_):
        state["albums"] = [one | {"artist": "Other"} for one in state["albums"]]
        return {}
    found = checked(tmp_path, "#library", GRID, {"/api/state": lambda *_: state, "/news": news, "/api/album": {}}, motion=True)
    assert found and all(found.values()), found


MANY = """
const found = {}, $ = one => document.querySelector(one), until = async (what, done) => { for (let i = 0; i < 400 && !done(); i++) await new Promise(go => setTimeout(go, 10)); if (!done()) throw Error(what); };
const seen = '.fold:not([data-away]) .tile', all = () => [...document.querySelectorAll(seen)], tiles = () => all().length, names = () => [...document.querySelectorAll(`${seen} b`)].map(el => el.textContent), sent = async () => (await fetch('/asked')).json();
const type = (text, more = {}) => { $('#find').value = text; $('#find').dispatchEvent(new InputEvent('input', {bubbles: true, ...more})); };
await until('all albums', () => tiles() === 900); found.order = names().every((name, at) => name === `Album ${String(at + 1).padStart(3, '0')}`);

// Plain words: at once. The first albums come first, and a new key ends the parts of the search before.
$('#find').focus(); type('album 00'); found.now = tiles() === 9 && document.activeElement === $('#find');
type(''); found.back = tiles() === 900; // The list of the whole library is still there.
const group = by => { $('#group').value = by; $('#group').dispatchEvent(new Event('input', {bubbles: true})); };
group('none'); found.part = tiles() > 9 && tiles() < 900 && names()[0] === 'Album 001'; await until('the rest', () => tiles() === 900); group('artist'); await until('the first order', () => tiles() === 900);
for (const by of ['decade', 'none', 'country', 'artist']) group(by); // Quicker than the lists are drawn: the old ones go, and do not pile up.
await until('one list', () => document.querySelectorAll('.fold').length === 1 && tiles() === 900);
type('album 01'); found.newer = tiles() === 10; await new Promise(go => setTimeout(go, 700)); found.ended = tiles() === 10;
type(''); await until('all of them again', () => tiles() === 900); found.whole = new Set(names()).size === 900 && names()[899] === 'Album 900';

// What was further down comes in from below, and what was above the screen from above.
const shift = async () => { let y = 0; await until('the glide', () => (y = new DOMMatrix(getComputedStyle($(seen)).transform).m42)); return y; };
type('album 800'); found.below = await shift() > 0; type(''); await until('the list', () => tiles() === 900); await new Promise(go => setTimeout(go, 500));
scrollTo(0, 1e6); await new Promise(go => setTimeout(go, 300)); type('album 005'); found.above = await shift() < 0; type(''); scrollTo(0, 0); await new Promise(go => setTimeout(go, 500));

// Nothing is searched while a letter is composed.
type('album 02', {isComposing: true}); found.composing = tiles() === 900;
$('#find').dispatchEvent(new CompositionEvent('compositionend', {bubbles: true})); found.composed = tiles() === 10; type('');
await until('the third time', () => tiles() === 900);

// A field is for groovedex: it is asked once the person stops.
type('year:19'); found.waits = tiles() === 900; type('year:1999'); await until('the answer', () => tiles() === 2);
found.once = JSON.stringify(await sent()) === '["q=year%3A1999"]';
type(''); await until('the fourth time', () => tiles() === 900);

// The way back finds the place, at once and with the same elements.
const tile = all()[600]; tile.scrollIntoView(); await until('the scroll', () => scrollY > 1000);
await new Promise(go => setTimeout(go, 300)); const from = scrollY, link = tile.querySelector('a'); $('.menu').open = true;
location.hash = link.hash; await until('the album', () => $('.top')); found.away = tiles() === 0;
$('.back').click(); await until('the list', () => tiles()); await new Promise(go => setTimeout(go, 600));
found.place = Math.abs(scrollY - from) < 5 || `${scrollY} instead of ${from}`; found.same = all()[600] === tile && tiles() === 900 && document.activeElement === link; found.closed = !$('.menu[open]');

// The hidden albums are gone for everybody, and an album that does not exist says so and leads to the list.
location.hash = '#inbox'; await until('the Inbox', () => $('#inbox')); await until('that no hidden album is left for the keyboard', () => [...document.querySelectorAll('.group')].every(el => el.inert)); found.hidden = document.querySelectorAll('.tile').length === 900 && $('#grid').offsetHeight === 0 && document.documentElement.scrollHeight < 5000 || [$('#grid').offsetHeight, document.documentElement.scrollHeight, innerHeight].join();
location.hash = '#album/99999'; await until('the words for an album that is gone', () => $('#view .empty h2')?.textContent === 'This album is not in your library' && !tiles()); $('#view .empty a').click(); await until('the list again', () => tiles() === 900); found.gone = all()[600] === tile; await until('that all are open again', () => ![...document.querySelectorAll('.fold:not([data-away]) .group')].some(el => el.inert));

// The play button stands at the bottom right of its cover, and has its icon once it is seen.
scrollTo(0, 0); await new Promise(go => setTimeout(go, 200));
found.icon = getComputedStyle($('.tile .play .icon')).display === 'none'; $('.tile .play').toggleAttribute('data-on', true); found.shown = getComputedStyle($('.tile .play .icon')).display !== 'none';
const cover = $('.tile .art').getBoundingClientRect(), play = $('.tile .play').getBoundingClientRect(); found.corner = Math.abs(cover.bottom - play.bottom - 8) < 1 && Math.abs(cover.right - play.right - 8) < 1 || JSON.stringify([cover, play]);
document.title = JSON.stringify(found);
"""


def test_many_albums_come_in_parts(tmp_path):
    state, asked = STATE | {"job": STATE["job"] | {"running": False, "waiting": [], "request": None}}, []
    state["albums"] = [STATE["albums"][0] | {"id": at, "album": f"Album {at:03}", "folder": f"/lib/{at}"} for at in range(1, 901)]

    def search(query, _):
        asked.append(query)
        return {"songs": [], "albums": [3, 4]}
    found = checked(tmp_path, "#library", MANY, {"/api/state": state, "/api/album": {}, "/api/search": search, "/asked": lambda *_: asked}, motion=True)
    assert found and all(one is True for one in found.values()), found


def test_no_rule_searches_the_whole_page():
    """`html:has(#player)` looks at every album after each change, and so do such rules of Basecoat."""
    styles = [(ui.PAGE / name).read_text() for name in ("page.css", "vendor/basecoat.css")]
    assert [rule for text in styles for rule in re.findall(r"(?:html|:root|body):has\((?!(?:>[^ >{}]+)+\))[^{}]*(?={)", text)] == []


AWAY = """
const found = {}, $ = one => document.querySelector(one), until = async (what, done) => { for (let i = 0; i < 300 && !done(); i++) await new Promise(go => setTimeout(go, 10)); if (!done()) throw Error(what); };
const says = text => $('#view h2')?.textContent === text, tiles = () => document.querySelectorAll('.fold:not([data-away]) .tile').length;
await until('the error', () => says('The library cannot be read')); found.why = $('#view .empty p').textContent === 'The disk is <gone>' && !tiles();
$('[data-refresh]').click(); await until('the albums', () => tiles() === 3); found.nav = $('#nav [aria-current]').textContent.startsWith('Library') && !says('The library cannot be read');

// It goes away, and comes back: the list is the same.
const tile = $('.tile'), real = window.fetch; window.fetch = async () => { throw Error('no'); };
dispatchEvent(new Event('focus')); await until('that it is away', () => says('groovedex is not running')); found.away = !tiles() && $('#activity').hidden && !$('#notice .bad');
window.fetch = real; $('[data-refresh]').click(); await until('that it is back', () => tiles() === 3); found.back = $('.fold:not([data-away]) .tile') === tile && !$('#view .empty');

// The box of a task keeps the button that has the focus, and the focus goes on to the page once that one goes.
await fetch('/start'); dispatchEvent(new Event('focus')); await until('the task', () => $('#activity [data-stop]')); const stop = $('#activity [data-stop]'); stop.focus();
await fetch('/more'); await until('its news', () => $('#activity .queue').textContent.startsWith('2 of 3')); found.stays = $('#activity [data-stop]') === stop && document.activeElement === stop;
await fetch('/end'); await until('its end', () => $('#activity [data-done]')); found.focus = document.activeElement === $('#view h1'); $('#activity [data-done]').click(); found.closed = $('#activity').hidden;
document.title = JSON.stringify(found);
"""


def test_groovedex_goes_away_and_comes_back(tmp_path):
    job = STATE["job"] | {"running": False, "waiting": [], "request": None, "title": "", "failed": False, "problems": {}}
    state, times = STATE | {"job": job}, []

    def read(*_):
        times.append(1)
        return state if len(times) > 1 else "The disk is <gone>"

    def task(**news):
        def change(*_):
            state["job"] = state["job"] | news
            return {}
        return change
    found = checked(tmp_path, "#library", AWAY, {"/api/state": read, "/api/job": lambda *_: state["job"], "/start": task(running=True, title="check", done=1, total=3, number=7), "/more": task(done=2), "/end": task(running=False, done=3)})
    assert found and all(found.values()), found


BOXES = """
const found = {}, $ = one => document.querySelector(one), until = async (what, done) => { for (let i = 0; i < 300 && !done(); i++) await new Promise(go => setTimeout(go, 10)); if (!done()) throw Error(what); };
const press = data => $(`#view [${data}]`).click(), heading = () => $('#edit-heading').textContent;
await until('the first album', () => $('#view [data-edit]'));

// Opened again, a dialog shows the second album, and nothing of what was typed for the first.
press('data-edit'); await until('the dialog', () => $('#edit').open); const first = heading(), name = $('#edit-album').value;
$('#edit-album').value = 'Typed'; $('#edit-album').dispatchEvent(new Event('input', {bubbles: true}));
$('#edit-song').value = $('#edit-song').options[1].value; $('#edit-song').dispatchEvent(new Event('input', {bubbles: true})); await until('the song', () => $('#edit-heading') && $('#edit-track'));
found.song = $('#edit-song').selectedIndex === 1 && document.activeElement === $('#edit-song'); $('#edit [data-close]').click(); found.closed = !$('#edit').open;
location.hash = '#album/2'; await until('the second album', () => $('#view [data-edit="2"]')); press('data-edit'); await until('the dialog again', () => $('#edit').open);
found.second = heading() !== first && $('#edit-album').value !== 'Typed' && $('#edit-album').value !== name && heading().includes($('#edit-album').value) && $('#edit-song').selectedIndex === 0; $('#edit [data-close]').click();

// What was typed stays when the covers come.
press('data-covers'); await until('the covers', () => $('#covers').open); const own = $('#cover-from'); own.value = '/one.jpg'; own.dispatchEvent(new Event('input', {bubbles: true}));
await fetch('/go'); await until('the answer', () => $('#covers .choices img')); found.typed = $('#cover-from') === own && own.value === '/one.jpg'; $('#covers [data-close]').click();
press('data-covers'); await until('the covers again', () => $('#covers').open); found.empty = $('#cover-from').value === ''; $('#covers [data-close]').click();

// "Cancel" does nothing, and neither does Escape. Only the button does.
for (const no of [() => $('#ask [data-close]').click(), () => $('#ask').close()]) { press('data-remove'); await until('the question', () => $('#ask').open); no(); await new Promise(go => setTimeout(go, 50)); }
found.nothing = (await (await fetch('/ran')).json()).length === 0 && location.hash === '#album/2';
press('data-remove'); await until('the question', () => $('#ask').open); $('#ask [data-yes]').click(); await until('the task', () => location.hash !== '#album/2'); found.removed = (await (await fetch('/ran')).json())[0].tool === 'remove';
document.title = JSON.stringify(found);
"""


def test_the_dialogs(tmp_path):
    job, ran, go = STATE["job"] | {"running": False, "waiting": [], "request": None, "title": ""}, [], Event()

    def run(_, body):
        ran.append(body)
        return {}

    def covers(*_):
        go.wait(5)
        return [{"number": 1, "source": "Shop", "width": 600, "height": 600, "link": ""}]
    found = checked(tmp_path, "#album/1", BOXES, {"/api/state": STATE | {"job": job}, "/api/job": job, "/api/run": run, "/ran": lambda *_: ran, "/api/covers": covers, "/go": lambda *_: go.set() or {}})
    assert found and all(found.values()), found


PLAYS = """
const found = {}, $ = one => document.querySelector(one), until = async (what, done) => { for (let i = 0; i < 300 && !done(); i++) await new Promise(go => setTimeout(go, 10)); if (!done()) throw Error(what); };
const audio = $('#audio');
await until('the album', () => $('#view [data-playalbum]')); $('#view [data-playalbum]').click(); await until('that it plays', () => audio.currentTime > 0); const source = audio.src;
$('[data-lyrics]').click(); await until('the lyrics', () => $('#lyrics .timed button')); const line = $('#lyrics .timed button'); found.words = line.textContent === 'First <i>' && !!$('#lyrics [data-line="50"]');
await until('the line that is sung', () => line.getAttribute('aria-current') === 'true'); found.once = $('#lyrics').querySelectorAll('[aria-current]').length === 1;
for (const [page, sign] of [['#inbox', 'Inbox'], ['#settings', 'Settings'], ['#library', 'Library']]) { location.hash = page; await until(page, () => $('#view h1')?.textContent === sign); }
const at = audio.currentTime; await until('that it plays on', () => audio.currentTime > at); found.on = $('#audio') === audio && audio.src === source && !audio.paused && !$('#player').hidden && $('#lyrics').hidden && !$('#view').inert;
found.cover = !!$('#player-art img'); $('[data-closeplayer]').click(); found.over = $('#player').hidden && audio.paused;
document.title = JSON.stringify(found);
"""


def test_a_song_plays_on_in_another_section(tmp_path):
    job, sound = STATE["job"] | {"running": False, "waiting": [], "request": None, "title": ""}, io.BytesIO()
    with wave.open(sound, "wb") as file:
        file.setparams((1, 1, 8000, 0, "NONE", ""))
        file.writeframes(b"\x80" * 8000 * 60)
    lyrics = {"lines": [{"at": 0, "parts": [[0, "First "], [0.1, "<i>"]]}, {"at": 50, "parts": []}]}
    found = checked(tmp_path, "#album/1", PLAYS, {"/api/state": STATE | {"job": job}, "/api/job": job, "/audio": sound.getvalue(), "/api/lyrics": lyrics}, motion=True)
    assert found and all(found.values()), found


def test_the_tab_gets_the_name_of_a_playlist_that_comes_later(tmp_path):
    found = checked(tmp_path, "#playlists/checked", "\nconst found = {}; await new Promise(done => setTimeout(done, 1500)); found.tab = document.title; document.title = JSON.stringify(found);\n",
                    {"/api/state": STATE, "/api/playlist": {"name": "Trip", "change": "created", "missing": [], "found": []}})
    assert found["tab"] == "Trip · groovedex"
