"""The dialogs in a real browser: what stays in view, what was typed, and where an error is said."""

from threading import Event

import page_scenes as scenes
from page_browser import checked, tour
from test_everyone import PRESS
from test_redraw import pytestmark  # noqa: F401

START = """
const found = {}, $ = one => document.querySelector(one), all = one => [...document.querySelectorAll(one)], until = async (what, done) => { for (let i = 0; i < 500 && !done(); i++) await new Promise(go => setTimeout(go, 10)); if (!done()) throw Error(what); };
const type = (one, value) => { $(one).focus(); $(one).value = value; $(one).dispatchEvent(new Event('input', {bubbles: true})); };
const press = one => { $(one).focus(); $(one).click(); }, open = async (data, box) => { await until(data, () => $(`#view [${data}],#activity [${data}]`)); press(`:is(#view,#activity) [${data}]`); await until(box, () => $(box).open); };
const seen = one => { const {top, bottom} = $(one).getBoundingClientRect(); return top >= 0 && bottom <= innerHeight; };
"""
END = "\ndocument.title = JSON.stringify(found);\n"


def passes(tmp_path, address, checks, answers):
    # In the virtual time, a browser may not say that something scrolled, or that a dialog closed.
    found = checked(tmp_path, address, START + checks + END, answers, motion=True)
    assert found and all(found.values()), found


def test_the_title_and_the_buttons_stay_in_view(tmp_path):
    passes(tmp_path, "#album/77", """
await until('the tags', () => performance.getEntriesByType('resource').some(({name}) => name.includes('/api/album')));
for (const [data, box, more] of [['data-problems', '#problems', true], ['data-edit', '#edit', true], ['data-covers', '#covers', true], ['data-alltags', '#tags', true]]) {
  await open(data, box); const inside = $(`${box} .inside`);
  await until('that there is more in ' + box, () => inside.hasAttribute('data-below'));
  found[`top ${box}`] = inside.scrollTop === 0 && $(box).scrollTop === 0 && $(box).contains(document.activeElement) && seen(`${box} header`) && seen(`${box} footer`) && !inside.hasAttribute('data-above');
  found[`keys ${box}`] = inside.tabIndex === 0 && inside.getAttribute('role') === 'region' && !!document.getElementById(inside.getAttribute('aria-labelledby'));
  inside.scrollTop = inside.scrollHeight; await until('the end of ' + box, () => inside.hasAttribute('data-above') && !inside.hasAttribute('data-below'));
  found[`end ${box}`] = seen(`${box} header`) && seen(`${box} footer`);
  $(`${box} [data-close]`).click(); await until('that it closes', () => !$(box).open); if (box === '#problems') await until('the focus', () => document.activeElement.matches('[data-problems]'));
}
""", scenes.BOXES)


