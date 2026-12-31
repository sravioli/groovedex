"""The player and the lyrics in a real browser: what plays next, what lies where, and what stays in view."""

import io
import wave

from page_browser import checked, tour
from page_scenes import SCENES, SERVERS
from test_accessibility import STATE, album, song
from test_redraw import pytestmark  # noqa: F401

IDLE = STATE["job"] | {"running": False, "waiting": [], "request": None, "stuck": [], "title": ""}
NAMES = ("Uno", "Two", "Three", "Four", "Five")


def sound(seconds: float) -> bytes:
    file = io.BytesIO()
    with wave.open(file, "wb") as out:
        out.setparams((1, 1, 8000, 0, "NONE", ""))
        out.writeframes(b"\x80" * int(8000 * seconds))
    return file.getvalue()


START = """
const found = {}, $ = one => document.querySelector(one), audio = $('#audio'), until = async (what, done) => { for (let i = 0; i < 1500 && !done(); i++) await new Promise(go => setTimeout(go, 10)); if (!done()) throw Error(what); };
const told = [], names = [], now = () => $('#player-song').textContent, notice = () => $('#notice').matches(':popover-open') ? $('#notice .telling:last-child span').textContent : '';
new MutationObserver(() => { if ($('#alarm').textContent) told.push($('#alarm').textContent); }).observe($('#alarm'), {childList: true}); audio.addEventListener('playing', () => names.push(now()));
await until('the album', () => $('#view [data-at]'));
"""
PLAYS_ON = START + """
$('#view [data-at="0"]').click(); await until('the song after the broken one', () => names.at(-1) === 'Three'); await until('the message', () => notice());
found.next = names.join() === 'Uno,Three' && told.length === 1 && notice().includes('“Two” cannot be played');
$('#player-before').click(); await until('the song before the broken one', () => names.at(-1) === 'Uno'); await until('the end of that', () => names.at(-1) === 'Three'); found.known = told.length === 1;
$('[data-closeplayer]').click(); $('#view [data-at="2"]').click(); await until('that it plays', () => names.length === 5); $('#player-before').click(); await until('past the broken one', () => names.at(-1) === 'Uno'); found.back = names.length === 6;

// The last song: the player and the lyrics stay, and it can be played again.
$('#view [data-at="4"]').click(); await until('the last one', () => names.at(-1) === 'Five'); $('#player-lyrics').click(); await until('the lyrics', () => $('#lyrics .timed'));
await until('the end', () => audio.paused && !audio.currentTime); found.stays = !$('#player').hidden && !$('#lyrics').hidden && now() === 'Five' && $('#player-toggle').ariaLabel === 'Play' && !document.body.hasAttribute('data-playing');
const before = names.length; $('#player-toggle').click(); await until('that it plays again', () => names.length > before); found.again = names.at(-1) === 'Five';
await until('the end again', () => audio.paused && !audio.currentTime); $('#player-lyrics').click(); $('#view [data-playalbum]:not([data-at])').click(); found.closed = $('#player').hidden; // The button of the album says "Stop" as long as the player is there.
$('#view [data-playalbum]:not([data-at])').click(); found.anew = !$('#player').hidden && now() === 'Uno';
document.title = JSON.stringify(found);
"""


def test_a_broken_song_is_skipped_and_the_player_stays_at_the_end(tmp_path):
    songs = album(1, "Showbiz", songs=[song(name, at) for at, name in enumerate(NAMES, 1)], holes=[])
    parts = {"id=11": sound(0.5), "id=12": "The file is gone", "id=13": sound(60), "id=14": sound(60), "id=15": sound(1.5)}
    found = checked(tmp_path, "#album/1", PLAYS_ON, {"/api/state": STATE | {"job": IDLE, "albums": [songs], "suspects": []}, "/api/job": IDLE, "/audio": lambda query, _: parts[query],
                                                     "/api/lyrics": {"lines": [{"at": 0, "parts": [[0, "First"]]}], "language": ""}}, motion=True)
    assert found and all(found.values()), found


