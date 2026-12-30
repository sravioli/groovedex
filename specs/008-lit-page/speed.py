"""Times the page with made-up albums: `uv run python specs/008-lit-page/speed.py [ALBUMS] [chromium|firefox]`. Without a browser, in both. Needs Node."""

import contextlib
import json
import shutil
import socket
import struct
import subprocess
import sys
import tempfile
import zlib
from pathlib import Path

ROOT = Path(__file__).parents[2]
sys.path[:0] = [str(ROOT / "tests"), str(ROOT / "src")]

from page_browser import BROWSER, chromium, serve  # noqa: E402
from test_accessibility import MUSIC, RECENT, STATE  # noqa: E402

COUNT = next((int(one) for one in sys.argv[1:] if one.isdigit()), 3000)
WHICH = [one for one in sys.argv[1:] if one in ("chromium", "firefox")] or ["chromium", "firefox"]
ROUNDS = 3


def part(kind: bytes, data: bytes) -> bytes:
    return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))


COVER = b"\x89PNG\r\n\x1a\n" + part(b"IHDR", struct.pack(">IIBBBBB", 300, 300, 8, 2, 0, 0, 0)) + part(b"IDAT", zlib.compress((b"\0" + bytes((90, 60, 140)) * 300) * 300)) + part(b"IEND", b"")
LIMITS = {"search": 110, "clear": 110, "nothing new": 110}  # All others: 330.
ALBUMS = [STATE["albums"][0] | {"id": i, "album": f"{('Blue', 'Night', 'River', 'Stone')[i % 4]} {i}", "artist": f"Artist {i * 7919 % max(1, COUNT // 4):04d}", "artistId": None,
                                "year": 1960 + i * 31 % 65, "quality": "24-bit/96 kHz" if i % 3 else "16-bit/44.1 kHz", "vinyl": i % 10 == 0, "folder": f"/lib/{i}"} for i in range(1, COUNT + 1)]
ANSWERS = {"/cover": COVER, "/api/recent": RECENT, "/api/discover": MUSIC, "/api/state": STATE | {"albums": ALBUMS, "settings": {"path": "/c", "auto": False, "values": {"library": "/lib", "source": "/in"}},
                             "job": STATE["job"] | {"running": False, "waiting": [], "request": None}}}
