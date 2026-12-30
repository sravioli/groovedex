"""A redraw in a real browser: what stays keeps its element, and the focus stays where the person was. Nothing is loaded from the network."""

import json
import re
import subprocess

import pytest
from page_browser import BROWSER, checked
from page_script import script
from test_accessibility import STATE

from groovedex import ui

pytestmark = pytest.mark.skipif(not BROWSER, reason="needs Chromium")

CHECKS = """{
const box = document.body.appendChild(document.createElement('div')), found = {};
// Albums on the screen, found without a look at each: at the top, in the middle and at the end.
box.innerHTML = '<p style="height:90px;margin:0"></p>'.repeat(200);
found.seen = [0, 5000, 1e6].every(at => { scrollTo(0, box.offsetTop + at); const seen = [...box.children].filter(el => { const {top, bottom} = el.getBoundingClientRect(); return bottom > 0 && top < innerHeight; }), got = onScreen(box.children);
  return seen.length > 0 && got.length === seen.length && got.every((el, i) => el === seen[i]); });
found.none = !onScreen([]).length;
document.title = JSON.stringify(found);
}"""


def test_what_is_on_the_screen(tmp_path):
    html = (ui.PAGE / "index.html").read_text()
    html = re.sub(r'<(link|script)[^>]*(href|src)="/[^>]*>(</script>)?', "", html)
    (tmp_path / "page.html").write_text(html.replace("</body>", f"<script>fetch = () => new Promise(() => {{}});</script><script>{script()}\n{CHECKS}</script></body>"))
    shown = subprocess.run([BROWSER, "--headless=new", "--no-sandbox", "--disable-gpu", f"--user-data-dir={tmp_path / 'profile'}", "--dump-dom", (tmp_path / "page.html").as_uri()],
                           capture_output=True, text=True, timeout=60, check=True).stdout
    found = json.loads(re.search("<title>(.*?)</title>", shown)[1])
    assert found and all(found.values()), found


PARTS = """
import {html, render} from './lit.js';
import {button, dots, entry, item, menu, rare, section} from './parts.js';
import {unfolded} from './state.js';
const found = {}, until = async (what, done) => { for (let i = 0; i < 300 && !done(); i++) await new Promise(go => setTimeout(go, 10)); if (!done()) throw Error(what); };
const box = document.body.appendChild(document.createElement('div')), $ = one => box.querySelector(one);
const row = (name, status = '', more = '') => item({key: name, src: `/cover?id=${name === 'A' ? 1 : 9}`, title: name, status, actions: of => [more, button('Get', 'outline', {'data-ask': name}, {name: of}), menu(dots, [entry('Hide', {}, {name: of})], {name: of})]});
const draw = (...rows) => render(html`${section('Rows', '', rows)}${rare('x', 'Rows', html`<input id="typed">`)}<input type="checkbox" id="tick">`, box), rows = () => [...box.querySelectorAll('.item')], names = () => rows().map(el => el.querySelector('b').textContent).join('');
draw(row('A'), row('B'), row('C'));
const [a, b, c] = rows(), press = c.querySelector('button');
await until('a picture that fails', () => c.querySelector('img').hidden);
found.name = press.textContent === 'Get: C' && press.dataset.ask === 'C';
press.focus(); c.querySelector('.menu').open = true; $('.more').open = true; $('#tick').checked = true; await until('the fold', () => unfolded.has('x'));
draw(row('A'), row('C', '<i>new')); // One goes from the middle, the next one changes.
found.gone = names() === 'AC' && rows()[0] === a && rows()[1] === c && !b.isConnected && c.querySelector('.muted').textContent === '<i>new';
found.focus = document.activeElement === press && press === c.querySelector('button');
found.picture = !c.querySelector('img') && !!a.querySelector('img') && !!c.querySelector('.art svg');
draw(row('C', '', button('Play', 'ghost', {'aria-expanded': true})), row('A'), row('D')); // Another order, and one more, and a button before the one with the focus.
found.order = names() === 'CAD' && rows()[0] === c && rows()[1] === a && press.isConnected && press.dataset.ask === 'C';
found.open = c.querySelector('.menu').open && $('.more').open && $('#tick').checked;
$('#typed').focus(); $('#typed').value = 'Muse'; $('#typed').setSelectionRange(2, 2);
draw(row('C'), row('A')); draw(row('C'), row('C'), row('A')); // The same key twice.
found.typed = document.activeElement === $('#typed') && $('#typed').value === 'Muse' && $('#typed').selectionStart === 2;
found.twice = names() === 'CCA' && rows()[2] === a;
const off = value => render(button('Go', 'outline', value ? {'aria-pressed': 'true'} : {}, {off: value}), box);
off(true); const go = $('button'); found.off = go.disabled && go.ariaPressed === 'true';
off(false); found.on = !go.disabled && !go.hasAttribute('aria-pressed');
go.disabled = true; go.ariaBusy = 'true'; off(false); found.again = !go.disabled; // As `hold` does.

// The page itself. A redraw waits while a button is pressed.
const news = async state => fetch('/news', {method: 'POST', body: JSON.stringify(state)}), shown = () => document.getElementById('view').textContent;
await until('the page', () => shown().includes('Settings'));
await news('9.9.9'); document.getElementById('view').dispatchEvent(new PointerEvent('pointerdown', {bubbles: true})); dispatchEvent(new Event('focus'));
await new Promise(go => setTimeout(go, 400)); found.waits = !shown().includes('9.9.9');
document.dispatchEvent(new PointerEvent('pointerup')); await until('the redraw after the press', () => shown().includes('9.9.9')); found.comes = true;
const refresh = document.querySelector('#view [data-refresh]'); refresh.focus(); refresh.click(); found.busy = refresh.disabled && refresh.ariaBusy === 'true';
await until('the end of the work', () => !refresh.disabled); found.free = !refresh.ariaBusy && document.activeElement === refresh;
document.title = JSON.stringify(found);
"""