ALL_BROKEN = START + """
$('#view [data-at="0"]').click(); await until('the end', () => $('#player').hidden && notice()); found.one = told.length === 1 && notice().includes('files are gone'); found.none = !names.length;
fetch = async () => { throw Error(); }; $('#view [data-at="0"]').click(); await until('the page without groovedex', () => $('#view').textContent.includes('groovedex is not running')); await until('no player', () => $('#player').hidden); found.gone = told.length === 2 && told[1] === 'groovedex is not running';
document.title = JSON.stringify(found);
"""


def test_a_thousand_broken_songs_are_one_message(tmp_path):
    asked = set()
    songs = album(1, "Showbiz", songs=[song(f"Song {at}", at) for at in range(1, 1001)], holes=[])
    found = checked(tmp_path, "#album/1", ALL_BROKEN.replace("fetch = async () => { throw Error(); };", "const real = fetch; fetch = async (path, ...more) => { if (path === '/over') return real(path, ...more); throw Error(); };"),
                    {"/api/state": STATE | {"job": IDLE, "albums": [songs], "suspects": []}, "/api/job": IDLE, "/audio": lambda query, _: asked.add(query) or "The file is gone"}, motion=True)
    assert found and all(found.values()), found
    assert len(asked) == 5


# Nothing in the player lies on another part, or runs out of the window.
LAID_OUT = r"""
const found = {}, see = () => js(`await new Promise(go => requestAnimationFrame(() => requestAnimationFrame(go)));
  const parts = [...document.querySelectorAll('#player :is(button,input,.art,#player-song,.whose,#player-which,#player-about,.time span)')].filter(el => el.checkVisibility()), box = el => el.getBoundingClientRect(), name = el => el.id || el.ariaLabel || el.className;
  const wrong = []; for (const [at, a] of parts.entries()) { const one = box(a); if (one.left < 0 || one.right > innerWidth || one.bottom > innerHeight) wrong.push(name(a) + ' is out'); for (const b of parts.slice(at + 1)) { const two = box(b); if (!a.contains(b) && !b.contains(a) && Math.min(one.right, two.right) - Math.max(one.left, two.left) > 1 && Math.min(one.bottom, two.bottom) - Math.max(one.top, two.top) > 6.5) wrong.push(name(a) + ' on ' + name(b)); } }
  const which = ['player-which', 'player-about'].map(id => document.getElementById(id)).filter(el => el.checkVisibility() && el.scrollWidth <= el.clientWidth + 1).map(el => el.textContent).join(); return [wrong.join(), which, Math.round(box(document.getElementById('player')).height), document.getElementById('player-loud').checkVisibility()];`);
for (let width = 768; width <= 1488; width += 48) { await look(width, 'light'); found[width] = await see(); }
await js("document.getElementById('player-switch').click();"); found.switched = {};
for (const width of [768, 1100, 1104]) { await look(width, 'light'); found.switched[width] = await see(); }
await look(390, 'light', {touch: true, height: 844}); found.phone = await see(); found.bottom = await js("const nav = document.getElementById('nav').getBoundingClientRect(), player = document.getElementById('player').getBoundingClientRect(); return player.bottom === nav.top && nav.bottom === innerHeight;");
await js("document.getElementById('player-switch').click();"); found.back = await see();
found.name = await js("const a = document.getElementById('player-song'), lines = Math.round(a.clientHeight / 20); a.dispatchEvent(new Event('pointerenter')); return [lines, a.title];");
return found;
"""


