"""What is around the page, in a real browser: messages, the box of the task, the menu, and what is shown instead of a page."""

import json
import re

import page_scenes as scenes
import pytest
from page_browser import checked, tour
from page_scenes import ANSWERS, IDLE, LOST, RUNNING, STATE
from test_dialogs import END
from test_dialogs import START as FIRST
from test_redraw import pytestmark  # noqa: F401

from groovedex import ui

START = """
const {fail, say} = await import('/page.js'), shown = () => $('#notice').matches(':popover-open'), texts = () => shown() ? all('#notice .telling span:not(.sr-only)').map(one => one.textContent) : [], key = (key, on = document.activeElement) => on.dispatchEvent(new KeyboardEvent('keydown', {key, bubbles: true, cancelable: true}));
const alarms = [], lives = []; for (const [id, list] of [['#alarm', alarms], ['#live', lives]]) new MutationObserver(() => { if ($(id).textContent) list.push($(id).textContent); }).observe($(id), {childList: true});
const quiet = async () => { for (let i = 0; i < 6; i++) await new Promise(go => setTimeout(go, 0)); }, title = () => document.title;
"""


def around(tmp_path, address, checks, job=IDLE, **answers):
    now = job if callable(job) else lambda *_: job
    found = checked(tmp_path, address, FIRST + START + checks + END, ANSWERS | {"/api/state": lambda *_: STATE | {"job": now()}, "/api/job": now} | {path.replace("_", "/"): answer for path, answer in answers.items()}, motion=True)  # In the virtual time a dialog may never say that it closed.
    assert found and all(found.values()), found


def test_messages_stay_until_they_are_read(tmp_path):
    around(tmp_path, "#library", """
await until('the page', () => $('.tile')); const undone = [];
say('One'); say('Two'); await quiet(); found.short = texts().join() === 'Two' && !$('#notice button');
fail('Bad'); await quiet(); say('Gone A', () => undone.push('A')); say('Gone A', () => undone.push('A2')); say('Saved'); found.stack = texts().join() === 'Saved,Gone A,Gone A,Bad'; fail('Bad'); await quiet(); found.once = texts().join() === 'Saved,Bad,Gone A,Gone A';
all('[data-undo]')[0].click(); found.own = undone.join() === 'A2' && texts().join() === 'Saved,Bad,Gone A';
// The fourth takes the place of the oldest "Undo". Errors wait for their turn.
fail('Worse'); await quiet(); fail('Worst'); await quiet(); found.fourth = texts().join() === 'Saved,Worst,Worse,Bad' && !$('#notice p'); fail('Last'); await quiet(); found.waits = texts().join() === 'Saved,Last,Worst,Worse' && $('#notice p').textContent === '1 earlier error. Close one of these to see it.';
all('[data-hush]')[0].click(); found.returns = texts().join() === 'Saved,Worst,Worse,Bad' && !$('#notice p');
for (let i = 0; i < 2 && texts().includes('Saved'); i++) await until('that the short one goes', () => !texts().includes('Saved')).catch(() => {}); found.stays = texts().join() === 'Worst,Worse,Bad';
// The focus goes on to the next message, and then to the page.
all('[data-hush]')[0].focus(); all('[data-hush]')[0].click(); found.next = document.activeElement === all('[data-hush]')[0] && texts().join() === 'Worse,Bad'; all('[data-hush]')[1].click(); all('[data-hush]')[0].click(); found.page = !shown() && document.activeElement === $('#view h1');
found.told = alarms.join() === 'Bad,Bad,Worse,Worst,Last';
""")


