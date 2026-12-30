"""Can everyone use the page? Every scene in Chromium, held against the limits of "Everyone can use it" in UI.md."""

import fcntl
import json
import os
import re
import shutil

import pytest
from page_browser import BROWSER, tour
from page_scenes import SCENES, SERVERS, press

from groovedex import ui

pytestmark = pytest.mark.skipif(not BROWSER or not shutil.which("node"), reason="needs Chromium and Node")

# Runs in the page. Each function gives back what is below its limit.
MEASURE = r"""
window.measure = (() => {
  let sizes;
  const name = el => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + [...el.classList].map(one => '.' + one).join('') + (el.dataset.variant ? `[${el.dataset.variant}]` : ''), text = el => `${name(el)} "${(el.innerText || el.value || el.getAttribute('aria-label') || '').trim().slice(0, 24)}"`;
  const up = function* (el) { for (; el; el = el.parentElement) yield el; };
  // In a dialog only the dialog counts: the page behind it cannot be used.
  const all = () => [...(document.querySelector('dialog[open]') || document.body).querySelectorAll('*')].filter(el => el.checkVisibility({opacityProperty: true, visibilityProperty: true}) && !el.closest('[inert],[data-away],.sr-only,option,datalist') && el.getClientRects().length);
  const paint = document.createElement('canvas').getContext('2d', {willReadFrequently: true}); paint.canvas.width = paint.canvas.height = 1;
  const seen = layers => { paint.globalAlpha = 1; paint.fillStyle = 'white'; paint.fillRect(0, 0, 1, 1); for (const [color, alpha = 1] of layers) { paint.globalAlpha = alpha; paint.fillStyle = color; paint.fillRect(0, 0, 1, 1); } return [...paint.getImageData(0, 0, 1, 1).data]; };
  const light = ([r, g, b]) => { const [x, y, z] = [r, g, b].map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * x + .7152 * y + .0722 * z; };
  const contrast = (a, b) => { const [low, high] = [light(a), light(b)].sort((p, q) => p - q); return (high + .05) / (low + .05); };
  // What is behind an element, from the page to itself. The chosen one has its color on ::before, which is below the tab itself.
  const behind = el => [...up(el)].reverse().flatMap(one => { const own = [getComputedStyle(one).backgroundColor], mark = one.matches('nav a[aria-current]') ? [[getComputedStyle(one, '::before').backgroundColor]] : []; return one.matches('nav.tabs>a') ? [...mark, own] : [own, ...mark]; });
  const faded = el => [...up(el)].reduce((all, one) => all * getComputedStyle(one).opacity, 1);
  const off = el => el.closest(':disabled,[aria-disabled=true]') || el.closest('label')?.control?.disabled;
  const says = el => [...el.childNodes].some(node => node.nodeType === 3 && node.data.trim());
  const against = (el, color, least, back = behind(el)) => { const got = contrast(seen([...back, [color, faded(el)]]), seen(back)); return got < least - .005 ? [`${text(el)} ${got.toFixed(2)}`] : []; };
  return {
    texts: () => all().filter(el => !off(el) && !el.closest('.art')).flatMap(el => { const style = getComputedStyle(el), size = parseFloat(style.fontSize), least = size >= 24 || size >= 18.66 && style.fontWeight >= 700 ? 4.5 : 7;
      return [...says(el) ? against(el, style.color, least) : [], ...el.matches('input,textarea') && el.placeholder && !el.value ? against(el, getComputedStyle(el, '::placeholder').color, least) : []]; }),
    edges: () => all().filter(el => !off(el)).flatMap(el => { const style = getComputedStyle(el), around = behind(el.parentElement || el);
      return el.matches('input:not([type=range],[type=checkbox],[type=radio],[type=file]),select,textarea') ? against(el, style.borderTopColor, 3, around) : el.matches('svg.icon') && !el.closest('.art') ? against(el, style.color, 3) : []; }),
    targets: least => all().filter(el => el.matches('a[href],button,input,select,textarea,summary') && !off(el)).flatMap(el => {
      // The label of a tick box can be pressed too. A link in the middle of a sentence may be as high as its line.
      const sentence = getComputedStyle(el).display === 'inline' && says(el.parentElement), wide = getComputedStyle(el, '::after'), row = wide.content !== 'none' && wide.position === 'absolute' && wide.inset === '0px' && el.offsetParent; // Such as a row that can be pressed anywhere.
      const box = (el.matches('[type=checkbox],[type=radio],[type=file]') && el.closest('label') || row || el).getBoundingClientRect();
      if (el.closest('.whose') && least > 24) return []; // The song above lies over them: one target, for the album. The way to the artist is on its page.
      return !sentence && Math.min(box.width, box.height) < least - .5 ? [`${text(el)} ${Math.round(box.width)}x${Math.round(box.height)}`] : []; }),
    wide: () => { const cuts = el => getComputedStyle(el).overflowX !== 'visible', clipped = el => [...up(el.parentElement)].some(cuts);
      // The text too: a long address runs out of its box. What is fixed does not make the page wider.
      const range = document.createRange(), right = el => Math.max(el.getBoundingClientRect().right, ...(cuts(el) ? [] : [...el.childNodes].filter(node => node.nodeType === 3 && node.data.trim()).map(node => { range.selectNodeContents(node); return range.getBoundingClientRect().right; })));
      return [...document.documentElement.scrollWidth > innerWidth ? [`page ${document.documentElement.scrollWidth}`] : [], ...all().filter(el => right(el) > innerWidth + 1 && !clipped(el)).map(text)]; },
    // How much of the window the bars cover that stay in place.
    bars: () => { const high = all().filter(el => getComputedStyle(el).position === 'fixed' && !el.matches('dialog,#notice,#lyrics,#skip,.menu *')).reduce((sum, el) => sum + el.offsetHeight, 0); return high > innerHeight * .42 ? [`${high} of ${innerHeight}`] : []; },
    // Text that its own box or one around it cuts off, without a way to scroll there.
    cut: () => all().filter(el => says(el) && !el.matches('select,.art *,#player-song,.whose *,#activity .who')) /* These names are cut on purpose: the page of the album and the Inbox have them whole. */.flatMap(el => { const range = document.createRange(); range.selectNodeContents(el); const mine = range.getBoundingClientRect();
      for (const one of up(el)) { const style = getComputedStyle(one), box = one.getBoundingClientRect(); if (style.position === 'fixed' && one !== el) break;
        const x = ['hidden', 'clip'].includes(style.overflowX), y = ['hidden', 'clip'].includes(style.overflowY); if (one.matches('html,body') || one.matches('.short-value') && one.nextElementSibling.checkVisibility()) break; // "Show all" is beside it.
        if (/auto|scroll/.test(style.overflowX + style.overflowY)) break;
        if (x && (mine.right > box.right + 1.5 || mine.left < box.left - 1.5) || y && (mine.bottom > box.bottom + 3 || mine.top < box.top - 3)) return [`${text(el)} in ${name(one)}`]; }
      const words = [...el.childNodes].filter(node => node.nodeType === 3 && node.data.trim()).flatMap(node => { range.selectNodeContents(node); return [...range.getClientRects()]; }), lines = new Set(words.map(one => Math.round(one.top))).size; // A column so narrow that words break into letters.
      return lines > 2 && Math.max(...words.map(one => one.width)) < 2.5 * parseFloat(getComputedStyle(el).fontSize) ? [`${text(el)} squeezed`] : []; }),
    // Texts that lie on each other. What floats above the page (a menu, the bar of a phone) may cover it.
    over: () => { const inView = (el, {left, right, top, bottom}) => { for (const one of up(el)) if (getComputedStyle(one).overflowY !== 'visible') { const box = one.getBoundingClientRect(); top = Math.max(top, box.top); bottom = Math.min(bottom, box.bottom); if (one === el) right = Math.min(right, box.right); } return {left, right, top, bottom}; }; // Not what is scrolled away or cut off.
      const layer = el => [...up(el)].find(one => /fixed|sticky/.test(getComputedStyle(one).position) || one.matches('.menu>div')), found = [];
      const boxes = all().filter(el => says(el) && !el.matches('select,.number *')).flatMap(el => [...el.childNodes].filter(node => node.nodeType === 3 && node.data.trim()).flatMap(node => { const range = document.createRange(); range.selectNodeContents(node); return [...range.getClientRects()].map(box => ({el, box: inView(el, box), on: layer(el)})); }).filter(({box}) => box.bottom > box.top)).sort((a, b) => a.box.top - b.box.top);
      for (const [at, a] of boxes.entries()) for (let next = at + 1; next < boxes.length && boxes[next].box.top < a.box.bottom - 4; next++) { const b = boxes[next]; if (a.el !== b.el && a.on === b.on && Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left) > 2 && Math.min(a.box.bottom, b.box.bottom) - b.box.top > 4) found.push(`${text(a.el)} on ${text(b.el)}`); }
      return [...new Set(found)]; },
    outline: () => { const seen = [...document.querySelectorAll('h1,h2,h3,h4')].filter(el => el.checkVisibility() && !el.closest('dialog,[inert],[data-away]')), levels = seen.map(el => +el.tagName[1]), main = [...document.querySelectorAll('main,[role=main]')].filter(el => el.checkVisibility() && !el.inert);
      return [...levels.filter(level => level === 1).length === 1 && levels[0] === 1 ? [] : [`h1: ${levels}`], ...seen.filter((el, at) => at && levels[at] > levels[at - 1] + 1).map(text), ...main.length === 1 ? [] : [`${main.length} main`],
        ...Object.entries(Object.groupBy(document.querySelectorAll('[id]'), el => el.id)).filter(([, many]) => many.length > 1).map(([id]) => `id twice: ${id}`)]; },
    // With forced colors, what a background said needs an edge.
    marks: () => all().filter(el => el.matches('nav a[aria-current],[aria-pressed=true],.progress,[role=switch],.btn')).flatMap(el => { const edge = part => { const style = getComputedStyle(el, part); return style.content !== 'none' && parseFloat(style.borderTopWidth) && style.borderTopStyle !== 'none' && style.borderTopColor !== 'rgba(0, 0, 0, 0)'; };
      return edge() || edge('::before') || el.querySelector('.tick') ? [] : [text(el)]; }),
    remember: () => { sizes = new Map(all().filter(says).map(el => [el, parseFloat(getComputedStyle(el).fontSize)])); },
    small: () => [...sizes].filter(([el, size]) => el.checkVisibility() && parseFloat(getComputedStyle(el).fontSize) < size * 1.99).map(([el]) => text(el)),
  };
})();
"""
VISIT = r"""
const found = {}, ask = code => js(`return ${code};`), rest = () => js('await new Promise(go => requestAnimationFrame(() => requestAnimationFrame(go))); await wait(60);');
await send('Runtime.evaluate', {expression: more});
for (const theme of ['light', 'dark']) { await look(1440, theme); await rest(); found[`texts ${theme}`] = await ask('measure.texts()'); found[`edges ${theme}`] = await ask('measure.edges()'); }
for (const theme of ['light', 'dark']) { await look(1440, theme, {'prefers-contrast': 'more'}); await rest(); found[`texts more ${theme}`] = await ask('measure.texts()'); found[`edges more ${theme}`] = await ask('measure.edges()'); }
await look(1440, 'light', {'forced-colors': 'active'}); await rest(); found['forced colors'] = await ask('measure.marks()');
await look(1440, 'light'); await rest(); found.headings = await ask('measure.outline()'); found.mouse = await ask('measure.targets(24)');
await look(390, 'light', {touch: true}); await rest(); found.coarse = await ask("matchMedia('(pointer: coarse)').matches"); found.touch = await ask('measure.targets(44)'); found['cut touch'] = await ask('measure.cut()');
await look(320, 'light'); await rest(); found.wide = await ask('measure.wide()'); await look(320, 'light', {height: 256}); await rest(); found['bars 400%'] = await ask('measure.bars()'); found['cut 320'] = [...await ask('measure.cut()'), ...await ask('measure.over()')];
for (const width of [1440, 390]) {
  await look(width, 'light'); await rest(); await ask('measure.remember()');
  await js("document.documentElement.style.fontSize = '200%'"); await rest();
  found[`small ${width}`] = await ask('measure.small()');
  found[`cut large ${width}`] = [...await ask('measure.cut()'), ...await ask('measure.over()')]; found[`wide large ${width}`] = await ask('measure.wide()'); if (width === 390) found['bars large'] = await ask('measure.bars()');
  await js(`document.documentElement.style.fontSize = ''; const sheet = new CSSStyleSheet(); sheet.replaceSync('*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}'); document.adoptedStyleSheets = [sheet];`); await rest();
  found[`cut apart ${width}`] = [...await ask('measure.cut()'), ...await ask('measure.over()')]; await js('document.adoptedStyleSheets = [];');
}
return found;
"""


