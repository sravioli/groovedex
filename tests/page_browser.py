"""The page with made-up answers, for a real browser. Nothing is loaded from the network."""

import contextlib
import http.server
import json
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
            return self.answer(json.dumps({"error": found} if isinstance(found, str) else found).encode(), status=400 if isinstance(found, str) else 200)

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
        browser = subprocess.Popen([program, "--headless=new", "--no-sandbox", "--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1", f"--user-data-dir={profile}", "--remote-debugging-port=0", *more, "about:blank"],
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
    # Motion needs the real time, as nothing is drawn in the virtual one: a picture that comes last keeps Chromium waiting.
    over, time = threading.Event(), [] if motion else ["--force-prefers-reduced-motion", "--virtual-time-budget=8000"]
    if motion:
        answers = answers | {"/over": lambda *_: over.set() or {}, "/last": lambda *_: over.wait(20) and {}}
        checks = "document.body.append(Object.assign(new Image(), {src: '/last'})); new MutationObserver(() => { if (document.title[0] === '{' || document.title.includes('Error')) fetch('/over'); }).observe(document.querySelector('title'), {childList: true});\n" + checks
    with serve(answers, SAY + checks) as url:
        shown = subprocess.run([BROWSER, "--headless=new", "--no-sandbox", "--disable-gpu", "--autoplay-policy=no-user-gesture-required", "--mute-audio", *time, f"--user-data-dir={tmp_path / 'profile'}", "--dump-dom", url + address],
                               capture_output=True, text=True, timeout=60, check=True).stdout
    title = unescape(re.search("<title>(.*?)</title>", shown, re.DOTALL)[1])
    assert title.startswith("{"), title  # Else the checks did not come to their end.
    return json.loads(title)
