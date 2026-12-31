"""The page in a real browser: Lit, the modules, the motion and the policy of the page."""

import io
import re
import time
import urllib.parse
import wave
from threading import Event

import pytest
from page_browser import checked
from test_accessibility import MUSIC, NEW, STATE, folder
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
const bar = document.querySelector('.save').getBoundingClientRect(); found.near = bar.bottom <= innerHeight + 1 && $('settings-form').getBoundingClientRect().bottom > innerHeight;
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
location.hash = '#library'; await until(() => !$('settings-form')); await open('#settings', 'set-library');
found.back = $('set-library').value === '';
document.title = JSON.stringify(found);
"""


MISTAKES = """
const $ = id => document.getElementById(id), found = {}, until = async done => { while (!done()) await new Promise(go => setTimeout(go, 10)); };
const type = (id, value) => { $(id).focus(); $(id).value = value; $(id).dispatchEvent(new Event('input', {bubbles: true})); };
const open = async (tab, id) => { location.hash = tab; await until(() => $(id)); }, save = () => document.querySelector('.save button:not([type])').click();
const leaves = () => !dispatchEvent(new Event('beforeunload', {cancelable: true})), marks = () => [...document.querySelectorAll('.tabs a')].filter(tab => tab.querySelector('.dot')).map(tab => tab.textContent).join();
const at = id => $(id).ariaInvalid === 'true' && document.activeElement === $(id) && $(id).getAttribute('aria-describedby').split(' ').includes($(id).closest('.tool').querySelector('.wrong').id);
await open('#settings/services', 'set-translate_to');
found.language = $('set-translate_to').value === 'en' && !leaves() && marks() === '' && !document.querySelector('.save.unsaved');
type('set-slskd_url', 'nas'); found.asks = leaves(); found.marked = marks() === 'Services, unsaved changes';
await open('#settings', 'set-library'); save();
await until(() => $('set-slskd_url')?.ariaInvalid); found.tab = location.hash === '#settings/services' && at('set-slskd_url') && $('set-slskd_url').value === 'nas' && !$('notice').matches(':popover-open');
const box = $('wrong-slskd_url').getBoundingClientRect(); found.seen = box.top >= $('set-slskd_url').getBoundingClientRect().bottom && box.bottom < document.querySelector('.save').getBoundingClientRect().top;
type('set-slskd_url', 'http://nas'); found.gone = !$('wrong-slskd_url') && !$('set-slskd_url').ariaInvalid && document.activeElement === $('set-slskd_url');
await open('#settings', 'set-library'); type('set-library', ' '); await open('#settings/devices', 'set-server'); save();
await until(() => $('set-library')); found.library = at('set-library') && $('wrong-library').textContent === 'Enter the library folder';
type('set-library', '/lib'); save(); await until(() => $('notice').textContent.includes('Settings saved'));
found.saved = marks() === '' && !leaves(); found.sent = await (await fetch('/sent')).json();
document.title = JSON.stringify(found);
"""


def test_a_wrong_setting_in_a_browser(tmp_path):
    values = VALUES | {"library": "/lib", "slskd_url": "", "translate_to": "", "translator_key": False}
    for key in (False, True):  # The language that the page chose is saved only if there is a key.
        sent, now = [], values | {"translator_key": key}

        def save(_, body, sent=sent, now=now):
            sent.append(body)
            if body["slskd_url"] == "nas":
                return "slskd_url must be an address such as http://127.0.0.1:5030"
            now.update({name: value for name, value in body.items() if name != "auto"})
            return {}
        state = STATE | {"settings": {"path": "/config.toml", "auto": False, "values": now}, "job": STATE["job"] | {"running": False, "waiting": [], "request": None}}
        found = checked(tmp_path, "#settings/services", MISTAKES, {"/api/state": state, "/api/settings": save, "/sent": lambda *_, sent=sent: sent[-1]})
        assert found.pop("sent").get("translate_to") == ("en" if key else None) and len(sent) == 2
        assert all(found.values()), found


SETUP = """
const $ = id => document.getElementById(id), found = {}, until = async done => { while (!done()) await new Promise(go => setTimeout(go, 10)); };
const type = (id, value) => { $(id).focus(); $(id).value = value; $(id).dispatchEvent(new Event('input', {bubbles: true})); }, save = () => document.querySelector('.save button:not([type])');
await until(() => $('set-library'));
const inView = () => save().getBoundingClientRect().bottom <= innerHeight; found.view = inView() && [...document.querySelectorAll('.part')].every(part => !part.open);
found.first = save().textContent === 'Save and open the Library'; save().click(); await until(() => $('wrong-library')); found.needed = document.activeElement === $('set-library');
type('set-library', '/lib'); type('set-source', '/'); type('set-source', '/in'); found.inbox = save().textContent === 'Save and open the Inbox';
type('set-source', ''); found.library = save().textContent === 'Save and open the Library'; if (SOURCE) type('set-source', '/in');
document.querySelector('.head a').click(); await until(() => $('look-theme')); found.looks = !$('set-library') && document.activeElement.tagName === 'H1';
document.querySelector('.back').click(); await until(() => $('set-library')); found.typed = $('set-library').value === '/lib';
type('set-slskd_url', 'nas'); document.querySelector('.part').open = false; await new Promise(go => setTimeout(go, 50)); save().click(); await until(() => $('wrong-slskd_url'));
found.opened = $('set-slskd_url').closest('details').open && document.activeElement === $('set-slskd_url'); await new Promise(go => setTimeout(go, 50)); type('set-slskd_url', ''); found.stays = $('set-slskd_url').closest('details').open && inView();
type('set-library', '/phone'); save().click(); await until(() => $('notice').textContent.includes('Phone folder: no such directory')); found.other = !document.querySelector('.wrong'); type('set-library', '/lib');
save().click(); await until(() => !$('set-library')); found.at = location.hash;
document.title = JSON.stringify(found);
"""


def test_the_setup_in_a_browser(tmp_path):
    for source, address in (("true", "#inbox"), ("false", "#library")):
        now = {"/api/state": NEW | {"programs": [], "settings": NEW["settings"] | {"values": NEW["settings"]["values"] | {"source": ""}}}}

        def save(_, body, now=now):
            if body["slskd_url"] == "nas":
                return "slskd_url must be an address such as http://127.0.0.1:5030"
            if body["library"] == "/phone":
                return "phone: no such directory: /x"
            now["/api/state"] = STATE | {"job": NEW["job"], "sources": [{"path": "/in", "found": True}] if body["source"] else []}
            return {}
        found = checked(tmp_path, "", SETUP.replace("SOURCE", source), {"/api/state": lambda *_, now=now: now["/api/state"], "/api/settings": save, "/api/recent": []})
        assert found.pop("at") == address and all(found.values()), found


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


PROGRAMS = """
const found = {}, $ = id => document.getElementById(id), again = () => [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Check again');
const until = async done => { for (let i = 0; i < 300 && !done(); i++) await new Promise(go => setTimeout(go, 10)); };
const press = async (words, focused) => { const done = () => $('notice').textContent.includes(words) && focused(document.activeElement); again().focus(); again().click(); await until(done); return done(); };
await until(again); found.missing = await press('Still missing: ffmpeg, flac', el => el === again());
await fetch('/install', {method: 'POST', body: '{}'}); /* Its part is gone: the focus is not lost with it. */ found.installed = await press('All programs are installed', el => el === again() || el.tagName === 'H1') && !document.querySelector('.lacking');
document.title = JSON.stringify(found);
"""


def test_a_missing_program_is_checked_again(tmp_path):
    now = STATE | {"programs": [{"name": "ffmpeg", "without": "no import"}, {"name": "flac", "without": "less"}], "job": STATE["job"] | {"running": False, "waiting": [], "request": None}}
    found = checked(tmp_path, "#settings", PROGRAMS, {"/api/state": lambda *_: now, "/install": lambda *_: now.update(programs=[]) or {}})
    assert found == {"missing": True, "installed": True}


GRID = """
const found = {}, $ = one => document.querySelector(one), until = async (what, done) => { for (let i = 0; i < 300 && !done(); i++) await new Promise(go => setTimeout(go, 10)); if (!done()) throw Error(what); };
const seen = '.fold:not([data-away]) .tile', titles = () => [...document.querySelectorAll(`${seen} b`)].map(el => el.textContent).join(), glides = el => el.getAnimations().length > 0 || !!el.style.transform;
const search = text => { $('#find').focus(); $('#find').value = text; $('#find').dispatchEvent(new Event('input', {bubbles: true})); };
// While `held`, what moves goes a hundred times slower: a busy computer can take longer to look than a glide lasts.
let held = false; const animate = Element.prototype.animate, runs = []; Element.prototype.animate = function (...all) { const run = animate.apply(this, all); if (held) { run.playbackRate = .01; runs.push(run); } return run; };
const letGo = () => { held = false; for (const run of runs.splice(0)) run.playbackRate = 1; };
await until('the albums', () => $('.tile'));
const all = titles(), kept = [...document.querySelectorAll('.tile')].find(el => el.textContent.includes('Drones')); found.all = all.split(',').length === 3;
held = true; search('drones'); await until('the search', () => titles() === 'Drones');
const one = $(seen); found.focus = document.activeElement === $('#find'); await until('the glide', () => glides(one)); // It begins with the next frame.
$('#group').dispatchEvent(new Event('input', {bubbles: true})); found.goesOn = $(seen) === one && glides(one); // A redraw without news does not stop it.
letGo(); await until('the end of the glide', () => !glides(one) && !one.getAttribute('style')); found.clean = true;
search(''); await until('all albums', () => titles() === all); found.back = [...document.querySelectorAll(seen)].includes(kept); // The same elements.

// The cover moves to its album. News of groovedex is drawn meanwhile, and does not stop it.
const cover = () => $('.top>.art'), flight = el => el?.getAnimations().find(one => one.effect.getKeyframes()[0].transform), shown = () => $('.top .artist')?.textContent.split(':')[0];
await until('the glide back', () => ![...document.querySelectorAll('.tile')].some(glides));
held = true; kept.querySelector('a').click(); await until('the album', shown); found.moves = !!flight(cover());
held = false; const slow = flight(cover()); await fetch('/news', {method: 'POST', body: '{}'}); dispatchEvent(new Event('focus'));
await until('the news', () => shown() === 'Other'); found.on = flight(cover()) === slow && slow.playState === 'running';
slow.finish(); await until('the end', () => !cover().getAttribute('style')); found.there = !flight(cover());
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
location.hash = '#inbox'; await until('the Inbox', () => $('#find-inbox')); await until('that no hidden album is left for the keyboard', () => [...document.querySelectorAll('.group')].every(el => el.inert)); found.hidden = document.querySelectorAll('.tile').length === 900 && $('#grid').offsetHeight === 0 && document.documentElement.scrollHeight < 5000 || [$('#grid').offsetHeight, document.documentElement.scrollHeight, innerHeight].join();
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
const found = {}, $ = one => document.querySelector(one), until = async (what, done) => { for (let i = 0; i < 600 && !done(); i++) await new Promise(go => setTimeout(go, 10)); if (!done()) throw Error(what); };
const press = data => $(`#view [${data}]`).click(), heading = () => $('#edit-heading').textContent;
await until('the first album', () => $('#view [data-edit]'));

// Opened again, a dialog shows the second album, and nothing of what was typed for the first.
press('data-edit'); await until('the dialog', () => $('#edit').open); const first = heading(), name = $('#edit-album').value;
$('#edit-album').value = 'Typed'; $('#edit-album').dispatchEvent(new Event('input', {bubbles: true}));
$('#edit-song').value = $('#edit-song').options[1].value; $('#edit-song').dispatchEvent(new Event('input', {bubbles: true})); await until('the song', () => $('#edit-heading') && $('#edit-track'));
found.song = $('#edit-song').selectedIndex === 1 && document.activeElement === $('#edit-song'); $('#edit [data-close]').click(); found.asked = $('#edit').open && $('#ask').open; $('#ask [data-yes]').click(); await until('that it closes', () => !$('#edit').open);
location.hash = '#album/2'; await until('the second album', () => $('#view [data-edit="2"]')); press('data-edit'); await until('the dialog again', () => $('#edit').open);
found.second = heading() !== first && $('#edit-album').value !== 'Typed' && $('#edit-album').value !== name && heading().includes($('#edit-album').value) && $('#edit-song').selectedIndex === 0; $('#edit [data-close]').click();

// What was typed stays when the covers come.
press('data-covers'); await until('the covers', () => $('#covers').open); const own = $('#cover-from'); own.value = '/one.jpg'; own.dispatchEvent(new Event('input', {bubbles: true}));
await fetch('/go'); await until('the answer', () => $('#covers .choices img')); found.typed = $('#cover-from') === own && own.value === '/one.jpg'; $('#covers [data-close]').click();
press('data-covers'); await until('the covers again', () => $('#covers').open); found.empty = $('#cover-from').value === ''; $('#covers [data-close]').click();

// "Cancel" does nothing, and neither does Escape. Only the button does.
for (const no of [() => $('#ask [data-close]').click(), () => $('#ask').close()]) { press('data-remove'); await until('the question', () => $('#ask').open); no(); await new Promise(go => setTimeout(go, 50)); }
found.nothing = (await (await fetch('/ran')).json()).length === 0 && location.hash === '#album/2';
press('data-remove'); await until('the question', () => $('#ask').open); $('#ask [data-yes]').click(); await until('the task', () => location.hash !== '#album/2' && document.title.startsWith('Library')); found.removed = (await (await fetch('/ran')).json())[0].tool === 'remove';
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
    found = checked(tmp_path, "#album/1", BOXES, {"/api/state": STATE | {"job": job}, "/api/job": job, "/api/run": run, "/ran": lambda *_: ran, "/api/covers": covers, "/go": lambda *_: go.set() or {}}, motion=True)  # In the virtual time, a browser may not say that a dialog closed.
    assert found and all(found.values()), found


PLAYS = """
const found = {}, $ = one => document.querySelector(one), until = async (what, done) => { for (let i = 0; i < 300 && !done(); i++) await new Promise(go => setTimeout(go, 10)); if (!done()) throw Error(what); };
const audio = $('#audio');
await until('the album', () => $('#view [data-playalbum]')); $('#view [data-playalbum]').click(); await until('that it plays', () => audio.currentTime > 0); const source = audio.src;
$('[data-lyrics]').click(); await until('the lyrics', () => $('#lyrics .timed button')); const line = $('#lyrics .timed button'); found.words = line.textContent === 'First <i>' && !!$('#lyrics [data-line="50"]');
await until('the line that is sung', () => line.getAttribute('aria-current') === 'true'); found.once = $('#lyrics').querySelectorAll('[aria-current]').length === 1;
await until('the next line', () => $('#lyrics [data-line="2"][aria-current]')); found.time = audio.currentTime >= 1.9 && audio.currentTime < 2.4 && !line.hasAttribute('aria-current') && !line.querySelector('.later');
await until('its last word', () => !$('#lyrics [data-line="2"] .later')); found.word = audio.currentTime >= 2.4 && audio.currentTime < 2.9;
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
    lyrics = {"lines": [{"at": 0, "parts": [[0, "First "], [0.1, "<i>"]]}, {"at": 2, "parts": [[2, "Second "], [2.5, "one"]]}, {"at": 50, "parts": []}]}
    found = checked(tmp_path, "#album/1", PLAYS, {"/api/state": STATE | {"job": job}, "/api/job": job, "/audio": sound.getvalue(), "/api/lyrics": lyrics}, motion=True)
    assert found and all(found.values()), found


def test_the_tab_gets_the_name_of_a_playlist_that_comes_later(tmp_path):
    found = checked(tmp_path, "#playlists/checked", "\nconst found = {}; await new Promise(done => setTimeout(done, 1500)); found.tab = document.title; document.title = JSON.stringify(found);\n",
                    {"/api/state": STATE | {"job": NEW["job"]}, "/api/job": NEW["job"], "/api/playlist": {"name": "Trip", "change": "created", "missing": [], "found": []}})
    assert found["tab"] == "Trip · groovedex"


MOVES = """
const found = {}, $ = one => document.querySelector(one), wait = ms => new Promise(go => setTimeout(go, ms)), until = async (what, done) => { for (let i = 0; i < 500 && !done(); i++) await wait(10); if (!done()) throw Error(what); };
const seen = '.fold:not([data-away]) [data-moves]', all = () => [...document.querySelectorAll(seen)], tiles = () => all().filter(el => el.matches('.tile'));
const search = text => { $('#find').focus(); $('#find').value = text; $('#find').dispatchEvent(new Event('input', {bubbles: true})); };
const spots = () => new Map(all().slice(0, 40).map(el => [el.dataset.moves, el.getBoundingClientRect()])), nothingMoves = () => document.getAnimations().filter(one => one.effect.target?.dataset.moves).length === 0 && all().every(el => !el.getAttribute('style'));
await until('the albums', () => tiles().length === 900); await wait(300);

// Only what is on the screen is measured.
let asked = 0; const measured = Element.prototype.getBoundingClientRect;
Element.prototype.getBoundingClientRect = function () { asked++; return measured.call(this); };
search('album 0'); await wait(0); found.few = asked > 0 && asked < 400 || asked; Element.prototype.getBoundingClientRect = measured;
// The new content and the focus are there before anything has moved.
found.there = tiles().length > 9 && tiles().every(el => el.textContent.includes('Album 0')) && document.activeElement === $('#find');
// A second change goes on from where things are.
search(''); await wait(500); search('album 1'); await until('that it glides', () => !nothingMoves());
for (const one of document.getAnimations().filter(one => one.effect.target?.dataset.moves)) { one.pause(); one.currentTime = 80; } // On a busy computer a wait of 80 ms can outlast the glide.
const flights = () => document.getAnimations().filter(one => one.effect.target?.dataset.moves && one.effect.getTiming().duration > 200), fresh = flights()[0].effect.getTiming().easing;
const before = spots(); search('album 10'); for (const end = performance.now() + 500; performance.now() < end;); // A slow computer: the glide may not be over before it is drawn.
await new Promise(go => requestAnimationFrame(go));
const away = (el, at) => { const now = el.getBoundingClientRect(), {m41, m42} = new DOMMatrix(getComputedStyle(el).transform); return Math.hypot(at.left - now.left + m41, at.top - now.top + m42); }; // How far a place is from where the album ends.
const goOn = all().slice(0, 40).map(el => [before.get(el.dataset.moves), el]).filter(([at]) => at && at.bottom > 0 && at.top < innerHeight);
found.goesOn = !nothingMoves() && goOn.length > 0 && goOn.every(([at, el]) => away(el, el.getBoundingClientRect()) <= away(el, at) + 2);
found.above = !!$('[data-gliding]') && getComputedStyle($('[data-gliding]')).zIndex === '1';
found.speed = flights().some(one => one.effect.getTiming().easing !== fresh); // It is not a start from nothing.
await until('that all is still', nothingMoves); found.clean = document.activeElement === $('#find') && !$('[data-gliding]') && [...document.querySelectorAll('.group')].every(el => !el.getAttribute('style'));
// Without news nothing moves. With less movement nothing does.
$('#group').dispatchEvent(new Event('input', {bubbles: true})); await wait(50); found.still = nothingMoves();
document.documentElement.setAttribute('data-still', ''); search(''); await wait(50); found.less = nothingMoves() && tiles().length === 900;
document.title = JSON.stringify(found);
"""


def test_the_rules_of_what_moves(tmp_path):
    one = STATE["albums"][0]
    state = STATE | {"job": STATE["job"] | {"running": False, "waiting": [], "request": None}, "suspects": [], "albums": [one | {"id": at, "album": f"Album {at:03}", "songs": [], "folder": f"/lib/{at}"} for at in range(1, 901)]}
    found = checked(tmp_path, "#library", MOVES, {"/api/state": state, "/api/album": {}}, motion=True)
    assert found == dict.fromkeys(found, True) and len(found) == 8


ROWS = """
const found = {}, $ = one => document.querySelector(one), wait = ms => new Promise(go => setTimeout(go, ms)), until = async (what, done) => { for (let i = 0; i < 500 && !done(); i++) await wait(10); if (!done()) throw Error(what); };
const rows = () => [...document.querySelectorAll('#view .item')], titles = () => rows().map(el => el.querySelector('b').textContent).join(), glides = el => el.getAnimations().length > 0 || !!el.style.transform;
await until('the rows', () => rows().length === 4); await wait(200);
const [first, second, , hidden] = rows(), below = hidden.closest('.section').querySelector('.title');
first.querySelector('[data-hide]').focus(); document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter'})); first.querySelector('[data-hide]').click();
found.once = titles() === 'Two by Muse,Three by Muse,Four by Muse' && !first.isConnected; // The press waits for nothing.
found.first = second === rows()[0] && document.activeElement === second.querySelector('[data-hide]');
await until('that the others glide', () => glides(second)); found.all = rows().slice(0, 2).every(glides) && glides(below); // The last one is too far below the screen.
await until('that they are there', () => ![...rows(), below].some(el => glides(el) || el.getAttribute('style'))); found.clean = true;
// Other news than a row that the person takes off moves nothing.
await fetch('/news', {method: 'POST', body: '{}'}); dispatchEvent(new Event('focus')); await until('the news', () => rows().length === 2); found.news = !rows().some(glides);
document.title = JSON.stringify(found);
"""


def test_a_row_that_is_taken_off_goes_at_once(tmp_path):
    looking = [{"id": f"id-{name}", "title": name, "artist": "Muse", "album": "", "last": 1e9, "search": "https://www.qobuz.com/it-it/search?q=r"} for name in ("One", "Two", "Three")]
    state = STATE | {"job": STATE["job"] | {"running": False, "waiting": [], "request": None, "stuck": []}, "waiting": [], "hidden": [], "looking": looking, "hiddenDownloads": [{"id": "x", "title": "Four", "artist": "Muse"}]}

    def hide(_, sent):
        state["looking"] = [one for one in state["looking"] if one["id"] != sent["id"]]
        return {}

    def news(*_):
        state["looking"] = state["looking"][:1]
        return {}
    found = checked(tmp_path, "#inbox", ROWS, {"/api/state": lambda *_: state, "/api/hide-download": hide, "/news": news}, motion=True)
    assert found == dict.fromkeys(found, True) and len(found) == 5


COVER = """
const found = {}, $ = one => document.querySelector(one), wait = ms => new Promise(go => setTimeout(go, ms)), until = async (what, done) => { for (let i = 0; i < 500 && !done(); i++) await wait(10); if (!done()) throw Error(what); };
const at = el => { const {left, top, width} = el.getBoundingClientRect(); return [left, top, width]; }, near = (one, other) => one.every((n, i) => Math.abs(n - other[i]) < 2);
const page = () => $('#view .top>.art'), all = () => [...document.querySelectorAll('.fold:not([data-away]) .tile .art')], flight = el => el?.getAnimations().find(one => one.effect.getKeyframes()[0].transform);
const hold = (el, ms) => { for (const one of el.getAnimations()) { one.pause(); one.currentTime = ms; } }, clean = () => ![...document.querySelectorAll('.art,.group,.fold')].some(el => el.getAttribute('style'));
await until('the albums', () => all().length === 200); scrollTo(0, 1000); await wait(300);
const bar = () => $('.stays').getBoundingClientRect().bottom, one = all().find(el => at(el)[1] > bar() + 200), was = at(one);

// It begins exactly on the cover in the list, with its corners.
one.click(); await until('the album', page); hold(page(), 0);
found.start = near(at(page()), was) && Math.abs(parseFloat(getComputedStyle(page()).borderRadius) * was[2] / page().offsetWidth - 8) < .5;
// Back on the way: it goes on from where it is, and a press reaches what is below it.
hold(page(), 60); await wait(300); const way = at(page()); history.back(); await until('the list', () => !page()); hold(one, 0);
found.turns = near(at(one), way) && !near(way, was) && getComputedStyle(one).pointerEvents === 'none';
one.getAnimations().forEach(each => each.finish()); await until('the end', clean); found.place = scrollY === 1000 && near(at(one), was) && !flight(one);
// The browser's way back from a page that is longer than the window: the page does not scroll first.
one.click(); await until('the album again', page); await until('its end', clean); Object.assign($('#view .top').style, {marginBottom: '3000px'});
const left = at(page()); history.back(); await until('the list again', () => !page()); hold(one, 0); found.back = near(at(one), left);
one.getAnimations().forEach(each => each.finish()); await until('the end again', clean);
// One that belongs partly below the bar at the top stays below it.
const row = all().find(el => at(el)[1] > bar()); scrollBy(0, at(row)[1] - bar() + 40); await wait(100); row.click(); await until('the third album', page); found.above = getComputedStyle(page()).zIndex === '3';
history.back(); await until('the list at last', () => !page()); found.below = getComputedStyle(row).zIndex === '1'; await until('the last end', clean);
// With less movement nothing moves.
document.documentElement.setAttribute('data-still', ''); one.click(); await until('the album at once', page); found.still = !flight(page()) && clean();
document.title = JSON.stringify(found);
"""


def test_the_cover_that_opens_an_album(tmp_path):
    one = STATE["albums"][0]
    state = STATE | {"job": STATE["job"] | {"running": False, "waiting": [], "request": None}, "suspects": [], "albums": [one | {"id": at, "album": f"Album {at:03}", "songs": [], "folder": f"/lib/{at}"} for at in range(1, 201)]}
    found = checked(tmp_path, "#library", COVER, {"/api/state": state, "/api/album": {}}, motion=True)
    assert found == dict.fromkeys(found, True) and len(found) == 7


MARKS = """
const until = async (what, done) => { for (let i = 0; i < 300 && !done(); i++) await new Promise(go => setTimeout(go, 10)); if (!done()) throw Error('Nothing came: ' + what); }, $ = one => document.querySelector(one), all = one => [...document.querySelectorAll(one)], found = {}, frame = () => new Promise(requestAnimationFrame);
const {say, fail} = await import('/page.js'), marks = () => document.getAnimations().filter(run => run.effect.pseudoElement === '::before'), tab = n => $(`nav.tabs a:nth-child(${n})`);
const markAt = el => { const at = el.getBoundingClientRect(), row = el.parentElement.getBoundingClientRect(), on = new DOMMatrix(getComputedStyle(el, '::before').transform); return [at.left - row.left + on.e, at.top - row.top + on.f, at.width * on.a]; }, near = (a, b) => a.every((one, i) => Math.abs(one - b[i]) < 1.5), chosen = () => $('nav.tabs [aria-current]');
const press = async (el, holdAt) => { const old = el.closest('nav').querySelector('[aria-current]'), was = markAt(old); el.click(); await until('the other one', () => el.ariaCurrent); const run = marks().find(run => run.effect.target === el); run.pause(); run.currentTime = 0; const same = near(markAt(el), was); run.currentTime = holdAt ?? 199.99; const on = markAt(el), left = run.currentTime; run.currentTime = 199.99; const there = near(on, markAt(el)) && near([new DOMMatrix(getComputedStyle(el, '::before').transform).e], [0]); run.currentTime = left; return [same, there]; };
await until('the tabs', () => $('.tile') && tab(7)); found.first = !marks().length;
$('.tabs').style.width = '300px'; $('.tabs').style.maxWidth = '300px'; found.wraps = tab(7).offsetTop > tab(1).offsetTop;
found.row = (await press(tab(7))).join() === 'true,true';  // To another row, and exactly to the tab.
found.halfway = (await press(tab(3), 60)).join() === 'true,false' && (await press(tab(5))).join() === 'true,true'; // Pressed again: it goes on from there.
found.section = (await press($('#nav a:nth-child(4)'))).join() === 'true,true'; for (const run of marks()) run.finish();
await until('Playlists', () => $('h1').textContent === 'Playlists'); dispatchEvent(new Event('focus')); await frame(); found.still = !marks().length;
// Messages: a new one moves no other, and what is above a gap closes it.
$('#notice').style.maxHeight = 'none'; // The window of the test is low.
const rows = () => all('#notice .telling'), top = el => el.getBoundingClientRect().top, glides = el => el.getAnimations().some(run => run.playState === 'running'), rest = () => until('that all stand still', () => !rows().some(glides));
say('One', () => {}); await rest(); const [one] = rows(), was = top(one); say('Two', () => {}); found.stands = !glides(one) && top(one) === was; const [two] = rows(); fail('Three'); say('Short'); await rest(); found.order = top(rows()[0]) < top(two) && top(two) < top(one) && top(one) === was;
const [short, three] = rows(), before = top(short); two.querySelector('[data-hush]').click(); found.closes = !two.isConnected && !glides(one) && glides(three) && glides(short) && Math.abs(top(short) - before) < 2;
await frame(); await frame(); await frame(); const half = top(three); one.querySelector('[data-hush]').click(); found.goesOn = Math.abs(top(three) - half) < 2; await rest(); found.there = Math.abs(three.getBoundingClientRect().bottom - $('#notice').getBoundingClientRect().bottom) < 1;
document.documentElement.toggleAttribute('data-still', true); say('Four', () => {}); three.querySelector('[data-hush]').click(); found.nothing = !rows().some(glides);
document.title = JSON.stringify(found);
"""


def test_the_marks_and_the_messages_move_from_where_they_are(tmp_path):
    found = checked(tmp_path, "#library", MARKS, {"/api/state": STATE}, motion=True)
    assert found and all(found.values()), found


BACK = """
const found = {}, $ = one => document.querySelector(one), wait = ms => new Promise(go => setTimeout(go, ms)), until = async (what, done) => { for (let i = 0; i < 500 && !done(); i++) await wait(10); if (!done()) throw Error(what); };
const row = name => [...document.querySelectorAll('#view .item')].find(el => el.querySelector('b')?.textContent.startsWith(name)), flies = el => el.getAnimations().some(one => one.effect.getKeyframes()[0].transform);
await until('the rows', () => row('One')); await wait(200);
const below = () => HERE;
$('PRESS').click(); found.goes = !row('One') || !flies(row('One')); found.up = flies(below());
await until('the message', () => $('[data-undo]')); await until('that all is there', () => !flies(below())); await wait(100);
$('[data-undo]').click(); await until('the row', () => $('PRESS') && row('One')?.contains($('PRESS')));
found.down = flies(below()); found.fades = row('One').getAnimations().length > 0 && !flies(row('One')); // It does not come from its other list.
await until('that all is there again', () => !flies(below()) && !$('[data-gliding],.item[style]')); found.clean = true;
document.title = JSON.stringify(found);
"""


@pytest.mark.parametrize(("address", "press", "below"), [("#inbox", "[data-hide]", "row('Two')"), ("#discover", "[data-hidemusic]", "[...document.querySelectorAll('.section>.title')][1]")])  # The title has no key.
def test_a_row_that_comes_back_makes_room(tmp_path, address, press, below):
    shown, gone = [{"id": f"id-{name}", "title": name, "artist": "Muse", "album": "", "last": 1e9, "search": "https://www.qobuz.com/it-it/search?q=r"} for name in ("One", "Two")], []
    release = {"kind": "Albums", "date": "2026-11-05", "artist_id": "a", "announced": False, "mark": ""}

    def hide(_, sent):
        gone[:] = [one for one in shown if one["id"] == sent["id"]] if sent.get("hide", True) else []
        return {}

    def state(*_):
        return STATE | {"job": STATE["job"] | {"running": False, "waiting": [], "request": None, "stuck": []}, "waiting": [], "hidden": [], "looking": [one for one in shown if one not in gone], "hiddenDownloads": gone}

    def music(*_):
        return {"looked": 1e9, "asked": True, "saved": [], "artists": [], "releases": [one | release for one in shown if one not in gone], "hidden": [{"id": one["id"], "kind": "release", "name": one["title"]} for one in gone]}
    found = checked(tmp_path, address, BACK.replace("HERE", below).replace("PRESS", press), {"/api/state": state, "/api/hide-download": hide, "/api/hide-music": hide, "/api/discover": music}, motion=True)
    assert found == dict.fromkeys(found, True) and len(found) == 5


LATER = """
const found = {}, $ = one => document.querySelector(one), wait = ms => new Promise(go => setTimeout(go, ms)), until = async (what, done) => { for (let i = 0; i < 500 && !done(); i++) await wait(10); if (!done()) throw Error(what); };
const moves = () => document.getAnimations().filter(one => !(one instanceof CSSTransition) && one.effect.target.closest('#view') && !one.effect.target.matches('img')).length;
const press = async one => { await until(one, () => $(one)); $(one).click(); }, opened = async () => { $('[data-unfold="hidden music"]').scrollIntoView(); await press('[data-unfold="hidden music"]'); await until('the hidden ones', () => $('[data-showmusic]')); return moves(); };
// The answer never comes: a list that one opens later does not move by the row that went.
await press('[data-hidemusic]'); await until('the error', () => $('#notice').textContent.includes('Cannot read')); await wait(700); found.failed = await opened() === 0;
// The answer comes while a menu is open, and the person goes to another page.
location.hash = '#inbox'; await press('[data-hide]'); $('#view .menu').open = true; await until('the message', () => $('[data-undo]')); await wait(200); location.hash = '#discover'; await wait(100); await press('[data-unfold="hidden music"]'); await wait(700); found.elsewhere = await opened() === 0;
// A star takes no row off, also if the answer brings other news.
location.hash = '#album/1'; await until('two suspects', () => $('#view .note')?.textContent.includes('2 suspect songs')); await wait(700); await press('[data-mark]'); await until('the news', () => !$('#view .note')?.textContent.includes('suspect')); found.star = moves() === 0;
document.title = JSON.stringify(found);
"""


def test_only_the_draw_of_the_row_that_goes_glides(tmp_path):
    state = STATE | {"job": STATE["job"] | {"running": False, "waiting": [], "request": None, "stuck": []}, "suspects": [{**STATE["suspects"][0], "id": f"s{at}", "path": f"/lib/{at}.flac", "album_id": 1, "ok": False} for at in (1, 2)]}
    asked = []

    def off(*_):
        asked.append(1)
        return {}

    def music(*_):
        return "Gone" if asked and not asked.clear() else MUSIC  # Once, after the row went.

    def mark(*_):
        state["suspects"] = []
        return {}
    found = checked(tmp_path, "#discover", LATER, {"/api/state": lambda *_: state, "/api/discover": music, "/api/hide-music": off, "/api/mark": mark, "/api/album": {}}, motion=True)
    assert found == dict.fromkeys(found, True) and len(found) == 3


STARS = """
const until = async (what, done) => { for (let i = 0; i < 300 && !done(); i++) await new Promise(go => setTimeout(go, 10)); if (!done()) throw Error(what); }, $ = one => document.querySelector(one), found = {};
const asked = async () => (await fetch('/asked')).json(), marks = () => $('#view .marks summary')?.outerHTML;
await until('the album', marks); const before = marks(); $('[data-mark*="favorite"]').click(); await until('the heart', () => marks() !== before);
await until('that groovedex refused', () => $('#notice').textContent.includes('Not now')); found.back = marks() === before;
dispatchEvent(new Event('focus')); for (let i = 0; i < 100 && (await asked()).at(-1) !== 'one'; i++) await new Promise(go => setTimeout(go, 20)); await new Promise(go => setTimeout(go, 100)); found.stays = marks() === before && !!$('#view h1');
found.asked = (await asked()).slice(-2).join(); document.title = JSON.stringify(found);
"""


def test_albums_that_stay_the_same_are_not_sent_again(tmp_path):
    """After a heart that groovedex refuses they must come: the page has drawn it already."""
    asked, rest = [], {name: value for name, value in STATE.items() if name != "albums"} | {"job": NEW["job"], "albumsMark": "one"}

    def state(query, *_):
        asked.append("".join(urllib.parse.parse_qs(query).get("albums", [])))
        return rest if asked[-1] == "one" else rest | {"albums": STATE["albums"]}
    found = checked(tmp_path, "#album/1", STARS, {"/api/state": state, "/api/job": NEW["job"], "/api/mark": lambda *_: "Not now", "/api/album": {}, "/asked": lambda *_: asked})
    assert found == {"back": True, "stays": True, "asked": ",one"}  # All of them, then none.


IMPORTS = """
const found = {}, wait = ms => new Promise(go => setTimeout(go, ms)), until = async (what, done) => { for (let i = 0; i < 500 && !done(); i++) await wait(10); if (!done()) throw Error(what); };
const rows = name => [...document.querySelectorAll('#view .item')].filter(el => el.querySelector('b')?.textContent.startsWith(name)), flies = el => el.getAnimations().some(one => one.effect.getKeyframes()[0].transform);
await until('the rows', () => rows('Two').length); await wait(200);
let twice = false; new MutationObserver(() => { twice ||= rows('One').length !== 1; }).observe(document.querySelector('#view'), {childList: true, subtree: true});
rows('One')[0].querySelector('[data-import]').click();
found.there = rows('One')[0].closest('.section').textContent.startsWith('Importing'); found.fades = rows('One')[0].getAnimations().length > 0 && !flies(rows('One')[0]); found.room = flies(rows('Two')[0]);
await wait(800); found.once = !twice && rows('One').length === 1; found.clean = !document.querySelector('[data-gliding],.item[style]');
document.title = JSON.stringify(found); Object.defineProperty(document, 'title', {get: () => '{', set() {}}); // The task that runs would write its own.
"""


def test_an_album_goes_to_the_queue_once(tmp_path):
    job = STATE["job"] | {"waiting": [], "stuck": []}
    asked = []

    def queue(_, sent):
        asked.extend(sent["requests"])
        return {"refused": []}

    def state(*_):
        if asked:
            time.sleep(0.4)  # Until then the page has the old list of folders.
        return STATE | {"job": job | {"waiting": asked}, "looking": [], "waiting": [folder("One") | {"ready": not asked}, folder("Two", skipped=True)]}
    found = checked(tmp_path, "#inbox", IMPORTS, {"/api/state": state, "/api/queue": queue, "/api/job": lambda *_: job | {"waiting": asked}}, motion=True)
    assert found == dict.fromkeys(found, True) and len(found) == 5


QUEUE = """
const found = {}, wait = ms => new Promise(go => setTimeout(go, ms)), until = async (what, done) => { for (let i = 0; i < 500 && !done(); i++) await wait(10); if (!done()) throw Error(what); };
const row = name => [...document.querySelectorAll('#view .item')].find(el => el.querySelector('b')?.textContent === name), flies = el => el.getAnimations().some(one => one.effect.getKeyframes()[0].transform);
await until('the queue', () => row('Song C')); await wait(200);
row('Song B').querySelector('[data-stop]').click(); found.gone = !row('Song B'); found.up = flies(row('Song C')); await until('that all is there', () => !flies(row('Song C')));
// The next task starts by itself: that moves nothing under the pointer.
await fetch('/next'); let moved = false; await until('the next one', () => { moved ||= flies(row('Song C')); return !row('Song A'); }); await wait(100); found.still = !moved && !flies(row('Song C'));
document.title = JSON.stringify(found); Object.defineProperty(document, 'title', {get: () => '{', set() {}}); // The task that runs would write its own.
"""


def test_a_task_that_is_taken_out_of_the_queue(tmp_path):
    job = STATE["job"] | {"waiting": [one for one in STATE["job"]["waiting"] if one["tool"] == "download"], "stuck": []}

    def stop(_, sent):
        job["waiting"] = [one for one in job["waiting"] if one["songs"] != sent["request"]["songs"]]
        return {}

    def following(*_):
        job.update(request=job["waiting"].pop(0), number=99)
        return {}
    found = checked(tmp_path, "#inbox", QUEUE, {"/api/state": lambda *_: STATE | {"job": job, "waiting": []}, "/api/job": lambda *_: job, "/api/stop": stop, "/next": following}, motion=True)
    assert found == dict.fromkeys(found, True) and len(found) == 3


QUICKLY = """
const wait = ms => new Promise(go => setTimeout(go, ms)), row = name => [...document.querySelectorAll('#view .item')].find(el => el.querySelector('b')?.textContent.startsWith(name) && el.querySelector('PRESS'));
for (let i = 0; i < 500 && !row('Three'); i++) await wait(10);
let back = 0; new MutationObserver(() => { if (gone && row('Two')) back++; }).observe(document.querySelector('#view'), {childList: true, subtree: true}); let gone = false;
row('One').querySelector('PRESS').click(); await wait(200); row('Two').querySelector('PRESS').click(); gone = true; await wait(1300);
document.title = JSON.stringify({back, left: ['One', 'Two', 'Three'].filter(row).join()});
"""


@pytest.mark.parametrize(("address", "press"), [("#inbox", "[data-hide]"), ("#discover", "[data-hidemusic]")])
def test_a_second_row_that_is_taken_off_does_not_come_back(tmp_path, address, press):
    """The list that is read after the first one does not know about the second one."""
    left = ["One", "Two", "Three"]

    def hide(_, sent):
        time.sleep(0.25)
        left.remove(sent["id"])
        return {}

    def slowly(answer):
        def read(*_):
            now = answer([{"id": name, "title": name, "artist": "Muse", "album": "", "last": 1e9, "search": "https://www.qobuz.com/it-it/search?q=r"} for name in left])
            time.sleep(0.1)
            return now
        return read
    state = slowly(lambda rows: STATE | {"job": STATE["job"] | {"running": False, "waiting": [], "request": None, "stuck": []}, "waiting": [], "hidden": [], "looking": rows, "hiddenDownloads": []})
    music = slowly(lambda rows: {"looked": 1e9, "asked": True, "saved": [], "artists": [], "hidden": [], "releases": [one | {"kind": "Albums", "date": "2026-11-05", "artist_id": "a", "announced": False, "mark": ""} for one in rows]})
    assert checked(tmp_path, address, QUICKLY.replace("PRESS", press), {"/api/state": state, "/api/discover": music, "/api/hide-download": hide, "/api/hide-music": hide}, motion=True) == {"back": 0, "left": "Three"}


LONG_LOG = r"""
const real = setTimeout; window.setTimeout = (work, ms) => real(work, ms === 1000 ? 20 : ms); // It asks each second.
const found = {}, $ = one => document.querySelector(one), text = () => $('#lines').textContent, until = async (what, done) => { for (let i = 0; i < 400 && !done(); i++) await new Promise(go => real(go, 10)); if (!done()) throw Error(what); };
const all = (from, to) => Array.from({length: to - from}, (_, at) => `line ${from + at} of it`).join('\n'), more = to => fetch('/more', {method: 'POST', body: JSON.stringify(to)});
await until('the task', () => $('#activity [data-log]')); $('#activity [data-log]').click(); await until('the log', () => text() === all(0, 1995));
const spans = [...$('#lines').children]; await more(2030); await until('the new lines', () => text() === all(30, 2030));
found.kept = spans.at(-1).isConnected && !spans[0].isConnected; found.color = $('#lines').lastElementChild.previousElementSibling.className === 'a1 a32' && $('#lines').children[0].textContent === 'line 30';
found.end = $('#lines').scrollHeight - $('#lines').scrollTop - $('#lines').clientHeight < 2;
getSelection().selectAllChildren($('#lines').children[100]); const picked = `${getSelection()}`; await more(2060); await new Promise(go => real(go, 200)); found.picked = !!picked && `${getSelection()}` === picked && text() === all(30, 2030);
getSelection().removeAllRanges(); await more(2061); await until('the lines after it', () => text() === all(61, 2061)); await more(9000); await until('all other lines', () => text() === all(7000, 9000));
document.title = JSON.stringify(found);
"""


def test_a_long_log_drops_its_first_lines(tmp_path):
    """Only them: to draw all 2000 again takes Firefox half a second, each second."""
    end = [1995]

    def job(query, _):
        known = int(re.search(r"known=(\d+)", query)[1]) if "known" in query else 0
        first = max(end[0] - 2000, known, 0)
        return STATE["job"] | {"running": True, "number": 7, "title": "check", "waiting": [], "request": None, "first": first, "lines": [f"\x1b[1;32mline {at}\x1b[0m of it" for at in range(first, end[0])]}

    def more(_, to):
        end[0] = to
        return {}
    found = checked(tmp_path, "#library", LONG_LOG, {"/api/state": lambda *_: STATE | {"job": job("", None)}, "/api/job": job, "/more": more}, motion=True)
    assert found and all(found.values()), found