@pytest.fixture(scope="module")
def found(tmp_path_factory):
    """What is below a limit, by scene. Seen once for all tests, also when several processes share them."""
    base = tmp_path_factory.getbasetemp()  # With pytest-xdist, each process has its own, in one folder for the run.
    shared = (base.parent if "PYTEST_XDIST_WORKER" in os.environ else base) / "everyone.json"
    with open(shared.with_suffix(".lock"), "w") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        if not shared.exists():
            shared.write_text(json.dumps(tour(SCENES, SERVERS, VISIT, MEASURE)))
        scenes, wrong = json.loads(shared.read_text())
    assert not wrong and scenes.keys() == SCENES.keys(), wrong
    return scenes


@pytest.mark.parametrize("what", ["texts light", "texts dark", "edges light", "edges dark", "mouse", "touch", "wide", "cut 320", "cut touch", "small 1440", "small 390", "cut large 1440", "cut large 390",
                                  "wide large 1440", "wide large 390", "cut apart 1440", "cut apart 390", "bars large", "bars 400%", "headings", "forced colors", "texts more light", "texts more dark", "edges more light", "edges more dark"])
def test_everyone_can_use_it(found, what):
    below = {}
    for scene, limits in found.items():
        for one in limits[what]:
            below.setdefault(one, []).append(scene)
    assert not below, "\n".join(f"{one}: {len(scenes)} scenes, such as {scenes[0]}" for one, scenes in sorted(below.items(), key=lambda item: -len(item[1]))[:40])