def test_the_parts_with_lit(tmp_path):
    state = STATE | {"job": STATE["job"] | {"running": False, "waiting": [], "request": None}}

    def news(_, version):
        state["version"] = version
        return {}
    found = checked(tmp_path, "#settings", PARTS, {"/api/state": lambda *_: state, "/news": news})
    assert found and all(found.values()), json.dumps(found)


FOCUS = """
const found = {}, $ = one => document.querySelector(one), until = async (what, done) => { for (let i = 0; i < 300 && !done(); i++) await new Promise(go => setTimeout(go, 10)); if (!done()) throw Error(what); };
const news = async suspects => { await fetch('/news', {method: 'POST', body: JSON.stringify(suspects)}); dispatchEvent(new Event('focus')); }, paths = () => [...document.querySelectorAll('#view .item [data-spectrum]')].map(el => el.dataset.spectrum).join();
await until('the songs', () => paths().includes(',')); const [one, two] = paths().split(',');
// A browser takes the focus from an element that moves. Lit moves one of the two: either may have the focus.
for (const [path, order] of [[one, [two, one]], [one, [one, two]], [two, [two, one]], [two, [one, two]]]) {
  const button = $(`[data-spectrum="${path}"]`); button.focus(); await news(order); await until('the other order', () => paths() === order.join());
  found[`${Object.keys(found).length} moved`] = document.activeElement === button;
}
// Its row is gone: not to the button of the next row, nor to the start of the page.
$(`[data-spectrum="${one}"]`).focus(); await news([two]); await until('one row', () => paths() === two); found.gone = document.activeElement === $('#view h1');
document.title = JSON.stringify(found);
"""


def test_a_redraw_keeps_the_focus(tmp_path):
    state = STATE | {"job": STATE["job"] | {"running": False, "waiting": [], "request": None}}
    songs = {song["path"]: song for song in STATE["suspects"]}

    def news(_, paths):
        state["suspects"] = [songs[path] for path in paths]
        return {}
    found = checked(tmp_path, "#library/attention", FOCUS, {"/api/state": lambda *_: state, "/news": news})
    assert found and all(found.values()), found
