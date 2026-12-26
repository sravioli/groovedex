"""Pictures of the whole page, and what a screen reader gets, to compare before and after a change.

`uv run python specs/008-lit-page/pictures.py FOLDER [BEFORE]`: writes to FOLDER, then names what is not the same in BEFORE. Needs Chromium and Node.
"""

import contextlib
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).parents[2]
sys.path[:0] = [str(ROOT / "tests"), str(ROOT / "src")]

import test_accessibility as made  # noqa: E402
from page_browser import BROWSER, chromium, serve  # noqa: E402

IDLE = made.STATE["job"] | {"running": False, "waiting": [], "request": None, "stuck": [], "title": ""}
VALUES = made.STATE["settings"]["values"] | {"slskd_key": True, "source": "/in", "server": "plex", "server_key": True, "translator_key": True, "translate_to": "it"}
STATE = made.STATE | {"job": IDLE, "results": made.RESULTS | {
    "lacking": {"when": 1.7e9, "albums": [{"id": made.ID.format(at), "title": title, "kind": "Albums", "date": "1999-01", "artist": "Low <i>", "artist_id": made.ID.format("7e")} for at, title in (("1", "Hey"), ("2", "Ho"))]},
    "concert": {"when": 1.7e9, "file": "/lib/Muse live.m3u8", **{name: made.RESULTS["listenbrainz"]["playlists"][0][name] for name in ("missing", "found")}}}, "settings": made.STATE["settings"] | {"values": VALUES}}
SONGS = STATE["albums"][0]["songs"]
CHECKED = {"name": "Trip", "change": "created", "missing": [{"id": f"Low / Far / {name}", "title": name, "artist": "Low", "album": "Far", "search": "https://www.qobuz.com/search?q=Low"} for name in ("Lost", "Sexy")],
           "found": [{"id": "Muse / Showbiz / Uno", "title": "Uno", "artist": "Muse", "album": "Showbiz", "item": 11, "how": "isrc"}, {"id": "Muse / Showbiz / To", "title": "To <i>", "artist": "Muse", "album": "Showbiz", "item": 12, "how": "close title"}]}
EDITION = {"release": made.ID.format(1), "media": "CD", "year": 1999, "releases": 2, "tracks": [[1, 1, "Uno", 200], [1, 2, "Two <i>", 100]]}
ANSWERS = {
    "/api/state": STATE, "/api/recent": made.RECENT, "/api/discover": made.MUSIC, "/api/downloads": made.DOWNLOADS, "/api/job": lambda query, sent: IDLE, "/api/imported": ["/in/One/CD", "/in/Two/CD"],
    "/api/album": made.KNOWN, "/api/search": {"songs": [11, 12], "albums": [1]}, "/api/stats": {"songs": 6, "seconds": 9000, "bytes": 5e9, "by": {"decade": {"1990s": 3}, "country": {"GB": 2, "": 1}}},
    "/api/matches": {"matches": [made.release(at) for at in (1, 2, 3)], "song_list": "1. Uno", "unanswered": ["Discogs"]}, "/api/playlist": CHECKED, "/api/picture": "",
    "/api/discography": {"groups": made.DISCO["groups"], "time": 1e9}, "/api/artists": [one | {"exact": False} for one in made.RECENT], "/api/editions": [EDITION, EDITION | {"year": 2001}],
    "/api/covers": [{"number": 1, "source": "iTunes <i>", "width": 1400, "height": 1400}], "/api/scans": {"scans": [{"what": "Back", "note": "<i>", "small": "/cover?id=1", "large": "/cover?id=1"}]},
    "/api/lyrics": {"lines": [{"at": 0, "parts": [[0, "Uno "], [1, "two"]]}, {"at": 5, "parts": [[5, "Three <i>"]]}, {"at": None, "parts": []}]}, "/api/auto-log": "\x1b[1;32mDone\x1b[0m <i>"}