def test_a_touch_screen_is_one(found):
    """Else the sizes for fingers were not measured."""
    assert all(limits["coarse"] for limits in found.values())


# With real keys: Tab from the start of the page to its end, and what is seen at each stop.
PRESS = r"""
const press = async (key, code = key) => { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', {type, key, code, windowsVirtualKeyCode: {Tab: 9, Escape: 27, Enter: 13}[key], ...key === 'Enter' && type === 'keyDown' ? {text: '\r'} : {}}); };
"""
# A message comes after what had the focus when it came, wherever that is on the page.
WALK = PRESS + r"""
const stop = () => js(`const el = document.activeElement; if (el === document.body) return null; const box = (el.closest('.hit,label') || el).getBoundingClientRect(), style = getComputedStyle(el), name = el.tagName + (el.id ? '#' + el.id : '') + ' ' + (el.ariaLabel || el.innerText || '').trim().slice(0, 30);
  window.stops ||= []; const again = stops.includes(el), before = stops.at(-1), late = before && !again && !el.closest('#notice') && !(before.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING); stops.push(el);
  const inside = el.closest('nav.tabs')?.getBoundingClientRect(), x = Math.min(Math.max(box.left, 0) + Math.min(box.width, 24) / 2, inside ? inside.right - 2 : innerWidth), points = [[x, box.top + box.height / 2], [x, box.top + 3], [x, box.bottom - 3]];
  const covered = points.filter(([x, y]) => { const top = document.elementFromPoint(x, y); return !top || !(el.contains(top) || top.contains(el) || top.closest('label')?.contains(el) || top.closest('.item,.song')?.contains(el)); }).length;
  return {name, again, late, ring: style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2 || el.id === 'view', covered: covered > 1 && [Math.round(box.top), Math.round(box.bottom), innerHeight]};`);
const found = {};
for (const width of [1440, 390]) {
  await look(width, 'light'); await js('window.stops = []; document.activeElement?.blur(); scrollTo(0, 0); if (!document.querySelector("dialog[open]")) { const start = document.createElement("button"); document.body.prepend(start); start.focus(); start.remove(); }'); await wait(60);
  const wrong = found[width] = []; let first = true, count = 0;
  for (; count < 400; count++) { await press('Tab'); const now = await stop();
    if (!now) break; if (now.again) break;
    if (first && now.name !== 'A#skip Skip to the content' && !more) wrong.push('starts at ' + now.name); first = false;
    if (!now.ring) wrong.push('no ring: ' + now.name); if (now.late) wrong.push('out of order: ' + now.name); if (now.covered) wrong.push(`covered: ${now.name} ${now.covered}`); }
  found[`count ${width}`] = count;
  // What can have the focus, but was not reached.
  found[width].push(...await js(`return [...document.querySelectorAll('a[href],button,input,select,textarea,summary')].filter(el => el.checkVisibility({visibilityProperty: true}) && !el.disabled && el.tabIndex >= 0 && !el.closest('[inert],[data-away]') && !(el.closest('details:not([open])') && el.tagName !== 'SUMMARY') && !stops.includes(el) && !(document.querySelector('dialog[open]') && !el.closest('dialog'))).map(el => 'not reached: ' + el.tagName + '#' + el.id + ' ' + el.innerText.slice(0, 20));`));
}
return found;
"""
PLACES = [name for name in SCENES if name.startswith("idle ")] + ["unsaved", "player", "lyrics", "undo", "setup", "busy inbox", "search field"]