def test_nothing_in_the_player_lies_on_another_part():
    found, wrong = tour({name: SCENES[name] for name in ("player", "long player", "comparing")}, SERVERS, LAID_OUT)
    assert not wrong, wrong
    for scene, seen in found.items():
        for width in range(768, 1489, 48):
            part, _, _, button = seen[str(width)]
            assert not part, (scene, width, part)
            assert button == (width <= 1100), (scene, width)  # The volume is behind its button.
        assert not seen["phone"][0] and not seen["back"][0] and seen["bottom"], (scene, seen["phone"])
        assert seen["phone"][2] < 180, scene
    compared = found["comparing"]
    assert {compared[str(width)][1] for width in range(768, 1489, 48)} == {"Old file · MP3"}
    assert {one[1] for one in compared["switched"].values()} == {"Present file · 24/96"} == {compared["phone"][1]} and compared["back"][1] == "Old file · MP3"
    assert found["player"]["phone"][1] == ""  # A phone has no room for the quality.
    assert found["player"]["name"] == [1, ""] and found["long player"]["name"] == [2, "A Song With a Title That Goes On for Much Longer Than Anybody Would Expect (Live, 1974)"]


# `--bar` and the others go down only to what page.css names.
ROOM = """
const all = [];
for (const [width, bar] of [[1440, '77px'], [390, '55px']]) { await look(width, 'light'); all.push(await js(`
  const root = document.documentElement, of = (el, name) => getComputedStyle(el).getPropertyValue(name); root.style.setProperty(${width} === 390 ? '--below' : '--bar', '${bar}');
  const used = [...document.querySelectorAll('#side,#player,#volume,#lyrics,#notice,main,.save')], main = document.querySelector('main');
  return [of(root, '--low'), used.filter(el => of(el, '--low') !== of(root, '--low') || of(el, '--bar') !== of(root, '--bar')).map(el => el.id || el.className), [...document.querySelectorAll('.save')].filter(el => of(el, '--pad') !== of(main, '--pad') || of(el, '--room') !== of(main, '--room')).length, document.querySelectorAll('.save').length];`)); }
return all;
"""


def test_the_height_of_the_player_reaches_all_that_use_it():
    found, wrong = tour({name: SCENES[name] for name in ("player", "unsaved", "setup")}, SERVERS, ROOM)
    assert not wrong, wrong
    for scene, seen in found.items():
        assert seen == [["77px", [], 0, int(scene != "player")], ["55px", [], 0, int(scene != "player")]], scene


VOLUME = r"""
const found = {}, press = async (key, code = key) => { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', {type, key, code, windowsVirtualKeyCode: {Tab: 9, Escape: 27, Enter: 13}[key], ...key === 'Enter' && type === 'keyDown' ? {text: '\r'} : {}}); };
await look(850, 'light'); await js("document.getElementById('player-lyrics').click(); document.getElementById('player-loud').focus();"); await press('Enter');
found.open = await js("await until(() => document.querySelector('#volume:popover-open')); const box = document.getElementById('volume').getBoundingClientRect(), bar = document.getElementById('player').getBoundingClientRect(); return box.bottom < bar.top && box.right <= innerWidth && document.getElementById('player-loud').getBoundingClientRect().left > box.left;");
await press('Tab'); await press('Tab'); found.reached = await js("return document.activeElement.id;");
await press('Escape'); found.closed = await js("await until(() => !document.querySelector('#volume:popover-open')); return [document.activeElement.id, document.getElementById('lyrics').hidden];");
await js("const field = document.getElementById('player-volume'); field.value = 30; field.dispatchEvent(new Event('input', {bubbles: true}));");
// The old page may still answer after the order to reload, and a question that it had is lost.
const again = async () => { await js("window.old = true;"); await send('Page.reload'); for (let i = 0; i < 200 && !await js("return !window.old && document.readyState === 'complete';").catch(() => false); i++) await wait(50); return js("await until(() => document.querySelector('#view h1')); return [document.getElementById('audio').volume, document.getElementById('player-volume').value];"); };
found.kept = await again(); found.odd = [];
for (const value of ['abc', '1.5', '-1', '', ' ']) { await js(`localStorage.setItem('volume', ${JSON.stringify(value)});`); found.odd.push((await again())[0]); }
await js("localStorage.removeItem('volume');");
return found;
"""


