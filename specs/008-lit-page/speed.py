"""Times the page with made-up albums in Chromium: `uv run python specs/008-lit-page/speed.py [ALBUMS]`. Needs Node."""

import http.server
import json
import shutil
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

ROOT = Path(__file__).parents[2]
sys.path[:0] = [str(ROOT / "tests"), str(ROOT / "src")]

from test_accessibility import MUSIC, RECENT, STATE  # noqa: E402
from test_redraw import BROWSER  # noqa: E402

from groovedex import ui  # noqa: E402

COUNT = int(sys.argv[1]) if len(sys.argv) > 1 else 3000
ROUNDS = 5
LIMITS = {"search": 110, "clear": 110, "nothing new": 110}  # All others: 330.
ALBUMS = [STATE["albums"][0] | {"id": i, "album": f"{('Blue', 'Night', 'River', 'Stone')[i % 4]} {i}", "artist": f"Artist {i * 7919 % max(1, COUNT // 4):04d}", "artistId": None,
                                "year": 1960 + i * 31 % 65, "folder": f"/lib/{i}"} for i in range(1, COUNT + 1)]
ANSWER = json.dumps(STATE | {"albums": ALBUMS, "settings": {"path": "/c", "auto": False, "values": {"library": "/lib", "source": "/in"}},
                             "job": STATE["job"] | {"running": False, "waiting": [], "request": None}}).encode()
ANSWERS = {"/api/state": ANSWER, "/api/recent": json.dumps(RECENT).encode(), "/api/discover": json.dumps(MUSIC).encode()}
DRIVER = """
const [, port, url, rounds] = process.argv, wait = ms => new Promise(go => setTimeout(go, ms));
const tab = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(one => one.type === 'page');
const ws = new WebSocket(tab.webSocketDebuggerUrl), open = {}; let id = 0;
await new Promise(go => ws.onopen = go);
ws.onmessage = ({data}) => { const answer = JSON.parse(data); open[answer.id]?.(answer.result); };
const send = (method, params = {}) => new Promise(go => { open[++id] = go; ws.send(JSON.stringify({id, method, params})); });
const js = async code => { const {result, exceptionDetails: wrong} = await send('Runtime.evaluate', {expression: `(async () => {${code}})()`, awaitPromise: true, returnByValue: true}); if (wrong) throw Error(wrong.exception?.description); return result.value; };
await send('Page.navigate', {url});
while (!await js(`return !!document.querySelector('.tile')`).catch(() => false)) await wait(50);
await wait(800);
// Until the page is painted, from the event that a press or a key makes. `done` guards against a step that did nothing.
const time = (act, done) => js(`const start = performance.now(); ${act}; while (!(${done})) { if (performance.now() - start > 5000) throw Error(${JSON.stringify(act)} + ": nothing came"); await new Promise(go => setTimeout(go)); }
  await new Promise(go => requestAnimationFrame(() => setTimeout(go))); return performance.now() - start;`);
const set = (field, value) => `const el = document.getElementById('${field}'); el.value = '${value}'; el.dispatchEvent(new Event('input', {bubbles: true}))`;
const tiles = `document.querySelectorAll('#view .tile').length`, all = await js(`return ${tiles}`), title = text => `document.querySelector('#view .group h2')?.textContent.startsWith('${text}')`;
const steps = {search: [set('find', 'river'), `${tiles} < ${all}`], clear: [set('find', ''), `${tiles} === ${all}`], 'group by decade': [set('group', 'decade'), title('19') + ' || ' + title('20')],
  'group by artist': [set('group', 'artist'), title('Artist')], 'nothing new': [set('group', 'artist'), 'true'], 'to Settings': [`location.hash = '#settings'`, `document.getElementById('settings')`], 'to Needs attention': [`location.hash = '#library/attention'`, `document.querySelector('#view .item')`],
  'to an album': [`location.hash = '#album/1'`, `document.querySelector('#view table.songs')`], 'to Inbox': [`location.hash = '#inbox'`, `document.getElementById('inbox')`],
  'to Discover': [`location.hash = '#discover'`, `document.getElementById('artist')`], 'to Playlists': [`location.hash = '#playlists'`, `document.querySelector('[data-tool=playlist]')`], 'to Library': [`location.hash = '#library'`, `${tiles} === ${all}`]};
const took = {};
for (let round = 0; round < rounds; round++) for (const [name, [act, done]] of Object.entries(steps)) { (took[name] ??= []).push(await time(act, done)); await wait(300); }
console.log(JSON.stringify(took));
process.exit(0);
"""


class Page(http.server.BaseHTTPRequestHandler):
    def do_GET(self):  # noqa: N802
        path = self.path.split("?")[0]
        name, kind = ui.PAGE_FILES.get(path, ("", "application/json"))
        body = (ui.PAGE / name).read_bytes() if name else ANSWERS.get(path, b"{}")
        self.send_response(404 if path == "/cover" else 200)
        for key, value in (("Content-Type", kind), ("Content-Length", len(body)), ("Content-Security-Policy", ui.POLICY)):
            self.send_header(key, str(value))
        self.end_headers()
        self.wfile.write(body)

    do_POST = do_GET  # noqa: N815

    def log_message(self, *_):
        pass


if not BROWSER or not shutil.which("node"):
    sys.exit("This needs Chromium and Node.")
server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Page)
threading.Thread(target=server.serve_forever, daemon=True).start()
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profile:
    browser = subprocess.Popen([BROWSER, "--headless=new", "--no-sandbox", f"--user-data-dir={profile}", "--remote-debugging-port=0", "--window-size=1440,1000", "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        port, until = Path(profile, "DevToolsActivePort"), time.monotonic() + 20
        while not (port.exists() and port.read_text()):
            if time.monotonic() > until:
                sys.exit("Chromium did not start.")
            time.sleep(0.05)
        took = json.loads(subprocess.run(["node", "--input-type=module", "-e", DRIVER, port.read_text().split()[0], f"http://127.0.0.1:{server.server_address[1]}/#library", str(ROUNDS)],
                                         stdout=subprocess.PIPE, text=True, timeout=120, check=True).stdout)
    finally:
        browser.terminate()
        browser.wait()
print(f"{COUNT} albums, {ROUNDS} rounds, milliseconds until painted")
over = False
for step, times in took.items():
    times.sort()
    median, limit = times[len(times) // 2], LIMITS.get(step, 330)
    over |= median > limit
    print(f"{step:16} median {median:4.0f}   from {times[0]:4.0f} to {times[-1]:4.0f}   limit {limit}{'   OVER' if median > limit else ''}")
sys.exit(over)