def test_the_keyboard_reaches_everything():
    found, wrong = tour({name: SCENES[name] for name in PLACES}, SERVERS, WALK)
    assert not wrong and found.keys() == set(PLACES), wrong
    below = {f"{name}, {width} px": limits[width] for name, limits in found.items() for width in ("1440", "390") if limits[width]}
    assert not below, "\n".join(f"{place}: {one}" for place, many in below.items() for one in many[:6])


# The main steps with real keys: where the focus is after each, and what was said.
STEPS = PRESS + r"""
await js(`window.said = []; for (const id of ['live', 'alarm']) new MutationObserver(() => { const text = document.getElementById(id).textContent; if (text) said.push(text); }).observe(document.getElementById(id), {childList: true, characterData: true, subtree: true});`);
const found = {}, tell = async what => { await wait(300); found[what] = await js(`const el = document.activeElement; return [el.tagName + (el.id ? '#' + el.id : '') + ' ' + (el.ariaLabel || el.innerText || '').trim().split('\\n')[0], location.hash, ...said.splice(0)];`); };
const enter = async one => { await js(`await until(() => document.querySelector(${JSON.stringify(one)})); document.querySelector(${JSON.stringify(one)}).focus();`); await press('Enter'); await wait(300); };
const type = async words => { await js(`const field = document.getElementById('find'); field.focus(); field.value = '${words}'; field.dispatchEvent(new Event('input', {bubbles: true}));`); await wait(1100); };
await look(1440, 'light');
await press('Tab'); await press('Enter'); await tell('skip');
await enter('#nav a[href="#inbox"]'); await tell('inbox');
await enter('a[href^="#match"]'); await tell('match'); await js('history.back();'); await tell('back');
await enter('#nav a[href="#library"]'); await type('drones'); await tell('search'); await type('zzzz'); await tell('nothing'); await type(''); await tell('all');
await enter('a.album'); await tell('album');
await enter('.top .menu:last-of-type summary'); await press('Tab'); await press('Escape'); await tell('menu');
await press('Enter'); await enter('[data-edit]'); await press('Escape'); await tell('edit');
// What can be undone waits for the person (WCAG 2.2.1): no timer closes it.
await js('const real = window.setTimeout; window.timers = []; window.setTimeout = (work, time, ...more) => { timers.push(time); return real(work, time, ...more); };');
await enter('[data-ok]'); await tell('undo'); found.undo.push(await js("return [...document.querySelectorAll('#notice button')].map(b => b.innerText).join() + ' ' + timers.includes(8000);"));
await enter('[data-hush]'); found.undo.push(await js("return document.getElementById('notice').matches(':popover-open');"));
await tell('undo closed'); await enter('#theme'); await tell('theme');
await js("document.querySelector('[data-tags]').closest('.menu').open = true;"); await enter('[data-tags]'); await tell('entry');
await enter('[data-playalbum]'); await tell('play'); await enter('#player-lyrics'); await tell('lyrics'); found.lyrics.push(await js("return document.querySelector('#lyrics [lang]').lang;")); await press('Tab'); await press('Escape'); await tell('lyrics closed');
await enter('[data-closeplayer]'); await tell('player closed');
await js("location.hash = '#settings';"); await enter('nav.tabs a:nth-child(3)'); await tell('tab');
return found;
"""


