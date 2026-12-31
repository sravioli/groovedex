"""The page with made-up answers, for a real browser. Nothing is loaded from the network."""

import contextlib
import http.server
import json
import os
import re
import shutil
import subprocess
import tempfile
import threading
import time
from html import unescape
from pathlib import Path

from groovedex import ui

BROWSER = next(filter(None, map(shutil.which, ("chromium", "chromium-browser", "google-chrome"))), None)
PIXEL = b'<svg xmlns="http://www.w3.org/2000/svg" width="250" height="250"><rect width="250" height="250" fill="#4a7"/><circle cx="125" cy="125" r="80" fill="#fc5"/></svg>'


@contextlib.contextmanager
def serve(answers: dict, checks: str = ""):
    """The address of the page. `answers`: by path, a value, or a function that gets the query and the body. A text is an error, and bytes are sound or a picture. `checks`: a script that runs in the page."""
    class Page(http.server.BaseHTTPRequestHandler):
        def answer(self, body: bytes, kind: str = "application/json", status: int = 200) -> None:
            self.send_response(status)
            for name, value in (("Content-Type", kind), ("Content-Length", len(body)), ("Content-Security-Policy", ui.POLICY)):
                self.send_header(name, str(value))
            self.end_headers()
            self.wfile.write(body)

        def do_GET(self):  # noqa: N802
            path, _, query = self.path.partition("?")
            sent = json.loads(self.rfile.read(int(self.headers.get("Content-Length") or 0)) or "{}")
            if path in ui.PAGE_FILES:
                name, kind = ui.PAGE_FILES[path]
                body = (ui.PAGE / name).read_bytes()
                return self.answer(body.replace(b"</body>", b'<script type="module" src="/checks.js"></script></body>') if path == "/" and checks else body, kind)
            if path == "/checks.js":
                return self.answer(checks.encode(), "text/javascript")
            if path in ("/cover", "/spectrum") and path not in answers:
                return self.answer(PIXEL, "image/svg+xml") if query.startswith(("id=1", "path=")) else self.answer(b"", status=404)
            found = answers.get(path, {})
            found = found(query, sent) if callable(found) else found
            if isinstance(found, bytes):
                return self.answer(found, "image/png" if found.startswith(b"\x89PNG") else "audio/wav")
            failed = isinstance(found, str) and path != "/api/auto-log"  # A text stands for an error. Only a log is a text itself.
            return self.answer(json.dumps({"error": found} if failed else found).encode(), status=400 if failed else 200)

        do_POST = do_GET  # noqa: N815

        def log_message(self, *_):
            pass

    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Page)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        yield f"http://127.0.0.1:{server.server_address[1]}/"
    finally:
        server.shutdown()
        server.server_close()


