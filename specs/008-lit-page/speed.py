"""Times the page with made-up albums in Chromium: `uv run python specs/008-lit-page/speed.py [ALBUMS]`. Needs Node."""

import json
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).parents[2]
sys.path[:0] = [str(ROOT / "tests"), str(ROOT / "src")]

from page_browser import BROWSER, chromium, serve  # noqa: E402
from test_accessibility import MUSIC, RECENT, STATE  # noqa: E402

COUNT = int(sys.argv[1]) if len(sys.argv) > 1 else 3000
ROUNDS = 5
LIMITS = {"search": 110, "clear": 110, "nothing new": 110}  # All others: 330.
ALBUMS = [STATE["albums"][0] | {"id": i, "album": f"{('Blue', 'Night', 'River', 'Stone')[i % 4]} {i}", "artist": f"Artist {i * 7919 % max(1, COUNT // 4):04d}", "artistId": None,
                                "year": 1960 + i * 31 % 65, "folder": f"/lib/{i}"} for i in range(1, COUNT + 1)]
ANSWERS = {"/cover": "none", "/api/recent": RECENT, "/api/discover": MUSIC, "/api/state": STATE | {"albums": ALBUMS, "settings": {"path": "/c", "auto": False, "values": {"library": "/lib", "source": "/in"}},
                             "job": STATE["job"] | {"running": False, "waiting": [], "request": None}}}
DRIVER = """
const [, port, url, rounds, count] = process.argv, wait = ms => new Promise(go => setTimeout(go, ms));
const tab = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(one => one.type === 'page');
const ws = new WebSocket(tab.webSocketDebuggerUrl), open = {}; let id = 0;
await new Promise(go => ws.onopen = go);
ws.onmessage = ({data}) => { const answer = JSON.parse(data); open[answer.id]?.(answer.result); };
const send = (method, params = {}) => new Promise(go => { open[++id] = go; ws.send(JSON.stringify({id, method, params})); });
const js = async code => { const {result, exceptionDetails: wrong} = await send('Runtime.evaluate', {expression: `(async () => {${code}})()`, awaitPromise: true, returnByValue: true}); if (wrong) throw Error(wrong.exception?.description); return result.value; };
await send('Page.navigate', {url});
while (!await js(`return !!document.querySelector('.tile')`).catch(() => false)) await wait(50);
await wait(800);
// Until the page is painted, from the event that a press or a key makes. A message comes right after the frame, a timer only after the next part of the albums. `done` guards against a step that did nothing.
const time = (act, done) => js(`const start = performance.now(); ${act}; while (!(${done})) { if (performance.now() - start > 5000) throw Error(${JSON.stringify(act)} + ": nothing came"); await new Promise(go => setTimeout(go)); }
  await new Promise(go => requestAnimationFrame(() => { const {port1, port2} = new MessageChannel(); port1.onmessage = go; port2.postMessage(0); })); return performance.now() - start;`);
const set = (field, value) => `const el = document.getElementById('${field}'); el.value = '${value}'; el.dispatchEvent(new Event('input', {bubbles: true}))`;
const tiles = `document.querySelectorAll('#view .fold:not([data-away]) .tile').length`, all = Number(count), title = text => `document.querySelector('#view .fold:not([data-away]) .group h2')?.textContent.startsWith('${text}')`;
// The first albums, which fill the screen: the clock stops when these are right. Asking for places would cost time of its own. The others have 5 seconds to arrive.
const seen = `[...document.querySelectorAll('#view .fold:not([data-away]) .tile b')].slice(0, 20).map(el => el.textContent)`;
const arrive = async number => { const from = Date.now(); while (await js(`return ${tiles}`) !== number) { if (Date.now() - from > 5000) throw Error(`${await js(`return ${tiles}`)} albums instead of ${number}`); await wait(20); } return Date.now() - from; };
await arrive(all);
const first = JSON.stringify(await js(`return ${seen}`)), whole = `JSON.stringify(${seen}) === ${JSON.stringify(first)}`, rivers = await js(`return [...document.querySelectorAll('#view .tile b')].filter(el => el.textContent.startsWith('River')).length`);
const steps = {search: [set('find', 'river'), `${seen}.length && ${seen}.every(name => name.startsWith('River'))`, rivers], clear: [set('find', ''), whole, all], 'group by decade': [set('group', 'decade'), title('19') + ' || ' + title('20'), all],
  'group by artist': [set('group', 'artist'), whole, all], 'nothing new': [set('group', 'artist'), 'true', all], 'to Settings': [`location.hash = '#settings'`, `document.getElementById('settings')`], 'to Needs attention': [`location.hash = '#library/attention'`, `document.querySelector('#view .item')`],
  'to an album': [`location.hash = '#album/1'`, `document.querySelector('#view table.songs')`], 'to Inbox': [`location.hash = '#inbox'`, `document.getElementById('inbox')`],
  'to Discover': [`location.hash = '#discover'`, `document.getElementById('artist')`], 'to Playlists': [`location.hash = '#playlists'`, `document.querySelector('[data-tool=playlist]')`], 'to Library': [`location.hash = '#library'`, whole, all]};
const took = {}, rest = {};
for (let round = 0; round < rounds; round++) for (const [name, [act, done, number]] of Object.entries(steps)) { (took[name] ??= []).push(await time(act, done)); if (number) (rest[name] ??= []).push(await arrive(number).catch(error => { throw Error(`${name}, round ${round + 1}: ${error.message}`); })); await wait(300); }
console.log(JSON.stringify([took, rest]));
process.exit(0);
"""


if not BROWSER or not shutil.which("node"):
    sys.exit("This needs Chromium and Node.")
with serve(ANSWERS) as url, chromium(BROWSER, "--window-size=1440,1000") as port:
    took, rest = json.loads(subprocess.run(["node", "--input-type=module", "-e", DRIVER, port, f"{url}#library", str(ROUNDS), str(COUNT)], stdout=subprocess.PIPE, text=True, timeout=120, check=True).stdout)
print(f"{COUNT} albums, {ROUNDS} rounds, milliseconds until the first screen is painted")
over = False
for step, times in took.items():
    times.sort()
    median, limit = times[len(times) // 2], LIMITS.get(step, 330)
    over |= median > limit
    print(f"{step:16} median {median:4.0f}   from {times[0]:4.0f} to {times[-1]:4.0f}   limit {limit}{'   OVER' if median > limit else ''}{f'   the others at most {max(rest[step])} later' if step in rest else ''}")
sys.exit(over)