def test_the_focus_goes_where_the_person_is_and_what_changes_is_said():
    found, wrong = tour({"idle library": SCENES["idle library"]}, SERVERS, STEPS)
    assert not wrong, wrong
    assert found["idle library"] == {
        "skip": ["H1 Library", "#library"], "inbox": ["H1 Inbox", "#inbox"], "match": ["H1 Which release is this?", "#match/%2Fin%2FSix", "3 releases found"],
        "back": ["A Choose a match", "#inbox"], "search": ["INPUT#find Search albums, songs or genres", "#library", "1 album"], "nothing": ["INPUT#find Search albums, songs or genres", "#library", "Nothing fits “zzzz”"],
        "all": ["INPUT#find Search albums, songs or genres", "#library", "3 albums"], "album": ["H1 Showbiz", "#album/1"], "menu": ["SUMMARY More", "#album/1"], "edit": ["SUMMARY More", "#album/1"],
        "undo": ["BUTTON Undo", "#album/1", "“Uno” is hidden", "Undo\n: “Uno” is hidden,Close\n: “Uno” is hidden false", False], "undo closed": ["H1 Showbiz", "#album/1"], "theme": ["BUTTON#theme Switch between light and dark", "#album/1", "Dark"], "entry": ["SUMMARY More", "#album/1"], "tab": ["A Phone and server", "#settings/devices"],
        "play": ["BUTTON Stop", "#album/1", "Playing: Uno by Muse, 16/44.1"], "lyrics": ["DIV#lyrics Lyrics", "#album/1", "it"], "lyrics closed": ["BUTTON#player-lyrics Lyrics", "#album/1"], "player closed": ["MAIN#view Library", "#album/1"]}