def test_what_was_typed_stays_until_it_is_saved(tmp_path):
    ran, answer = [], Event()

    def run(_, body):
        ran.append(body)
        if len(ran) == 1:
            return "The album is gone"
        answer.wait(20)
        return {}
    passes(tmp_path, "#album/77", """
await open('data-edit', '#edit'); $('#edit [data-close]').click(); found.at_once = !$('#edit').open;
await open('data-edit', '#edit'); const name = $('#edit-album').value;
type('#edit-album', 'Another'); type('#edit-song', '900'); type('#edit-title', 'Uno'); type('#edit-song', '901'); type('#edit-title', '');
type('#edit-song', '902'); found.refused = $('#edit-song').value === '901' && !!$('#edit-title'); type('#edit-title', 'Due');
type('#edit-song', '900'); found.song = $('#edit-title').value === 'Uno'; type('#edit-song', ''); found.album = $('#edit-album').value === 'Another';
found.marks = all('#edit-song option').filter(one => one.textContent.endsWith('(changed)')).length === 3;
const beside = () => { for (const kind of ['pointerdown', 'mousedown', 'click']) $('#edit').dispatchEvent(new MouseEvent(kind, {bubbles: true, cancelable: true, clientX: 1, clientY: 1})); };
for (const [way, leave] of [['button', () => $('#edit [data-close]').click()], ['beside', beside], ['cancel', () => $('#edit').dispatchEvent(new Event('cancel', {cancelable: true}))], ['key', () => $('#edit-album').dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true, cancelable: true}))]]) {
  $('#edit-album').focus(); leave(); await until('the question: ' + way, () => $('#ask').open); $('#ask [data-close]').click(); await until('that it closes', () => !$('#ask').open);
  await until('the focus: ' + way, () => document.activeElement === $('#edit-album')); found[way] = $('#edit').open && $('#edit-album').value === 'Another';
}
const save = $('#edit [form]'); press('#edit [form]'); await until('the error', () => $('#edit .told').textContent.includes('The album is gone'));
await until('the button', () => !save.disabled); found.stays = $('#edit').open && $('#edit-album').value === 'Another' && $('#edit .told').ariaLive === 'assertive' && !$('#notice').matches(':popover-open') && document.activeElement === save;
save.click(); save.click(); found.once = save.disabled && save.ariaBusy === 'true' && $('#edit').open; await fetch('/answer'); await until('that it closes', () => !$('#edit').open);
await until('the album', () => $('#view [data-edit]')); await open('data-edit', '#edit'); found.clean = $('#edit-album').value === name; type('#edit-album', 'Else');
$('#edit [data-close]').click(); await until('the question', () => $('#ask').open); $('#ask [data-yes]').click(); await until('that both close', () => !$('#edit').open && !$('#ask').open);
""", scenes.BOXES | {"/api/run": run, "/answer": lambda *_: answer.set() or {}})
    assert ran == [{"tool": "edit", "folder": scenes.BOXED["folder"], "values": {"album": "Another"}, "songs": {"900": {"title": "Uno"}, "901": {"title": "Due"}}}] * 2


def test_escape_asks_each_time():
    """With real keys: Chromium lets a page refuse only once that Escape closes a dialog."""
    visit = PRESS + r"""
const is = () => js(`return [document.getElementById('edit').open, document.getElementById('ask').open].join();`), found = [];
for (let i = 0; i < 3; i++) for (const wanted of ['true,true', 'true,false']) { await press('Escape'); await js(`await until(() => [document.getElementById('edit').open, document.getElementById('ask').open].join() === '${wanted}');`); found.push(await is()); }
return found;"""
    found, wrong = tour({"typed": ["boxes", "#album/77", scenes.EDITED]}, scenes.SERVERS, visit)
    assert not wrong and found == {"typed": ["true,true", "true,false"] * 3}, wrong


def test_a_cover_that_is_refused(tmp_path):
    ran = []

    def run(_, body):
        ran.append(body["from"])
        return "no such file: /one.jpg" if len(ran) == 1 else {}
    passes(tmp_path, "#album/77", """
await open('data-covers', '#covers'); type('#cover-from', '/one.jpg'); press('#covers [form]'); await until('the error', () => $('#covers .told').textContent.includes('no such file'));
found.stays = $('#covers').open && $('#cover-from').value === '/one.jpg'; await until('the button', () => !$('#covers [form]').disabled);
type('#cover-from', '/two.jpg'); $('#covers [form]').click(); await until('that it closes', () => !$('#covers').open);
""", scenes.BOXES | {"/api/run": run})
    assert ran == ["/one.jpg", "/two.jpg"]