def test_the_volume_opens_over_its_button_and_is_remembered():
    found, wrong = tour({"player": SCENES["player"]}, SERVERS, VOLUME)
    assert not wrong, wrong
    assert found["player"] == {"open": True, "reached": "player-volume", "closed": ["player-loud", False], "kept": [0.3, "30"], "odd": [1, 1, 1, 1, 1]}  # Escape closes the volume alone, and not the lyrics.


# The song stands where `go` puts it: `seeked` is what a real one says. `seen`: the line that is sung is in view, below the bar.
FOLLOW = r"""
const found = {}, HELP = `const $ = one => document.querySelector(one), panel = $('#lyrics'), audio = $('#audio'), go = at => { audio.currentTime = at; audio.dispatchEvent(new Event('seeked')); }, line = () => $('#lyrics [aria-current]').getBoundingClientRect(), bar = () => $('#lyrics .above').getBoundingClientRect(),
  seen = () => line().top >= bar().bottom - 1 && line().bottom <= panel.getBoundingClientRect().bottom, offered = () => !!$('[data-backtoline]')?.checkVisibility(), top = () => Math.round(panel.scrollTop),
  still = async () => { for (let same = 0, was = -1; same < 10; was = panel.scrollTop) { await new Promise(go => requestAnimationFrame(go)); same = panel.scrollTop === was ? same + 1 : 0; } };`; // The keys and the wheel glide on for a while.
const run = code => js(HELP + code), wheel = async deltaY => { await send('Input.dispatchMouseEvent', {type: 'mouseWheel', x: 700, y: 400, deltaX: 0, deltaY}); };
const press = async (key, code = key) => { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', {type, key, code, windowsVirtualKeyCode: {Tab: 9, Enter: 13, PageDown: 34}[key], ...key === 'Enter' && type === 'keyDown' ? {text: '\r'} : {}}); };
await look(1440, 'light');
found.follows = await run("const all = []; for (const at of [0, 30, 62, 90, 10]) { go(at); await until(seen); all.push(offered()); } go(62); return all.some(one => one);");
// The bar has a ground of its own, and no line shows through it.
found.bar = await run("const box = bar(), color = getComputedStyle($('#lyrics .above')).backgroundColor, lines = [...panel.querySelectorAll('[data-line]')].filter(one => { const at = one.getBoundingClientRect(); return at.bottom > box.top && at.top < box.bottom; }); return lines.length > 0 && !/, 0\\)|\\//.test(color) && lines.every(one => { const at = one.getBoundingClientRect(); return !one.contains(document.elementFromPoint(at.left + 20, Math.min(at.bottom, box.bottom) - 2)); });");
// The person scrolls: with the wheel, the keys, the scrollbar. The lyrics stay there until the button is pressed.
await wheel(700); found.wheel = await run("await until(offered); await still(); const at = top(); go(66); go(90); go(94); const same = top() === at; go(62); return same && offered();");
await run("window.place = top(); $('[data-translate]').focus({preventScroll: true});"); await press('Tab'); found.reached = await run("await new Promise(go => requestAnimationFrame(() => requestAnimationFrame(go))); return document.activeElement === $('[data-backtoline]') && top() === window.place;");
await press('Enter'); found.back = await run("await until(seen); const focus = document.activeElement === $('#lyrics [aria-current]'), gone = !offered(); go(100); await until(seen); return focus && gone && !offered();");
await run("panel.focus({preventScroll: true}); go(20);"); await press('PageDown'); await press('PageDown'); found.keys = await run("await until(offered); await still(); $('[data-backtoline]').click(); await until(seen); return !offered();");
const {x, y} = await run("const box = panel.getBoundingClientRect(); return {x: box.right - 12, y: box.top + 300};");
await send('Input.dispatchMouseEvent', {type: 'mousePressed', x, y, button: 'left', clickCount: 1}); await run("panel.scrollTop += 900;"); await send('Input.dispatchMouseEvent', {type: 'mouseReleased', x, y, button: 'left', clickCount: 1}); found.scrollbar = await run("await until(offered); const at = top(); go(24); return top() === at;");
// A line that is pressed is the one that is sung, and the lyrics follow again. A press beside the lines is no scrolling.
found.line = await run("const one = $('#lyrics [data-line=\"120\"]'); one.click(); const at = audio.currentTime; go(at); await until(seen); await still(); return at === 120 && !offered();");
await send('Input.dispatchMouseEvent', {type: 'mousePressed', x, y, button: 'left', clickCount: 1}); await send('Input.dispatchMouseEvent', {type: 'mouseReleased', x, y, button: 'left', clickCount: 1}); found.beside = await run("go(20); await until(seen); return !offered();");
// Another size: the line comes into view again, unless the person scrolled away.
await run("go(100); await until(seen);"); found.turned = [];
for (const [width, height] of [[390, 844], [844, 390], [390, 844], [1440, 1000]]) { await look(width, 'light', {height, touch: height === 844}); found.turned.push(await run(`await until(() => innerWidth === ${width}); await until(seen); return !offered();`)); }
await wheel(-900); await run("await until(offered); await still();"); await look(850, 'light'); found.away = await run("await until(() => innerWidth === 850); await new Promise(go => requestAnimationFrame(() => requestAnimationFrame(go))); return offered() && !seen();");
// Its own way there, with movement, is not the person's.
await look(1440, 'light', {'prefers-reduced-motion': 'no-preference'}); found.moving = await run("await until(() => innerWidth === 1440); $('[data-backtoline]').click(); for (const at of [0, 150, 40, 100]) { go(at); await new Promise(go => requestAnimationFrame(go)); } await until(seen); return !offered();");
return found;
"""