# Where the focus is after a row went or came back, with real keys and a real mouse.
TAKEN = PRESS + r"""
const found = {}, tell = what => js(`const el = document.activeElement; return [el.tagName, el.innerText.trim().replace(/\\s+/g, ' ')].join(' ');`).then(now => { found[what] = now; });
const enter = async (one, what) => { await js(`document.querySelector(${JSON.stringify(one)}).focus(); window.asked ||= fetch; window.held = new Promise(go => { window.letGo = go; }); window.fetch = async (...all) => { await held; return asked(...all); };`);
  await press('Enter'); await tell(what); await js('letGo();'); await wait(500); };  // What the focus does before an answer comes, however fast that is.
const mouse = async one => { const [x, y] = await js(`const b = document.querySelector(${JSON.stringify(one)}).getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2];`);
  for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', {type, x, y, button: 'left', clickCount: 1}); };
await look(1440, 'light', {height: 900});
await js("window.said = []; new MutationObserver(() => { const text = document.getElementById('live').textContent; if (text) said.push(text); }).observe(document.getElementById('live'), {childList: true});");
await enter('[data-hide="b"]', 'next'); await tell('stays'); found.said = await js('return said.splice(0);'); found.covered = await js("const el = document.activeElement, b = el.getBoundingClientRect(); return !el.contains(document.elementFromPoint(b.left + 5, b.top + b.height / 2));");
await press('Tab'); await tell('tab'); await press('Enter'); await wait(500); await tell('undone');
await enter('[data-hide="c"]', 'last'); await press('Tab'); await press('Tab'); await press('Enter'); await wait(200); await tell('closed');
await enter('[data-hide="b"]', 'one left'); await js(`document.querySelector('[data-hide="a"]').focus();`); await press('Enter'); await wait(500); await tell('none');
await enter('[data-showdownload="b"]', 'shown'); await tell('shown, later');
await js("document.querySelectorAll('[data-hush]').forEach(one => one.click());"); await enter('[data-showdownload="a"]', 'more'); await wait(300);
await js(`document.activeElement.blur(); document.querySelector('[data-hide="a"]').scrollIntoView({block: 'end'});`); await wait(100); const at = await js('return scrollY;');
await mouse('[data-hide="a"]'); await wait(600); await tell('mouse'); const quiet = () => js(`return scrollY === ${at} && !document.querySelector('#view :focus-visible');`); found.quiet = await quiet();
await mouse('[data-undo]'); await wait(600); await tell('mouse undone'); found.quiet &&= await quiet();
// Enter that is held down presses once: not the next row too, and then "Undo".
await js(`window.clicks = 0; addEventListener('click', () => { clicks++; }, true); document.querySelector('[data-hide="a"]').focus();`); const down = {key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r'};
for (let i = 0; i < 6; i++) { await send('Input.dispatchKeyEvent', {type: 'keyDown', ...down, autoRepeat: i > 0}); await wait(60); }
await send('Input.dispatchKeyEvent', {type: 'keyUp', ...down}); await wait(300); found.held = await js('return clicks;');
return found;
"""


def test_the_focus_stays_in_the_list_when_a_row_goes():
    rows = [{"id": name.lower(), "title": name, "artist": "Low", "album": "", "last": 1e9, "search": "https://www.qobuz.com/it-it/search?q=r"} for name in "ABC"]
    gone = []

    def hide(_, sent):
        gone[:] = [one for one in gone if one != sent["id"]] + ([sent["id"]] if sent.get("hide", True) else [])
        return {}

    def state(*_):
        return SERVERS["idle"]["/api/state"] | {"looking": [one for one in rows if one["id"] not in gone], "hidden": [], "hiddenDownloads": [one for one in rows if one["id"] in gone]}
    found, wrong = tour({"rows": ["rows", "#inbox", ""]}, {"rows": SERVERS["idle"] | {"/api/state": state, "/api/hide-download": hide}}, TAKEN)
    assert not wrong, wrong
    stop, undo = "BUTTON Stop looking : {} by Low", "BUTTON Undo : Removed from the list"
    assert found["rows"] == {
        "next": stop.format("C"), "stays": stop.format("C"), "said": ["Removed from the list"], "covered": False, "tab": undo, "undone": stop.format("B"),
        "last": stop.format("B"), "closed": stop.format("B"), "one left": stop.format("A"), "none": undo,
        "shown": "BUTTON Show again : C by Low", "shown, later": stop.format("B"), "more": "BUTTON Show again : C by Low", "mouse": "H1 Inbox", "mouse undone": "H1 Inbox", "quiet": True, "held": 1}


def test_the_links_to_the_lists_have_a_line_of_their_own():
    """On a wide window there would be room beside the search. The three groups then float apart."""
    visit = """const seen = {}; for (const width of [390, 850, 1440, 1700, 2500]) { await look(width, 'light'); await wait(150);
      seen[width] = await js("const [search, buttons, ways, first] = ['.search', '.bar .actions', '.ways', '.ways button'].map(one => document.querySelector(one).getBoundingClientRect()); return [ways.top >= Math.max(search.bottom, buttons.bottom), Math.round(first.left + 10 - search.left)];"); }
      return seen;"""
    found, wrong = tour({"full inbox": SCENES["full inbox"]}, SERVERS, visit)
    assert not wrong, wrong
    assert found["full inbox"] == {"390": [True, 10], "850": [True, 0], "1440": [True, 0], "1700": [True, 0], "2500": [True, 0]}


def test_the_log_of_an_automatic_import_has_colors_and_is_no_error():
    visit = """return await js("return [document.getElementById('log').open, document.getElementById('lines').textContent.slice(0, 8), document.querySelector('#lines .a32')?.textContent, document.getElementById('notice').matches(':popover-open')];");"""
    found, wrong = tour({"log": ["idle", "#inbox/automatic", press("[data-autolog]")]}, SERVERS, visit)
    assert not wrong, wrong
    assert found["log"] == [True, "Done <i>", "Done", False]


