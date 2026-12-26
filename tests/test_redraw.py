"""A redraw in a real browser: only what differs may change. Nothing is loaded from the network."""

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
const box = document.body.appendChild(document.createElement('div')), found = {}, row = (name, more = '') => `<div class="item"><b>${name}</b><input type="checkbox" ${more}><button type="button" data-ask="${name}">Get</button></div>`;
const write = (...rows) => keepFocus(() => renew(box, rows.join(''))), rows = () => [...box.children], names = () => rows().map(el => el.querySelector('b').textContent).join('');
write(row('A'), row('B'), row('C'));
const [a, b, c] = rows();
c.querySelector('button').focus();
write(row('A'), row('C', 'checked')); // One goes from the middle, the next one changes.
found.removed = names() === 'AC' && rows()[0] === a && rows()[1] === c && !b.isConnected;
found.focus = document.activeElement === c.querySelector('button');
found.ticked = c.querySelector('input').checked;
c.querySelector('input').checked = false; // By hand.
write(row('A'), row('C')); write(row('A'), row('C', 'checked'));
found.again = c.querySelector('input').checked;
write(row('C'), row('A'), row('D')); // Another order, and one more.
found.order = names() === 'CAD' && rows()[0] === c && rows()[1] === a && document.activeElement === c.querySelector('button');
write(row('D'));
found.gone = names() === 'D' && document.activeElement === $('view'); // Not on the button of another row.
renew(box, 'one <b>two</b> three'); renew(box, 'one <b class="x">2</b> 3 <i>4</i>');
found.text = box.innerHTML === 'one <b class="x">2</b> 3 <i>4</i>';
renew(box, ''); found.empty = !box.childNodes.length;
// Albums on the screen, found without a look at each: at the top, in the middle and at the end.
box.innerHTML = '<p style="height:90px;margin:0"></p>'.repeat(200);
found.seen = [0, 5000, 1e6].every(at => { scrollTo(0, box.offsetTop + at); const seen = [...box.children].filter(el => { const {top, bottom} = el.getBoundingClientRect(); return bottom > 0 && top < innerHeight; }), got = onScreen(box.children);
  return seen.length > 0 && got.length === seen.length && got.every((el, i) => el === seen[i]); });
found.none = !onScreen([]).length;
document.title = JSON.stringify(found);
}"""


def test_a_redraw_changes_only_what_differs(tmp_path):
    html = (ui.PAGE / "index.html").read_text()
    html = re.sub(r'<(link|script)[^>]*(href|src)="/[^>]*>(</script>)?', "", html)
    (tmp_path / "page.html").write_text(html.replace("</body>", f"<script>{script()}\n{CHECKS}</script></body>"))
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