BUSY = ANSWERS | {"/api/state": STATE | {"job": made.STATE["job"] | {"lines": ["\x1b[1;31mOne\x1b[0m", "Two <i>"], "albums": [{"folder": "/in/One", "step": "gain"}, {"folder": "/in/Two", "step": "failed"}]}}, "/api/job": lambda query, sent: BUSY["/api/state"]["job"]}
FAILED = ANSWERS | {"/api/state": STATE | {"job": IDLE | {"title": "check", "failed": True, "problems": {"server": [{"path": None, "text": "Kodi <i>"}], "no cover": [{"path": "Muse/Showbiz/01-01 - Uno.flac", "text": ""}]}}}}
NEW = ANSWERS | {"/api/state": made.NEW}
EMPTY = ANSWERS | {"/api/state": STATE | {"albums": [], "suspects": [], "wanted": [], "waiting": [], "looking": [], "hidden": [], "hiddenDownloads": [], "replaced": [], "imports": [], "duplicates": [], "left": [], "results": {}, "rules": [], "files": [], "found": False,
                                              "sources": [{"path": "/<i>gone", "found": False}], "settings": STATE["settings"] | {"values": VALUES | {"slskd_key": False}}},
                   "/api/downloads": {}, "/api/discover": made.MUSIC | {"looked": 0, "asked": False, "releases": [], "artists": [], "saved": [], "hidden": []}, "/api/playlist": "It is <gone>", "/api/imported": []}
SERVERS = {"idle": ANSWERS, "busy": BUSY, "failed": FAILED, "new": NEW, "empty": EMPTY, "broken": ANSWERS | {"/api/state": "It is <broken>"}}


def press(selector: str) -> str:
    return f"await until(() => document.querySelector(`{selector}`)); document.querySelector(`{selector}`).click(); await wait(250);"


def write(field: str, text: str) -> str:
    return f"await until(() => document.getElementById('{field}')); {{ const el = document.getElementById('{field}'); el.focus(); el.value = '{text}'; el.dispatchEvent(new Event('input', {{bubbles: true}})); }} await wait(400);"


PLAY = press("[data-playalbum][data-at]")
# Name: [server, address, what is done there].
SCENES = {
    **{f"{server} {address or 'library'}".replace("/", " "): [server, f"#{address or 'library'}", ""] for server in ("idle", "busy", "empty") for address in (
        "", "library/attention", "library/24-bit", "library/left", "library/maintenance", "library/duplicates", "library/checked", "library/compared", "library/numbers", "album/1", "rematch/1", "inbox", "inbox/replaced", "inbox/automatic",
        "inbox/folders", "match/%2Fin%2FFour", "discover", "discover/lacking", "playlists", "playlists/checked", "playlists/concert", "playlists/listenbrainz/1", "settings", "settings/services", "settings/devices")},
    "artist": ["idle", f"#discover/{made.ID.format(9)}/Albums", ""], "artist chosen": ["idle", f"#discover/{made.ID.format(9)}/Albums", press("[data-selectall]")],
    "which artist": ["idle", "#discover", write("artist-name", "Muse") + "document.getElementById('artist').requestSubmit(); await wait(300);"],
    "search": ["idle", "#library", write("find", "drones")], "search nothing": ["idle", "#library", write("find", "zzz <i>")], "search field": ["idle", "#library", write("find", "year:1999")], "search attention": ["idle", "#library/attention", write("find", "zzz")],
    "search inbox": ["idle", "#inbox", write("inbox", "tool")], "groups": ["idle", "#library", write("group", "genre")], "stars": ["idle", "#library", write("group", "stars")],
    "help to search": ["idle", "#library", press(".menu summary")], "album menu": ["idle", "#album/1", press(".top .menu:last-of-type summary")], "row menu": ["idle", "#inbox", press(".item .menu summary")],
    "replaced songs": ["idle", "#inbox/replaced", press("[data-unfold]")], "duplicate songs": ["idle", "#library/duplicates", press("[data-unfold]") + press("[data-tick]")], "match compared": ["idle", "#match/%2Fin%2FFour", press("[data-compare]")],
    "unsaved": ["idle", "#settings", write("set-old", "/x")], "error": ["idle", "#library", "navigator.clipboard.writeText = async () => { throw Error(); }; location.hash = '#album/1';" + press("[data-copy]")],
    "undo": ["idle", "#album/1", press("[data-ok]")], "log": ["busy", "#inbox", press("[data-log]")], "past log": ["idle", "#inbox/automatic", press("[data-autolog]")], "problems": ["failed", "#library", press("[data-problems]")],
    "sure": ["idle", "#library/duplicates", press("[data-dedupe]")], "options": ["idle", "#inbox", press("[data-options]")], "edit": ["idle", "#album/1", press("[data-edit]")], "edit song": ["idle", "#album/1", press("[data-edit]") + write("edit-song", "11")],
    "covers": ["idle", "#album/1", press("[data-covers]")], "tags": ["idle", "#album/1", "await wait(200);" + press("[data-alltags]")], "scans": ["idle", "#album/1", press("[data-scans]")], "spectrum": ["idle", "#library/attention", press("[data-spectrum]")],
    "songs": ["idle", f"#discover/{made.ID.format(9)}/Albums", press("[data-group]")], "player": ["idle", "#album/1", PLAY], "lyrics": ["idle", "#album/1", PLAY + press("[data-lyrics]")],
    "setup": ["new", "#library", ""], "cannot be read": ["broken", "#library", ""], "not running": ["idle", "#library", "fetch = async () => { throw Error(); }; dispatchEvent(new Event('focus')); await wait(200);"]}