DRIVER = """
const [, kind, port, url, rounds, count] = process.argv, wait = ms => new Promise(go => setTimeout(go, ms)), open = {}; let ws, id = 0, js;
const connect = async address => { ws = new WebSocket(address); await new Promise((go, no) => { ws.onopen = go; ws.onerror = no; }); ws.onmessage = ({data}) => { const answer = JSON.parse(data); open[answer.id]?.(answer); }; };
const send = (method, params = {}) => new Promise((go, no) => { open[++id] = answer => answer.error ? no(Error(answer.message || JSON.stringify(answer.error))) : go(answer.result); ws.send(JSON.stringify({id, method, params})); });
const code = text => `(async () => JSON.stringify(await (async () => {${text}})() ?? null))()`;
if (kind === 'chromium') {
  const tab = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(one => one.type === 'page');
  await connect(tab.webSocketDebuggerUrl);
  js = async text => { const {result, exceptionDetails: wrong} = await send('Runtime.evaluate', {expression: code(text), awaitPromise: true, returnByValue: true}); if (wrong) throw Error(wrong.exception?.description); return JSON.parse(result.value); };
  await send('Page.navigate', {url});
} else {
  for (let left = 100; ; left--) try { await connect(`ws://127.0.0.1:${port}/session`); break; } catch (error) { if (!left) throw error; await wait(100); }
  await send('session.new', {capabilities: {}});
  const {context} = (await send('browsingContext.getTree')).contexts[0];
  js = async text => { const answer = await send('script.evaluate', {expression: code(text), target: {context}, awaitPromise: true}); if (answer.type === 'exception') throw Error(answer.exceptionDetails.text); return JSON.parse(answer.result.value); };
  await send('browsingContext.setViewport', {context, viewport: {width: 1440, height: 1000}});
  await send('browsingContext.navigate', {context, url, wait: 'complete'});
}
const tile = '#view .fold:not([data-away]) .tile';
while (!await js(`return !!document.querySelector('.tile')`).catch(() => false)) await wait(50);
// `change`: the change from one page to the next that runs, with its motion.
await js(`const real = document.startViewTransition?.bind(document); if (real) document.startViewTransition = work => window.change = real(work); window.soon = () => new Promise(go => { const {port1, port2} = new MessageChannel(); port1.onmessage = go; port2.postMessage(0); });`);
// Until the page is painted, from the event that a press or a key makes, and until its motion is over. A message comes right after the frame, a timer only after the next part of the albums. `done` guards against a step that did nothing.
const time = (act, done) => js(`window.change = null; const start = performance.now(); ${act}; while (!(${done})) { if (performance.now() - start > 5000) throw Error(${JSON.stringify(act)} + ': nothing came'); await soon(); }
  const {ready, finished} = window.change || {}; await ready?.catch(() => {}); await new Promise(go => requestAnimationFrame(go)); await soon(); const seen = performance.now() - start; await finished; return [seen, finished ? performance.now() - start : null];`);
const set = (field, value) => `const el = document.getElementById('${field}'); el.value = '${value}'; el.dispatchEvent(new Event('input', {bubbles: true}))`;
const tiles = `document.querySelectorAll('${tile}').length`, all = Number(count), title = text => `document.querySelector('#view .fold:not([data-away]) .group h2')?.textContent.startsWith('${text}')`;
// The first albums, which fill the screen: the clock stops when these are right. Asking for places would cost time of its own. The others have 5 seconds to arrive.
const seen = `[...document.querySelectorAll('${tile} b')].slice(0, 20).map(el => el.textContent)`;
const arrive = async number => { const from = Date.now(); while (await js(`return ${tiles}`) !== number) { if (Date.now() - from > 5000) throw Error(`${await js(`return ${tiles}`)} albums instead of ${number}`); await wait(20); } return Date.now() - from; };
await arrive(all); await wait(500);
const first = JSON.stringify(await js(`return ${seen}`)), whole = `JSON.stringify(${seen}) === ${JSON.stringify(first)}`, rivers = await js(`return [...document.querySelectorAll('${tile} b')].filter(el => el.textContent.startsWith('River')).length`);
const go = page => `location.hash = '#${page}'`, there = `document.querySelectorAll('${tile}')[${Math.min(500, all >> 1)}]`, tab = name => [go(`library/${name}`), `document.querySelector('nav.tabs [aria-current]')?.getAttribute('href') === '#library/${name}'`];
const steps = {search: [set('find', 'river'), `${seen}.length && ${seen}.every(name => name.startsWith('River'))`, rivers], clear: [set('find', ''), whole, all], 'group by decade': [set('group', 'decade'), title('19') + ' || ' + title('20'), all],
  'group by artist': [set('group', 'artist'), whole, all], 'nothing new': [set('group', 'artist'), 'true', all], 'open an album': [`${there}.querySelector('a').click()`, `document.querySelector('#view table.songs')`, 0, `${there}.scrollIntoView({block: 'center'})`],
  'back to the list': [`document.querySelector('.back').click()`, `${tiles}`, all], 'tab 24-bit': tab('24-bit'), 'tab Vinyl': tab('vinyl'), 'tab Attention': tab('attention'), 'tab Maintenance': tab('maintenance'), 'tab All': [go('library'), whole, all],
  'to Settings': [go('settings'), `document.getElementById('settings-form')`], 'to Inbox': [go('inbox'), `document.getElementById('find-inbox')`], 'to Discover': [go('discover'), `document.getElementById('artist')`],
  'to Playlists': [go('playlists'), `document.querySelector('[data-tool=playlist]')`], 'to Library': [go('library'), whole, all]};
const took = {}, rest = {}, over = {};
for (let round = 0; round < rounds; round++) for (const [name, [act, done, number, before]] of Object.entries(steps)) {
  if (before) { await js(before); await wait(300); }
  const [painted, end] = await time(act, done); (took[name] ??= []).push(painted); if (end) (over[name] ??= []).push(end);
  if (number) (rest[name] ??= []).push(await arrive(number).catch(error => { throw Error(`${name}, round ${round + 1}: ${error.message}`); }));
  await wait(300);
}
console.log(JSON.stringify([took, rest, over]));
process.exit(0);
"""


@contextlib.contextmanager
def firefox():
    """The port where Firefox listens for commands. With a profile of its own: the one of the person stays as it is."""
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profile, socket.socket() as free:
        free.bind(("127.0.0.1", 0))
        port = str(free.getsockname()[1])
        free.close()
        browser = subprocess.Popen(["firefox", "--headless", "--no-remote", "--profile", profile, f"--remote-debugging-port={port}", "about:blank"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            yield port
        finally:
            browser.terminate()
            browser.wait()


def median(times: list) -> float:
    return sorted(times)[len(times) // 2]


if not shutil.which("node") or "chromium" in WHICH and not BROWSER or "firefox" in WHICH and not shutil.which("firefox"):
    sys.exit("This needs Node, Chromium and Firefox. Name the browser that you have.")
late = False
for which in WHICH:
    with serve(ANSWERS) as url, (chromium(BROWSER, "--window-size=1440,1000") if which == "chromium" else firefox()) as port:
        took, rest, over = json.loads(subprocess.run(["node", "--input-type=module", "-e", DRIVER, which, port, f"{url}#library", str(ROUNDS), str(COUNT)], stdout=subprocess.PIPE, text=True, timeout=120, check=True).stdout)
    print(f"{which}, {COUNT} albums, {ROUNDS} rounds, milliseconds until the first screen is painted")
    for step, times in took.items():
        limit = LIMITS.get(step, 330)
        late |= median(times) > limit
        more = (f"   its motion ends at {median(over[step]):.0f}" if step in over else "") + (f"   the others at most {max(rest[step])} later" if step in rest else "")
        print(f"{step:16} median {median(times):4.0f}   from {min(times):4.0f} to {max(times):4.0f}   limit {limit}{'   OVER' * (median(times) > limit)}{more}")
sys.exit(late)