def test_the_lyrics_follow_the_song_and_stay_where_the_person_scrolled():
    found, wrong = tour({"long lyrics": SCENES["long lyrics"]}, SERVERS, FOLLOW)
    assert not wrong, wrong
    found = found["long lyrics"]
    assert found.pop("follows") is False and found.pop("turned") == [True] * 4 and all(found.values()), found


MIDDLE = r"""
const found = {}, place = () => js("const area = document.getElementById('lyrics').getBoundingClientRect(), box = document.querySelector('#lyrics .verses').getBoundingClientRect(); return [Math.round(box.left - area.left), Math.round(area.right - box.right)];");
for (const width of [2200, 850, 390]) { await look(width, 'light'); await wait(50); found[width] = await place(); }
found.again = await js("const b = document.querySelector('[data-lyricsagain]'); if (!b) return null; b.focus(); b.click(); await until(() => document.activeElement !== b && document.activeElement.matches('[data-lyricsagain]')); return document.getElementById('live').textContent;");
found.link = await js("const a = document.querySelector('#lyrics a'); if (!a) return null; a.click(); await until(() => document.activeElement.closest('[data-tool=lyrics]')); return document.getElementById('lyrics').hidden;");
found.offered = await js("return !!document.querySelector('[data-backtoline]');");
return found;
"""


def test_the_lyrics_and_their_messages_stand_in_the_middle():
    found, wrong = tour({name: SCENES[name] for name in ("long lyrics", "no lyrics", "lyrics not read")}, SERVERS, MIDDLE)
    assert not wrong, wrong
    for name, seen in found.items():
        assert abs(seen["2200"][0] - seen["2200"][1]) <= 1 and seen["2200"][0] > 300 and seen["850"][0] == 48 and seen["390"][0] == 16, (name, seen)
    assert found["lyrics not read"]["again"] == "The lyrics cannot be read: The file is gone" and found["no lyrics"]["link"] is True
    assert [found[name]["offered"] for name in ("long lyrics", "no lyrics", "lyrics not read")] == [True, False, False]