@contextlib.contextmanager
def chromium(program: str, *more: str):
    """The port where Chromium listens for commands."""
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profile:
        browser = subprocess.Popen([program, "--headless=new", "--no-sandbox", "--disable-gpu", "--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1", f"--user-data-dir={profile}", "--remote-debugging-port=0", *more, "about:blank"],
                                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            port, until = Path(profile, "DevToolsActivePort"), time.monotonic() + 20
            while not (port.exists() and port.read_text()):
                if time.monotonic() > until:
                    raise TimeoutError("Chromium did not start.")
                time.sleep(0.05)
            yield port.read_text().split()[0]
        finally:
            browser.terminate()
            browser.wait()

SAY = "for (const kind of ['error', 'unhandledrejection']) addEventListener(kind, event => { document.title = event.reason || event.message; });\n"


def checked(tmp_path, address, checks, answers, motion=False):
    """What the script `checks` found out on the page: it leaves it in the title."""
    # The page asks for the job by itself. Without an answer, it says so in the middle of the checks.
    if isinstance(state := answers.get("/api/state"), dict) and "job" in state:
        answers = {"/api/job": state["job"]} | answers
    # Motion needs the real time, as nothing is drawn in the virtual one: a picture that comes last keeps Chromium waiting.
    patience = 110 if os.environ.get("CI") else 50  # The computers of GitHub are slower, and run four tests at a time.
    over, time = threading.Event(), [] if motion else ["--force-prefers-reduced-motion", "--virtual-time-budget=8000"]
    if motion:
        answers = answers | {"/over": lambda *_: over.set() or {}, "/last": lambda *_: over.wait(patience) and {}}
        checks = "document.body.append(Object.assign(new Image(), {src: '/last'})); new MutationObserver(() => { if (document.title[0] === '{' || document.title.includes('Error')) { const said = document.title; Object.defineProperty(document, 'title', {get: () => said, set() {}}); fetch('/over'); } }).observe(document.querySelector('title'), {childList: true});\n" + checks
    with serve(answers, SAY + checks) as url:
        shown = subprocess.run([BROWSER, "--headless=new", "--no-sandbox", "--disable-gpu", "--autoplay-policy=no-user-gesture-required", "--mute-audio", *time, f"--user-data-dir={tmp_path / 'profile'}", "--dump-dom", url + address],
                               capture_output=True, text=True, timeout=patience + 10, check=True).stdout
    title = unescape(re.search("<title>(.*?)</title>", shown, re.DOTALL)[1])
    assert title.startswith("{"), title  # Else the checks did not come to their end.
    return json.loads(title)


# Opens scenes of page_scenes.py, six at once, and does in each what `visit` says. `look` sets the width, the theme, touch, and what the computer asks for, such as {"forced-colors": "active"}.
DRIVER = r"""
import {writeFileSync} from 'node:fs';
const [, port, scenes, servers, out, code, more, tabs] = process.argv, wait = ms => new Promise(go => setTimeout(go, ms)), left = Object.entries(JSON.parse(scenes)), urls = JSON.parse(servers), wrong = [], tried = {}, told = {}, visit = Object.getPrototypeOf(async () => {}).constructor('{scene, send, js, look, wait, writeFileSync, more}', code);
// The clock stands still at one moment, but time goes on for the timers. Sound neither loads nor fails.
const FIRST = `{ const Real = Date, now = 1766750400000; Date = class extends Real { constructor(...all) { super(...(all.length ? all : [now])); } static now() { return now; } };
  HTMLMediaElement.prototype.play = async () => {}; Object.defineProperty(HTMLMediaElement.prototype, 'src', {set() {}}); }`;
const LATER = `const wait = ms => new Promise(go => setTimeout(go, ms)), until = async done => { for (let i = 0; i < 100 && !done(); i++) await wait(50); if (!done()) throw Error('Nothing came: ' + done); };`;
// A window for each: Chromium may never draw a tab that is behind another one.
const newWindow = async () => {
  const browser = new WebSocket((await (await fetch(`http://127.0.0.1:${port}/json/version`)).json()).webSocketDebuggerUrl);
  await new Promise(go => browser.onopen = go);
  const made = new Promise(go => browser.onmessage = ({data}) => go(JSON.parse(data).result.targetId));
  browser.send(JSON.stringify({id: 1, method: 'Target.createTarget', params: {url: 'about:blank', newWindow: true}}));
  return made.finally(() => browser.close());
};
async function worker() {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/devtools/page/${await newWindow()}`), open = {};
  let id = 0, name = '';
  await new Promise(go => ws.onopen = go);
  ws.onmessage = ({data}) => { const answer = JSON.parse(data); if (answer.method === 'Runtime.exceptionThrown') wrong.push(`${name}: ${answer.params.exceptionDetails.exception?.description || answer.params.exceptionDetails.text}`); open[answer.id]?.(answer); };
  const send = (method, params = {}) => new Promise((go, stop) => { setTimeout(() => stop(Error(`${method}: no answer`)), process.env.CI ? 60000 : 10000); open[++id] = answer => answer.error ? stop(Error(`${method}: ${answer.error.message}`)) : go(answer.result); ws.send(JSON.stringify({id, method, params})); });
  const js = async code => { const {result, exceptionDetails: bad} = await send('Runtime.evaluate', {expression: `(async () => {${LATER}${code}})()`, awaitPromise: true, returnByValue: true}); if (bad) throw Error(`${name}: ${bad.exception?.description}`); return result.value; };
  for (const domain of ['Page', 'Runtime', 'Accessibility']) await send(`${domain}.enable`);
  await send('Page.addScriptToEvaluateOnNewDocument', {source: FIRST});
  await send('Emulation.setTimezoneOverride', {timezoneId: 'UTC'}); await send('Emulation.setFocusEmulationEnabled', {enabled: true});
  const set = {}, change = (method, params) => { const text = JSON.stringify(params); if (set[method] !== text) { set[method] = text; return send(method, params); } }; // Each one makes Chromium compute all styles again, also when nothing is new.
  const look = (width, theme, {touch = false, height = 1000, ...media} = {}) => Promise.all([change('Emulation.setDeviceMetricsOverride', {width, height, deviceScaleFactor: 1, mobile: touch}), change('Emulation.setTouchEmulationEnabled', {enabled: touch}),
    change('Emulation.setEmulatedMedia', {features: Object.entries({'prefers-color-scheme': theme, 'prefers-reduced-motion': 'reduce', 'prefers-contrast': 'no-preference', 'forced-colors': 'none', ...media}).map(([name, value]) => ({name, value}))})]);
  while (left.length) {
    const [scene, [server, address, steps]] = left.shift();
    name = scene; tried[scene] = (tried[scene] || 0) + 1;
    try {
      await look(1440, 'light');
      await send('Page.navigate', {url: 'about:blank'}); await send('Page.navigate', {url: urls[server] + address});
      await js(`await until(() => document.querySelector('#view h1') && !document.querySelector('.ghosted:not(.choices *)')); await wait(700); ${steps} document.documentElement.style.caretColor = 'transparent'; await document.fonts.ready; await wait(100);`);
      told[scene] = await visit({scene, send, js, look, wait, writeFileSync, more});
    } catch (error) { if (/no answer/.test(error.message) && tried[scene] < 3) { left.push([scene, [server, address, steps]]); return worker(); } wrong.push(`${scene}: ${error.message}`); } // Chromium now and then forgets to answer: once more, in a new tab.
  }
}
await Promise.all(Array.from({length: Math.min(6, Number(tabs), left.length)}, worker));
writeFileSync(out, JSON.stringify([told, [...new Set(wrong)]]));
process.exit(0);
"""


def tour(scenes: dict, servers: dict, visit: str, more: str = "") -> tuple[dict, list[str]]:
    """What the script `visit` gives back for each scene, and the errors. It gets `scene`, `send`, `js`, `look`, `wait`, `writeFileSync` and `more`."""
    cores = len(os.sched_getaffinity(0)) if hasattr(os, "sched_getaffinity") else os.cpu_count() or 1
    with contextlib.ExitStack() as stack:
        urls = {name: stack.enter_context(serve(answers)) for name, answers in servers.items() if any(scene[0] == name for scene in scenes.values())}
        ports = [stack.enter_context(chromium(BROWSER, "--window-size=1440,1000", "--hide-scrollbars")) for _ in range(min(3, cores // 4 or 1, -(-len(scenes) // 6)))]  # One alone draws all pictures one after another. More than the computer can take answer too late.
        folder = Path(stack.enter_context(tempfile.TemporaryDirectory()))
        drivers = [subprocess.Popen(["node", "--input-type=module", "-e", DRIVER, port, json.dumps(dict(list(scenes.items())[at::len(ports)])), json.dumps(urls), str(folder / port), visit, more, str(cores)]) for at, port in enumerate(ports)]
        if any([driver.wait(timeout=600) for driver in drivers]):
            raise RuntimeError("Node stopped with an error.")
        parts = [json.loads((folder / port).read_text()) for port in ports]
    return {scene: found for told, _ in parts for scene, found in told.items()}, [error for _, wrong in parts for error in wrong]
