"""Can everyone use the page? Every scene in Chromium, held against the limits of "Everyone can use it" in UI-GUIDELINES.md."""

import fcntl
import json
import os
import shutil

import pytest
from page_browser import BROWSER, tour
from page_scenes import SCENES, SERVERS

pytestmark = pytest.mark.skipif(not BROWSER or not shutil.which("node"), reason="needs Chromium and Node")

# Runs in the page. Each function gives back what is below its limit.
MEASURE = r"""
window.measure = (() => {
  const name = el => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + [...el.classList].map(one => '.' + one).join('') + (el.dataset.variant ? `[${el.dataset.variant}]` : ''), text = el => `${name(el)} "${(el.innerText || el.value || el.getAttribute('aria-label') || '').trim().slice(0, 24)}"`;
  const up = function* (el) { for (; el; el = el.parentElement) yield el; };
  // In a dialog only the dialog counts: the page behind it cannot be used.
  const all = () => [...(document.querySelector('dialog[open]') || document.body).querySelectorAll('*')].filter(el => el.checkVisibility({opacityProperty: true, visibilityProperty: true}) && !el.closest('[inert],[data-away],.sr-only,option,datalist') && el.getClientRects().length);
  const paint = document.createElement('canvas').getContext('2d', {willReadFrequently: true}); paint.canvas.width = paint.canvas.height = 1;
  const seen = layers => { paint.globalAlpha = 1; paint.fillStyle = 'white'; paint.fillRect(0, 0, 1, 1); for (const [color, alpha = 1] of layers) { paint.globalAlpha = alpha; paint.fillStyle = color; paint.fillRect(0, 0, 1, 1); } return [...paint.getImageData(0, 0, 1, 1).data]; };
  const light = ([r, g, b]) => { const [x, y, z] = [r, g, b].map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * x + .7152 * y + .0722 * z; };
  const contrast = (a, b) => { const [low, high] = [light(a), light(b)].sort((p, q) => p - q); return (high + .05) / (low + .05); };
  // What is behind an element, from the page to itself. The chosen tab has its color on ::before.
  const behind = el => [...up(el)].reverse().flatMap(one => [[getComputedStyle(one).backgroundColor], ...(one.matches('nav a[aria-current]') ? [[getComputedStyle(one, '::before').backgroundColor]] : [])]);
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
      const sentence = getComputedStyle(el).display === 'inline' && says(el.parentElement), box = (el.matches('[type=checkbox],[type=radio],[type=file]') && el.closest('label') || el).getBoundingClientRect();
      return !sentence && Math.min(box.width, box.height) < least - .5 ? [`${text(el)} ${Math.round(box.width)}x${Math.round(box.height)}`] : []; }),
    wide: () => { const clipped = el => [...up(el.parentElement)].some(one => getComputedStyle(one).overflowX !== 'visible');
      return document.documentElement.scrollWidth > innerWidth ? [`page ${document.documentElement.scrollWidth}`, ...all().filter(el => el.getBoundingClientRect().right > innerWidth + 1 && !clipped(el)).map(text)] : []; },
    // Text that its own box or one around it cuts off, without a way to scroll there.
    cut: () => all().filter(el => says(el) && !el.matches('select,.art *')).flatMap(el => { const range = document.createRange(); range.selectNodeContents(el); const mine = range.getBoundingClientRect();
      for (const one of up(el)) { const style = getComputedStyle(one), box = one.getBoundingClientRect(); if (style.position === 'fixed' && one !== el) break;
        const x = ['hidden', 'clip'].includes(style.overflowX), y = ['hidden', 'clip'].includes(style.overflowY); if (one.matches('html,body')) break;
        if (/auto|scroll/.test(style.overflowX + style.overflowY)) break;
        if (x && (mine.right > box.right + 1.5 || mine.left < box.left - 1.5) || y && (mine.bottom > box.bottom + 3 || mine.top < box.top - 3)) return [`${text(el)} in ${name(one)}`]; }
      return []; }),
    sizes: () => all().filter(says).map(el => [text(el), parseFloat(getComputedStyle(el).fontSize)]),
  };
})();
"""
VISIT = r"""
const found = {}, ask = code => js(`return ${code};`), rest = () => js('await new Promise(go => requestAnimationFrame(() => requestAnimationFrame(go))); await wait(60);');
await send('Runtime.evaluate', {expression: more});
for (const theme of ['light', 'dark']) { await look(1440, theme); await rest(); found[`texts ${theme}`] = await ask('measure.texts()'); found[`edges ${theme}`] = await ask('measure.edges()'); }
await look(1440, 'light'); await rest(); found.mouse = await ask('measure.targets(24)');
await look(390, 'light', {touch: true}); await rest(); found.coarse = await ask("matchMedia('(pointer: coarse)').matches"); found.touch = await ask('measure.targets(44)');
await look(320, 'light'); await rest(); found.wide = await ask('measure.wide()'); found['cut 320'] = await ask('measure.cut()');
for (const width of [1440, 390]) {
  await look(width, 'light'); await rest(); const before = await ask('measure.sizes()');
  await js("document.documentElement.style.fontSize = '200%'"); await rest();
  const after = await ask('measure.sizes()'); found[`small ${width}`] = before.filter(([, size], at) => !(after[at]?.[1] >= size * 1.99)).map(([name]) => name);
  found[`cut large ${width}`] = await ask('measure.cut()'); found[`wide large ${width}`] = await ask('measure.wide()');
  await js(`document.documentElement.style.fontSize = ''; const sheet = new CSSStyleSheet(); sheet.replaceSync('*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}'); document.adoptedStyleSheets = [sheet];`); await rest();
  found[`cut apart ${width}`] = await ask('measure.cut()'); await js('document.adoptedStyleSheets = [];');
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


def later(*names: str, task: str):
    return [pytest.param(name, marks=pytest.mark.xfail(strict=True, reason=f"{task} of specs/009-polish/tasks.md")) for name in names]


@pytest.mark.parametrize("what", [
    *later("texts light", "texts dark", task="T004"), "edges light", "edges dark", *later("mouse", "touch", task="T008"), *later("wide", "cut 320", task="T007"),
    *later("small 1440", "small 390", task="T005"), "cut large 1440", "wide large 1440", *later("cut large 390", "wide large 390", task="T006"), "cut apart 1440", "cut apart 390"])
def test_everyone_can_use_it(found, what):
    below = {}
    for scene, limits in found.items():
        for one in limits[what]:
            below.setdefault(one, []).append(scene)
    assert not below, "\n".join(f"{one}: {len(scenes)} scenes, such as {scenes[0]}" for one, scenes in sorted(below.items(), key=lambda item: -len(item[1]))[:40])


def test_a_touch_screen_is_one(found):
    """Else the sizes for fingers were not measured."""
    assert all(limits["coarse"] for limits in found.values())