DRIVER = r"""
import {writeFileSync} from 'node:fs';
const [, port, folder, scenes, servers] = process.argv, wait = ms => new Promise(go => setTimeout(go, ms)), left = Object.entries(JSON.parse(scenes)), urls = JSON.parse(servers), wrong = [], tried = {};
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
  const send = (method, params = {}) => new Promise((go, stop) => { setTimeout(() => stop(Error(`${method}: no answer`)), 10000); open[++id] = answer => answer.error ? stop(Error(`${method}: ${answer.error.message}`)) : go(answer.result); ws.send(JSON.stringify({id, method, params})); });
  const js = async code => { const {result, exceptionDetails: bad} = await send('Runtime.evaluate', {expression: `(async () => {${LATER}${code}})()`, awaitPromise: true, returnByValue: true}); if (bad) throw Error(`${name}: ${bad.exception?.description}`); return result.value; };
  for (const domain of ['Page', 'Runtime', 'Accessibility']) await send(`${domain}.enable`);
  await send('Page.addScriptToEvaluateOnNewDocument', {source: FIRST});
  await send('Emulation.setTimezoneOverride', {timezoneId: 'UTC'}); await send('Emulation.setFocusEmulationEnabled', {enabled: true});
  const look = (width, theme) => Promise.all([send('Emulation.setDeviceMetricsOverride', {width, height: 1000, deviceScaleFactor: 1, mobile: false}), send('Emulation.setEmulatedMedia', {features: [{name: 'prefers-color-scheme', value: theme}, {name: 'prefers-reduced-motion', value: 'reduce'}]})]);
  while (left.length) {
    const [scene, [server, address, code]] = left.shift();
    name = scene; tried[scene] = (tried[scene] || 0) + 1;
    try {
      await look(1440, 'light');
      await send('Page.navigate', {url: 'about:blank'}); await send('Page.navigate', {url: urls[server] + address});
      await js(`await until(() => document.querySelector('#view h1') && !document.querySelector('.ghosted:not(.choices *)')); await wait(700); ${code} document.documentElement.style.caretColor = 'transparent'; await document.fonts.ready; await wait(100);`);
      const {nodes} = await send('Accessibility.getFullAXTree'), by = new Map(nodes.map(node => [node.nodeId, node])), lines = [];
      const tell = (node, deep) => {
        const role = node.role?.value, silent = node.ignored || ['generic', 'none', 'InlineTextBox', 'RootWebArea'].includes(role), text = node.name?.value || '';
        // Texts beside each other are one text: how many pieces it is made of does not matter.
        if (role === 'StaticText') { if (lines.at(-1)?.text) lines.at(-1).line += text; else lines.push({text: true, line: ' '.repeat(deep) + text}); }
        else if (!silent) lines.push({line: `${' '.repeat(deep)}${role} "${text}" ${[node.description?.value, node.value?.value, ...(node.properties || []).filter(one => one.name !== 'url').map(one => `${one.name}=${one.value.value ?? one.value.relatedNodes?.length}`)].filter(one => one !== undefined && one !== '').join(' ')}`});
        for (const child of node.childIds || []) if (by.has(child)) tell(by.get(child), deep + !silent);
      };
      tell(nodes[0], 0);
      writeFileSync(`${folder}/${scene}.txt`, lines.map(({line}) => line.replace(/\s+$/, '').replace(/(\S)\s+/g, '$1 ')).filter(line => line.trim()).join('\n') + '\n');
      for (const theme of ['light', 'dark']) for (const width of [1440, 850, 390]) {
        await look(width, theme);
        await js(`await new Promise(go => requestAnimationFrame(() => requestAnimationFrame(go))); await wait(60);`);
        const {cssContentSize: {height}} = await send('Page.getLayoutMetrics');
        const {data} = await send('Page.captureScreenshot', {format: 'png', captureBeyondViewport: true, clip: {x: 0, y: 0, width, height: Math.min(height, 6000), scale: 1}});
        writeFileSync(`${folder}/${scene} ${width} ${theme}.png`, Buffer.from(data, 'base64'));
      }
    } catch (error) { if (/no answer/.test(error.message) && tried[scene] < 3) { left.push([scene, [server, address, code]]); return worker(); } wrong.push(`${scene}: ${error.message}`); } // Chromium now and then forgets to answer: once more, in a new tab.
  }
}
await Promise.all(Array.from({length: 6}, worker));
console.log([...new Set(wrong)].join('\n'));
process.exit(0);
"""