def test_escape_closes_the_newest_message(tmp_path):
    around(tmp_path, "#album/1", """
await until('the album', () => $('#view [data-edit]')); fail('A'); fail('B'); key('Escape'); found.newest = texts().join() === 'A';
press('#view [data-edit]'); await until('the dialog', () => $('#edit').open); key('Escape'); found.dialog = texts().join() === 'A'; $('#edit').close(); await until('that it closes', () => !$('#edit').open);
const menu = $('#view .menu'); menu.open = true; menu.querySelector('summary').focus(); key('Escape'); found.menu = !menu.open && texts().join() === 'A';
press('#view [data-playalbum]'); await until('the player', () => !$('#player').hidden); press('#player-lyrics'); await until('the lyrics', () => !$('#lyrics').hidden); key('Escape', $('#lyrics')); found.lyrics = $('#lyrics').hidden && texts().join() === 'A';
$('#volume').showPopover(); key('Escape'); found.volume = texts().join() === 'A'; $('#volume').hidePopover();
$('#nav a').focus(); key('Escape'); found.last = !shown() && document.activeElement === $('#nav a');
""")


def test_groovedex_stops_and_comes_back(tmp_path):
    around(tmp_path, "#settings", """
await until('the page and all its answers', () => $('#set-old') && ['state', 'recent', 'downloads'].every(one => performance.getEntriesByType('resource').some(({name}) => name.includes('/api/' + one)))); await quiet(); type('#set-old', '/x'); scrollTo(0, 200); const field = $('#set-old'), before = title(), top = scrollY, real = fetch, wake = () => dispatchEvent(new Event('focus'));
window.fetch = async () => { throw Error(); }; wake(); await until('that it is away', () => $('#view h2').textContent === 'groovedex is not running'); wake(); wake(); await quiet();
found.once = alarms.join() === 'groovedex is not running' && !shown(); found.title = title() === 'groovedex is not running'; found.focus = document.activeElement === $('#view h1'); found.hidden = !field.checkVisibility();
press('[data-refresh]'); await until('an answer', () => texts().length); found.answer = texts().join() === 'groovedex is still not running' && document.activeElement === $('[data-refresh]'); press('[data-refresh]'); await quiet(); found.again = texts().length === 1;
window.fetch = real; press('[data-refresh]'); await until('that it is back', () => field.checkVisibility()); await until('the message', () => lives.includes('groovedex is back')); await quiet();
found.same = document.activeElement === field && field.value === '/x' && Math.abs(scrollY - top) < 2; found.back = title() === before && texts().join() === 'groovedex is back' && lives.filter(one => one === 'groovedex is back').length === 1;
""")


def test_an_error_of_the_task_is_told_once(tmp_path):
    asked = []

    def job(*_):
        asked.append(1)
        return "It is broken" if len(asked) > 2 else RUNNING
    around(tmp_path, "#library", """
await until('the error', () => texts().length); $('[data-hush]').click(); const {length} = await (await fetch('/asked')).json(); let more = length; while (more < length + 2) { await new Promise(go => setTimeout(go, 200)); more = (await (await fetch('/asked')).json()).length; }
found.once = alarms.join() === 'groovedex does not answer: It is broken' && !shown();
""", RUNNING, _api_job=job, _asked=lambda *_: asked)


def test_a_library_that_cannot_be_read(tmp_path):
    asked = []

    def state(*_):
        asked.append(1)
        return "The disk is gone" if len(asked) < 5 else STATE
    around(tmp_path, "#library", """
await until('the error', () => $('#view h2')?.textContent === 'The library cannot be read'); await quiet(); found.menu = all('#nav a').length === 5 && title() === 'groovedex';
press('[data-refresh]'); await until('an answer', () => texts().length); found.answer = texts().join() === 'The library still cannot be read: The disk is gone'; found.told = $('#alarm').textContent.endsWith('The disk is gone');
await until('the library', () => { if (!$('.tile')) $('[data-refresh]:not([aria-disabled=true])')?.click(); return $('.tile'); }); await until('that it is told', () => texts().join() === 'The library can be read again'); found.title = title() === 'Library · groovedex';
""", _api_state=state)