# Each option in Settings, by hand: it works at once, stays after a reload, and has nothing to do with "Save".
CHOOSE = r"""
await look(1440, 'light', {'prefers-reduced-motion': 'no-preference'}); await wait(150);
const choose = (name, value) => js(`const field = document.getElementById('look-${name}'); field.focus(); field.value = '${value}'; field.dispatchEvent(new Event('input', {bubbles: true})); await wait(80);`);
const state = () => js(`const root = document.documentElement, main = document.getElementById('view'); return [root.classList.contains('dark'), getComputedStyle(main.querySelector('.muted')).color === getComputedStyle(root).getPropertyValue('--foreground') || getComputedStyle(main.querySelector('.muted')).color, getComputedStyle(document.getElementById('notice')).transitionDuration !== '0s', getComputedStyle(root).fontSize,
  document.activeElement.id, !!document.querySelector('.save.unsaved'), ['theme', 'contrast', 'movement', 'text'].map(name => document.getElementById('look-' + name).value).join()];`);
const found = {before: await state()};
for (const [name, value] of [['theme', 'dark'], ['contrast', 'more'], ['movement', 'none'], ['text', '150']]) await choose(name, value);
found.chosen = await state();
await js("document.getElementById('theme').click(); await wait(80);"); found.button = await state();
await send('Page.reload'); await wait(700); found.reload = await state();
for (const name of ['theme', 'contrast', 'text']) await choose(name, ''); await choose('movement', 'full');
await look(1440, 'light', {'prefers-reduced-motion': 'reduce'}); await wait(80); found.full = await state(); await choose('movement', ''); found.after = await state();
return found;
"""


def test_the_options_in_settings_work_at_once_and_stay():
    found, wrong = tour({"idle settings accessibility": SCENES["idle settings accessibility"]}, SERVERS, CHOOSE)
    assert not wrong, wrong
    found = found["idle settings accessibility"]
    grey, black, white = "rgb(82, 82, 82)", "rgb(0, 0, 0)", "rgb(255, 255, 255)"
    assert found["before"][:4] == [False, grey, True, "16px"] and found["before"][5:] == [False, ",,,"]
    assert found["chosen"] == [True, white, False, "24px", "look-text", False, "dark,more,none,150"]
    assert found["button"][:4] == [False, black, False, "24px"] and found["button"][6] == ",more,none,150"
    assert found["reload"][:4] == [False, black, False, "24px"] and found["reload"][6] == ",more,none,150"
    assert found["full"][:4] == [False, grey, True, "16px"] and found["after"][2] is False


def test_the_sliders_show_how_far_they_are_with_forced_colors():
    forced = (ui.PAGE / "page.css").read_text().split("@media(forced-colors:active){")[1].split("\n}")[0]
    for track in ("-moz-range-track", "-webkit-slider-runnable-track"):  # A browser hides its gradient then. One rule each: it drops a whole rule with a name that it does not know.
        assert re.search(rf"^  \.input\[type=range\]::{track}\{{[^}}]*forced-color-adjust:none;[^}}]*var\(--slider-value\)", forced, re.M), track


def test_the_tabs_can_be_read_with_forced_colors_and_more_contrast():
    """Firefox reports both at once. A color that is not of the system then becomes the one for links, which can be dark blue on black."""
    code = "await look(1440, 'dark', {'forced-colors': 'active', 'prefers-contrast': 'more'}); await wait(200); return js(`const color = el => getComputedStyle(el).color; return [document.documentElement.dataset.contrast, ...new Set([...document.querySelectorAll('nav.tabs a, nav.tabs small, h1')].map(color))];`);"
    found, wrong = tour({"idle library": SCENES["idle library"]}, SERVERS, code)
    assert not wrong and len(found["idle library"]) == 2 and found["idle library"][0] == "more", (found, wrong)


# The other scenes are without motion: here a dialog moves in, and must arrive.
ARRIVE = r"""
const found = {};
for (const width of [1440, 390]) {
  await look(width, 'dark', {'prefers-reduced-motion': 'no-preference'}); await wait(400);
  found[width] = await js(`const box = document.querySelector('dialog[open]'), at = box.getBoundingClientRect(); return [getComputedStyle(box).transform, at.left >= 0 && at.right <= innerWidth && at.top >= 0 && at.bottom <= innerHeight, box.scrollWidth <= box.clientWidth];`);
}
return found;
"""


def test_a_dialog_that_moves_in_ends_whole_on_the_screen():
    names = ["log", "problems", "edit"]
    found, wrong = tour({name: SCENES[name] for name in names}, SERVERS, ARRIVE)
    assert not wrong, wrong
    assert found == {name: {width: ["none", True, True] for width in ("1440", "390")} for name in names}


def test_what_a_screen_reader_needs_to_say_it():
    page = (ui.PAGE / "index.html").read_text()
    assert 'id="alarm" class="sr-only" aria-live="assertive"' in page  # Orca with Firefox does not read a `role="alert"` that is filled later.
    boxes = (ui.PAGE / "boxes.js").read_text()
    for name in re.findall(r'aria-describedby="([\w-]+)"', page):
        assert f'id="{name}"' in page + boxes, name
    assert "<main id=\"view\" tabindex=\"-1\">" in page  # Without a name: the heading gets the focus and says it.