def test_a_message_waits_for_the_dialog(tmp_path):
    state = scenes.BOXES["/api/state"]
    lines = [f"\x1b[31mLine {at}\x1b[0m" for at in range(500)]
    passes(tmp_path, "#album/77", """
const {fail, say} = await import('/page.js'); let copied = '', wrong = false; navigator.clipboard.writeText = async text => { if (wrong) throw Error(); copied = text; };
await open('data-covers', '#covers'); fail('It is broken'); say('A small thing'); found.waits = !$('#notice').matches(':popover-open') && $('#alarm').textContent === '';
$('#covers [data-close]').click(); await until('the message', () => $('#notice').matches(':popover-open')); found.said = $('#notice .bad').textContent.trim() === 'It is broken' && $('#notice').textContent.includes('A small thing') && $('#alarm').textContent === 'It is broken'; $('[data-hush]').click(); found.gone = !$('#notice .bad') && $('#notice').textContent.includes('A small thing');
await open('data-log', '#log'); press('[data-copylog]'); await until('that it is copied', () => $('#log .told').textContent === 'Log copied'); found.log = copied.split('\\n').length === 500 && copied.startsWith('Line 0\\nLine 1\\n');
wrong = true; press('[data-copylog]'); await until('the error', () => $('#log .told').textContent === 'The browser did not allow copying'); found.bad = $('#log .told').classList.contains('bad') && !$('#notice .bad');
$('#log [data-close]').click(); await until('that it closes', () => !$('#log').open); await open('data-log', '#log'); await until('that it is empty', () => $('#log .told').textContent === '');
""", scenes.BOXES | {"/api/state": state | {"job": state["job"] | {"lines": lines}}})


def test_the_song_before_and_the_next_one(tmp_path):
    slow = Event()

    def lyrics(query, _):
        if query == "id=11":
            slow.wait(20)
        return {"lines": [{"at": None, "parts": [[None, f"Words of {query}"]]}], "language": ""}
    passes(tmp_path, "#album/1", """
const steps = box => all(`${box} .steps button`), off = b => b.ariaDisabled === 'true', at = id => performance.getEntriesByType('resource').filter(({name, responseEnd}) => name.endsWith(id) && responseEnd).length;
await open('data-words="11"', '#words'); found.first = off(steps('#words')[0]) && !off(steps('#words')[1]);
steps('#words')[1].focus(); steps('#words')[1].click(); await until('the second song', () => $('#words').textContent.includes('Words of id=12'));
await fetch('/go'); await until('the slow answer', () => at('/api/lyrics?id=11') === 1); await new Promise(go => setTimeout(go, 50));
found.late = $('#words').textContent.includes('Words of id=12') && $('#words-title').textContent.includes('Two');
found.end = off(steps('#words')[1]) && document.activeElement === steps('#words')[1]; steps('#words')[1].click(); found.still = $('#words-title').textContent.includes('Two');
steps('#words')[0].click(); await until('the first song', () => $('#words').textContent.includes('Words of id=11')); $('#words [data-close]').click();
await open('data-seesong="12"', '#spectrum'); const old = $('#spectrum img'); found.wide = old.src.endsWith('id=12') && !!$('#spectrum [data-hear]');
steps('#spectrum')[0].focus(); steps('#spectrum')[0].click(); found.other = $('#spectrum img') !== old && $('#spectrum-title').textContent.includes('Uno') && document.activeElement === steps('#spectrum')[0];
$('#spectrum [data-hear]').click(); await until('that it plays', () => $('#spectrum [data-hear]').textContent.includes('Stop')); $('#spectrum [data-hear]').click(); await until('that it stops', () => $('#spectrum [data-hear]').textContent.includes('Play'));
""", scenes.ANSWERS | {"/api/lyrics": lyrics, "/go": lambda *_: slow.set() or {}, "/audio": b"RIFF"})


