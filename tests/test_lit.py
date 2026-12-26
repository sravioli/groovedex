"""Settings in a real browser: Lit, the modules and the policy of the page."""

import json
import re
import subprocess
from html import unescape

from page_browser import serve
from test_accessibility import STATE
from test_redraw import BROWSER, pytestmark  # noqa: F401

VALUES = {"library": "/<b>lib", "source": "/in", "old": "", "keep": "clean", "server": "", "server_url": "", "slskd_key": True, "genius_token": False, "server_key": False}
CHECKS = """
const $ = id => document.getElementById(id), found = {}, until = async done => { while (!done()) await new Promise(go => setTimeout(go, 10)); };
const type = (id, value) => { $(id).focus(); $(id).value = value; $(id).dispatchEvent(new Event('input', {bubbles: true})); };
const open = async (tab, id) => { location.hash = tab; await until(() => $(id)); };
await until(() => $('set-library'));
found.saved = $('set-library').value === '/<b>lib' && $('set-keep').value === 'clean' && !document.querySelector('#view b b');
const field = $('set-old'); type('set-old', '/old');
const bar = document.querySelector('.save').getBoundingClientRect(); found.near = bar.bottom <= innerHeight + 1 && $('settings').getBoundingClientRect().bottom > innerHeight;
found.kept = $('set-old') === field && document.activeElement === field && document.body.textContent.includes('Unsaved changes');
await open('#settings/services', 'set-genius_token');
found.empty = $('set-slskd_key').value === '' && $('set-genius_token').value === ''; type('set-genius_token', 'secret');
await open('#settings/devices', 'set-server');
found.hidden = !$('set-server_url'); type('set-server', 'plex');
found.shown = !!$('set-server_url') && !$('set-server_user') && document.activeElement === $('set-server');
type('set-server_url', 'http://x');
document.querySelector('[data-discard]').click(); await until(() => !$('set-server_url'));
found.discarded = $('set-server').value === '' && !document.querySelector('.save button');
document.querySelector('[data-undo]').click(); await until(() => $('set-server_url'));
found.undone = $('set-server').value === 'plex' && $('set-server_url').value === 'http://x';
document.querySelector('.save button:not([type])').click();
await until(() => $('notice')?.textContent.includes('Settings saved'));
found.all = await (await fetch('/sent')).json();
await open('#settings/services', 'set-genius_token');
found.cleared = $('set-genius_token').value === '' && !document.body.textContent.includes('Unsaved changes');
await open('#settings', 'set-library'); type('set-library', ''); await open('#settings/devices', 'set-server');
document.querySelector('.save button:not([type])').click(); await until(() => $('set-library'));
found.needed = (await (await fetch('/sent')).json()).library === '/<b>lib';
location.hash = '#library'; await until(() => !$('settings')); await open('#settings', 'set-library');
found.back = $('set-library').value === '';
document.title = JSON.stringify(found);
"""


def checked(tmp_path, address, checks, answers, *more):
    """What the script `checks` found out on the page: it leaves it in the title."""
    with serve(answers, checks) as url:
        shown = subprocess.run([BROWSER, "--headless=new", "--no-sandbox", "--disable-gpu", *(more or ["--force-prefers-reduced-motion"]), f"--user-data-dir={tmp_path / 'profile'}", "--virtual-time-budget=8000", "--dump-dom", url + address],
                               capture_output=True, text=True, timeout=60, check=True).stdout
    title = unescape(re.search("<title>(.*?)</title>", shown)[1])
    assert title.startswith("{"), title  # Else the checks did not come to their end.
    return json.loads(title)


def test_settings_in_a_browser(tmp_path):
    values, sent = dict(VALUES), []

    def save(_, body):
        sent.append(body)
        values.update({name: name == "genius_token" or value for name, value in body.items() if name != "auto"})
        return {}
    state = STATE | {"settings": {"path": "/config.toml", "auto": False, "values": values}, "job": STATE["job"] | {"running": False, "waiting": [], "request": None}}
    found = checked(tmp_path, "#settings", CHECKS, {"/api/state": state, "/api/settings": save, "/sent": lambda *_: sent[-1] if sent else {}})
    everything = found.pop("all")
    assert everything["old"] == "/old" and everything["genius_token"] == "secret" and (everything["server"], everything["server_url"]) == ("plex", "http://x")
    assert "slskd_key" not in everything  # Empty: the saved one stays.
    assert all(found.values()), found