# The Library: its tabs, and the bar with the search. On a wide window, half of one, and a phone.
LIBRARY = r"""
const found = {};
for (const [name, width, touch] of [['wide', 1440, false], ['half', 850, false], ['phone', 390, true]]) {
  await look(width, 'light', {touch, height: 700}); await wait(100);
  found[name] = await js(`
    const $ = one => document.querySelector(one), at = one => $(one).getBoundingClientRect(), to = async tab => { location.hash = '#library' + tab; await wait(150); };
    const places = []; for (const tab of ['/attention', '/better', '/24-bit', '/vinyl', '/maintenance', '']) { await to(tab); places.push(Math.round(at('nav.tabs').top)); if ($('#check-unchecked')?.checked) throw Error('It would check less than it says.'); }
    const strip = at('nav.tabs'), icon = at('.search .icon'), field = at('.search input'), hidden = [...document.querySelectorAll('nav.tabs a')].filter(a => { const one = a.getBoundingClientRect(); return one.right > strip.right + 1 || one.bottom > strip.bottom + 1; }).length;
    const room = Object.assign(document.createElement('div'), {style: 'height:3000px'}); $('#view').append(room);
    scrollTo(0, 900); await wait(100); const stays = at('#find').top >= 0 && at('#find').top < 40 && at('#group').top < 40;
    const input = $('#find'); input.focus({preventScroll: true}); input.value = 'uno'; input.dispatchEvent(new Event('input', {bubbles: true})); await wait(200);
    const results = $('.stays').getBoundingClientRect().bottom <= [...document.querySelectorAll('h2')].find(h => h.textContent === 'Songs').getBoundingClientRect().top;
    room.remove(); input.value = ''; input.dispatchEvent(new Event('input', {bubbles: true})); await wait(100);
    return {places: new Set(places).size, hidden: hidden > 0, middle: Math.abs((icon.top + icon.bottom) - (field.top + field.bottom)) <= 2, stays, results};`);
}
// A phone that is turned still shows the chosen tab.
await look(844, 'light', {touch: true, height: 390}); await js("location.hash = '#library/maintenance'; await wait(200);"); await look(390, 'light', {touch: true, height: 844}); await wait(200);
found.turned = await js("const a = document.querySelector('nav.tabs [aria-current]').getBoundingClientRect(), all = document.querySelector('nav.tabs').getBoundingClientRect(); return a.left >= all.left && a.right <= all.right + 1;");
// The links: to a list, from the result of a check to its tool. Then the order of the albums, which stays.
await look(1440, 'light', {height: 500}); await js("location.hash = '#library/attention'; await wait(200); document.querySelector('[data-goto=Missing]').click(); await wait(100);");
const where = "const h = document.activeElement, bar = document.querySelector('.stays'); return [h.textContent, h.getBoundingClientRect().top >= (bar ? bar.getBoundingClientRect().bottom : 0) - 1 && h.getBoundingClientRect().bottom <= innerHeight];";
found.list = await js(where);
await js("location.hash = '#library/checked'; await wait(200); document.querySelector('[data-card=clean]').click(); await wait(200);"); found.tool = await js(where);
await js("location.hash = '#library'; await wait(200); const field = document.getElementById('group'); field.value = 'newest'; field.dispatchEvent(new Event('input', {bubbles: true})); await wait(200);");
await send('Page.reload'); await wait(900); found.order = await js("const now = document.getElementById('group').value; localStorage.removeItem('group'); return now;");
return found;
"""


def test_the_tabs_and_the_bar_of_the_library():
    found, wrong = tour({"idle library": SCENES["idle library"]}, SERVERS, LIBRARY)
    assert not wrong, wrong
    found, right = found["idle library"], {"places": 1, "hidden": False, "middle": True, "stays": True, "results": True}
    assert (found["wide"], found["half"], found["phone"]) == (right, right, right | {"hidden": True})  # A finger pushes the tabs.
    assert found["turned"] and found["list"] == ["Missing songs", True] and found["tool"] == ["Clean up leftover files", True] and found["order"] == "newest"


ASK_ALL = r"""
const sent = "const sent = []; const real = fetch; window.fetch = (...all) => { sent.push(String(all[0])); return real(...all); }; ";
return js(`${sent} const box = document.querySelector('dialog[open]'), title = box.querySelector('h2').textContent; box.querySelector('[data-close]').click(); await wait(200); const before = sent.filter(one => one.includes('/api/queue')).length;
  document.querySelector('[data-many]').click(); await wait(200); document.querySelector('dialog[open] [data-yes]').click(); await wait(300); return [title, before, sent.filter(one => one.includes('/api/queue')).length];`);
"""


def test_all_copies_are_asked_first():
    found, wrong = tour({"ask for all": SCENES["ask for all"]}, SERVERS, ASK_ALL)
    assert not wrong and found == {"ask for all": ["Download 2 songs?", 0, 1]}, (found, wrong)
