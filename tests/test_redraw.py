"""A redraw in a real browser: only what differs may change. Nothing is loaded from the network."""

import json
import re
import shutil
import subprocess

import pytest
from page_script import script

from groovedex import ui

BROWSER = next(filter(None, map(shutil.which, ("chromium", "chromium-browser", "google-chrome"))), None)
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