def test_what_did_not_come_is_asked_for_again(tmp_path):
    asked = {}

    def once(name, answer):
        def answers(*_):
            asked[name] = asked.get(name, 0) + 1
            return f"No {name} yet" if asked[name] == 1 else answer
        return answers
    answers = {"/api/lyrics": once("lyrics", scenes.BOXES["/api/lyrics"]), "/api/covers": once("covers", scenes.FOUND_COVERS), "/api/scans": once("scans", scenes.BOXES["/api/scans"]), "/spectrum": once("spectrum", scenes.painted(""))}
    passes(tmp_path, "#album/77", """
for (const [data, box, words, comes] of [['data-words', '#words', 'No lyrics yet', '.words'], ['data-covers', '#covers', 'No covers yet', '[data-take]'], ['data-scans', '#scans', 'No scans yet', '.choices a'], ['data-seesong', '#spectrum', 'could not be drawn', '.plot img']]) {
  await open(data, box); await until(words, () => $(box).textContent.includes(words)); const again = all(`${box} button`).find(b => b.textContent.trim() === 'Try again'); again.focus(); again.click();
  await until('the answer: ' + box, () => $(`${box} ${comes}`) && ($(`${box} .plot img`)?.complete ?? true)); found[box] = $(box).contains(document.activeElement) && !$(box).textContent.includes(words); $(`${box} [data-close]`).click();
}
""", scenes.BOXES | answers)


def test_the_covers_large_and_back(tmp_path):
    passes(tmp_path, "#album/77", """
await open('data-covers', '#covers'); await until('the covers and the size', () => $('#covers [data-large="6"]') && $('#covers .choices').textContent.includes('500 × 500 · Now')); const inside = $('#covers .inside'), larges = () => performance.getEntriesByType('resource').filter(({name}) => name.includes('large=')).length;
found.first = $('#covers .choices>div').textContent.includes('500 × 500 · Now') && !$('#covers .choices').firstElementChild.querySelector('[data-take]') && larges() === 0;
for (const back of [() => $('[data-allcovers]').click(), () => $('[data-allcovers]').dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true, cancelable: true}))]) {
  inside.scrollTop = 120; const place = inside.scrollTop; $('#covers [data-large="6"]').focus({preventScroll: true}); $('#covers [data-large="6"]').click(); await until('the large one', () => $('#covers img.large')?.naturalWidth === 600);
  found.focus = document.activeElement === $('[data-allcovers]') && !!$('#covers [data-take="6"]') && place > 0; back();
  found.back = $('#covers').open && inside.scrollTop === place && document.activeElement === $('#covers [data-large="6"]') && !$('img.large');
}
$('#covers [data-large="now"]').click(); await until('the present one', () => $('#covers img.large')?.naturalWidth === 250); found.present = !$('#covers [data-take]');
""", scenes.BOXES)


def test_a_long_value_and_the_menu_that_opens_upwards():
    visit = r"""
const found = {};
for (const width of [1440, 390]) { await look(width, 'light', {height: 700}); await wait(150);
  found[width] = await js(`const row = [...document.querySelectorAll('#tags tr')].find(row => row.firstElementChild.textContent.startsWith('lyrics')), button = row.querySelector('button'), text = button.previousElementSibling, low = text.offsetHeight; if (button.hidden) return 'no button';
    button.focus(); button.click(); const all = button.previousElementSibling.offsetHeight, name = button.textContent; button.click(); return [low < 70, all > low * 3, name.startsWith('Show less'), document.activeElement === button, [...document.querySelectorAll('#tags tr')].find(row => row.textContent.startsWith('tag_0')).querySelector('button').checkVisibility()];`); }
return found;"""
    found, wrong = tour({"box tags": scenes.SCENES["box tags"]}, scenes.SERVERS, visit)
    assert not wrong and found == {"box tags": {width: [True, True, True, True, False] for width in ("1440", "390")}}, (found, wrong)
    visit = """return js(`document.querySelector('#spectrum .menu summary').click(); await wait(100); const menu = document.querySelector('#spectrum .menu>div').getBoundingClientRect(), box = document.getElementById('spectrum').getBoundingClientRect(); return [menu.top >= box.top, menu.bottom <= box.bottom, menu.height > 40];`);"""
    found, wrong = tour({"spectrum": scenes.SCENES["spectrum"]}, scenes.SERVERS, visit)
    assert not wrong and found == {"spectrum": [True, True, True]}, (found, wrong)