@pytest.mark.parametrize("address", ["#album/100%", "#nothing", "#toString"])
def test_an_address_that_leads_nowhere(tmp_path, address):
    around(tmp_path, address, """
await until('the library', () => $('.tile')); found.first = texts().join() === 'This page does not exist' && location.hash === '#library'; $('[data-hush]').click();
for (const wrong of ['#nothing', '#album/%']) { location.hash = '#inbox'; await until('the Inbox', () => $('#view h1').textContent === 'Inbox'); location.hash = wrong; await until('the library', () => $('#view h1').textContent === 'Library'); found[wrong] = texts().join() === 'This page does not exist' && location.hash === '#library'; if (!found[wrong]) throw Error(`${wrong}: ${location.hash} ${texts()}`); $('[data-hush]').click(); }
location.hash = '#album/99'; await until('no album', () => $('#view h1').textContent !== 'Library'); found.album = !shown();
""")


def test_the_present_section_goes_to_its_top(tmp_path):
    around(tmp_path, "#inbox", """
await until('the page', () => $('#find-inbox')); document.documentElement.style.overflowAnchor = 'none'; document.body.style.minHeight = '5000px'; // Else the scene itself scrolls.
for (const section of ['inbox', 'settings', 'library', 'discover', 'playlists']) {
  const link = $(`#nav [href="#${section}"]`); if (!link) throw Error(section); link.click(); await until(section, () => $(`#nav [href="#${section}"]`).ariaCurrent === 'page' && $('#view h1'));
  scrollTo(0, 900); await until('that it scrolls', () => scrollY === 900); $(`#nav [href="#${section}"]`).click(); await until('the top of ' + section, () => scrollY === 0); found[section] = document.activeElement === $('#view h1') && location.hash === '#' + section;
}
""")


def test_no_id_is_an_address():
    ids = set(re.findall(r'\bid="([\w-]+)"', "".join(path.read_text() for path in ui.PAGE.glob("*.*") if path.suffix in (".js", ".html"))))
    assert "find-inbox" in ids | set(re.findall(r"finder\('([\w-]+)'", (ui.PAGE / "inbox.js").read_text())) and not ids & {"library", "inbox", "discover", "playlists", "settings", "album", "match", "rematch", "setup"}
    assert not re.search(r"finder\('(library|inbox|discover|playlists|settings)'", "".join(path.read_text() for path in ui.PAGE.glob("*.js")))


def test_a_closed_task_stays_closed(tmp_path):
    done = [IDLE | {"title": "lyrics", "number": 5}]

    def start(*_):
        done[0] = RUNNING | {"number": 6}
        return {}

    def end(*_):
        done[0] = IDLE | {"title": "check", "number": 6}
        return {}
    around(tmp_path, "#library", """
await until('the page', () => $('.tile'));
if (!sessionStorage.found) { await quiet(); found.old = !lives.length && title() === 'Library · groovedex'; press('#activity [data-done]'); found.closed = $('#activity').hidden;
sessionStorage.found = JSON.stringify(found); location.reload(); await new Promise(() => {}); }
Object.assign(found, JSON.parse(sessionStorage.found)); await quiet(); found.reload = $('#activity').hidden && !lives.length;
await fetch('/start'); dispatchEvent(new Event('focus')); await until('the next one', () => $('#activity [data-stop]')); await fetch('/end'); await until('its end', () => $('#activity [data-done]')); found.next = lives.join() === 'Checking the library: started,Checking the library: Finished';
""", lambda *_: done[0], _start=start, _end=end)


def test_the_title_says_how_far_a_task_is(tmp_path):
    now = [RUNNING]

    def change(query, _):
        now[0] = {"more": RUNNING | {"done": 200}, "none": RUNNING | {"done": 0, "total": 0}, "end": IDLE | {"title": "check", "failed": True, "problems": {"no cover": [{"path": "A/B/1.flac", "text": ""}, {"path": "A/B/2.flac", "text": ""}]}}}[query]
        return {}
    around(tmp_path, "#inbox", """
Document.prototype.hasFocus = () => false; await until('the task', () => title() === '120 of 300 · Checking the library · Inbox · groovedex'); const bar = () => $('#activity .progress'); found.bar = bar().ariaHidden === 'true' && $('#activity .progress span').style.width === '40%';
await fetch('/change?more'); await until('more', () => title().startsWith('200 of 300')); await quiet(); found.silent = !lives.length;
await fetch('/change?none'); await until('no end', () => title() === 'Checking the library… · Inbox · groovedex'); found.none = !bar();
await fetch('/change?end'); await until('the end', () => title() === '2 problems · Checking the library · Inbox · groovedex'); dispatchEvent(new Event('focus')); found.seen = title() === 'Inbox · groovedex';
""", lambda *_: now[0], _change=change)