if not BROWSER or not shutil.which("node"):
    sys.exit("This needs Chromium and Node.")
folder, before = Path(sys.argv[1]), Path(sys.argv[2]) if len(sys.argv) > 2 else None
folder.mkdir(parents=True, exist_ok=True)


def differing() -> list[str]:
    names = sorted({path.name for where in (folder, before) for path in where.iterdir()}) if before else []
    return [name for name in names if not (folder / name).exists() or not (before / name).exists() or (folder / name).read_bytes() != (before / name).read_bytes()]


with contextlib.ExitStack() as stack:
    urls = {name: stack.enter_context(serve(answers)) for name, answers in SERVERS.items()}
    ports = [stack.enter_context(chromium(BROWSER, "--window-size=1440,1000", "--hide-scrollbars")) for _ in range(3)]  # One alone draws all pictures one after another.

    def take(scenes: dict) -> str:
        shares = [dict(list(scenes.items())[at::len(ports)]) for at in range(len(ports))]
        drivers = [subprocess.Popen(["node", "--input-type=module", "-e", DRIVER, port, str(folder), json.dumps(share), json.dumps(urls)], stdout=subprocess.PIPE, text=True) for port, share in zip(ports, shares, strict=True)]
        said = [driver.communicate(timeout=600)[0].strip() for driver in drivers]
        if any(driver.returncode for driver in drivers):
            sys.exit("Node stopped with an error.")
        return "\n".join(filter(None, said))

    wrong = take(SCENES)
    for _ in range(2):  # Now and then a picture is taken a moment too early: only what differs each time counts.
        if again := {scene: rest for scene, rest in SCENES.items() if any(re.fullmatch(re.escape(scene) + r"( \d+ \w+\.png|\.txt)", name) for name in differing())}:
            take(again)
print(f"{len(SCENES)} scenes, {len(list(folder.iterdir()))} files in {folder}")
if wrong:
    print("Errors:", wrong, sep="\n")
if before:
    print("Not the same:" if differing() else "All the same.", *differing(), sep="\n")
sys.exit(bool(wrong or differing()))