def test_stopping_is_told_once(tmp_path):
    now = [RUNNING]

    def stop(*_):
        now[0] = RUNNING | {"stopping": True}
        return {}
    around(tmp_path, "#library", """
await until('the task', () => $('#activity [data-stop]')); await quiet(); press('#activity [data-stop]'); await until('that it stops', () => $('#activity .queue').textContent === 'Stopping'); const asks = performance.now(); await until('some more answers', () => performance.now() - asks > 3500);
found.once = lives.filter(one => one === 'Checking the library: stopping').length === 1 && lives.at(-1) === 'Checking the library: stopping';
""", lambda *_: now[0], _api_stop=stop)


def test_each_failure_is_with_its_own_task(tmp_path):
    now = [RUNNING | {"title": "Import", "failures": LOST[1:2]}]

    def change(query, _):
        now[0] = {"one": IDLE | {"title": "lyrics", "failed": True, "failures": LOST[1:2]}, "three": IDLE | {"number": 9, "title": "lyrics", "failed": True, "failures": LOST}}[query]
        return {}
    around(tmp_path, "#library", """
await until('the task', () => $('#activity .queue')?.textContent.includes('1 failed')); await fetch('/change?one');
await until('the end', () => $('#activity [data-done]')); found.one = $('#activity .what').textContent.trim() === 'Making the copy for the phone' && $('#activity .queue').textContent.includes('/run/media'); found.said = lives.at(-1).startsWith('Making the copy for the phone: The folder /run/media');
await fetch('/change?three'); dispatchEvent(new Event('focus')); await until('three', () => $('#activity .queue').textContent === '3 tasks failed'); press('[data-problems]'); await until('the dialog', () => $('#problems').open);
const lines = all('#problems li').map(one => one.textContent); found.all = lines.length === 3 && lines[0].endsWith('/in/One is not there') && lines[1].includes('/run/media') && lines[2] === 'Searching Soulseek, Song A: The log says why.';
""", lambda *_: now[0], _change=change)


def test_the_icon_of_the_tab(tmp_path):
    around(tmp_path, "#library", """
const icon = new Image(), link = $('link[rel=icon]').href; icon.src = link; await icon.decode(); found.icon = icon.naturalWidth > 0 && link.startsWith(location.origin);
""")


# At several sizes: what lies where, and what can be pressed.
LAID = r"""
const found = {}, see = () => js(`await wait(150); const box = one => { const el = typeof one === 'string' ? document.querySelector(one) : one; return el?.checkVisibility() ? el.getBoundingClientRect() : null; };
  const on = (a, b) => a && b && Math.min(a.right, b.right) - Math.max(a.left, b.left) > .5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > .5, out = b => b && (b.bottom > innerHeight + 1 || b.right > innerWidth + 1 || b.top < 0 || b.left < 0), wrong = [];
  const notice = box('#notice'), stop = box('#activity [data-stop]');
  if (document.documentElement.scrollWidth > innerWidth) wrong.push('wide');
  for (const one of ['#activity', '#activity [data-stop]', '#player', '.save']) if (on(notice, box(one))) wrong.push('a message on ' + one);
  if (out(notice)) wrong.push('a message is out');
  if (${tall ? 'false' : 'true'} && out(stop)) wrong.push('Stop is out');
  if (stop && !/^Stop/.test(document.querySelector('#activity [data-stop]').innerText.trim())) wrong.push('no word');
  if (innerWidth < 768) { const small = document.querySelector('#nav [href="#inbox"] small'); if (!box(small) || !/^\\d+$/.test(small.textContent)) wrong.push('no count'); }
  for (const row of document.querySelectorAll('#notice .telling')) { const all = [...row.querySelectorAll('button')].map(box); if (all.length > 1 && all.some(one => one.top !== all[0].top)) wrong.push('buttons'); }
  // Whatever gets the focus is not below a message.
  for (const el of document.querySelectorAll('#view :is(a,button,input,summary,select)')) { if (!el.checkVisibility()) continue; document.activeElement?.blur(); el.focus(); const here = box(el); if (notice && on(here, notice) && here.bottom > notice.top + 1 && here.height < 200) { wrong.push('hidden: ' + (el.innerText || el.id).slice(0, 20)); break; } }
  return wrong;`);
let tall = false;
for (const [width, height] of [[390, 844], [844, 390], [850, 900], [1440, 500], [1440, 900]]) { await look(width, 'light', {touch: width < 850, height}); const wrong = await see(); if (wrong.length) found[width] = wrong; }
await look(390, 'light', {touch: true, height: 844}); await js("document.documentElement.style.fontSize = '200%'"); tall = true; const wrong = await see(); if (wrong.length) found.large = wrong;
return found;
"""


def test_nothing_covers_what_is_used():
    names = [*scenes.JOBS, "messages", "messages and player", "messages and a task", "more errors", "message and unsaved", "long album", "full inbox"]
    some = {name: scenes.SCENES[name] for name in names}
    found, wrong = tour(some, {server: scenes.SERVERS[server] for server in {one[0] for one in some.values()}}, LAID)
    assert not wrong and found == {name: {} for name in names}, json.dumps(found, indent=1)


def test_what_is_told_by_a_press_on_the_text_of_the_task():
    log = """await look(390, 'light', {touch: true, height: 844}); return js(`await wait(150); const {left, top} = document.querySelector('#activity .what').getBoundingClientRect(), el = document.elementFromPoint(left + 40, top + 8).closest('button'), stop = document.querySelector('#activity [data-stop]').getBoundingClientRect();
        const same = document.elementFromPoint(stop.left + 10, stop.top + 10).closest('button').innerText.trim(); el.focus(); const focused = document.activeElement === el; el.click(); return [el.innerText.trim() || el.textContent.trim(), focused, same, document.getElementById('log').open];`);"""
    found, wrong = tour({"task": scenes.SCENES["task"]}, {"task": scenes.SERVERS["task"]}, log)
    assert not wrong and found == {"task": ["Show log", True, "Stop", True]}


def test_while_the_library_loads():
    visit = "return js(`return [document.title, document.querySelectorAll('#nav a').length, document.querySelector('#nav [aria-current]').textContent, document.querySelector('#view h1').textContent, !!document.querySelector('.tile, .grid'), !!document.querySelector('.top .art')];`);"
    some = {name: scenes.SCENES[name] for name in ("loading", "loading album", "loading section")}
    found, wrong = tour(some, {"idle": ANSWERS}, visit)
    assert not wrong and {name: one[:4] for name, one in found.items()} == {
        "loading": ["Library · groovedex", 5, "Library", "Library"], "loading album": ["Album · groovedex", 5, "Library", "Album"], "loading section": ["Playlists · groovedex", 5, "Playlists", "Playlists"]}
    assert found["loading album"][5] and not found["loading"][5]


def test_the_lyrics_can_be_closed_with_large_text():
    visit = """const found = []; for (const size of ['', '200%']) { await look(390, 'light', {touch: true, height: 600}); found.push(await js(`document.documentElement.style.fontSize = '${size}'; await wait(200); const one = document.querySelector('#lyrics [data-lyrics]'), seen = one.checkVisibility(); if (seen) { one.click(); await wait(200); } return [seen, document.getElementById('lyrics').hidden];`)); } return found;"""
    found, wrong = tour({"lyrics": scenes.SCENES["lyrics"]}, {"idle": ANSWERS}, visit)
    assert not wrong and found == {"lyrics": [[False, False], [True, True]]}
