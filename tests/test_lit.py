"""The page in a real browser: Lit, the modules, the motion and the policy of the page."""

from page_browser import checked
from test_accessibility import STATE
from test_redraw import pytestmark  # noqa: F401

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


GRID = """
const found = {}, $ = one => document.querySelector(one), until = async (what, done) => { for (let i = 0; i < 300 && !done(); i++) await new Promise(go => setTimeout(go, 10)); if (!done()) throw Error(what); };
const titles = () => [...document.querySelectorAll('.tile b')].map(el => el.textContent).join(), glides = el => el.getAnimations().length > 0 || !!el.style.transform;
const search = text => { $('#find').focus(); $('#find').value = text; $('#find').dispatchEvent(new Event('input', {bubbles: true})); };
await until('the albums', () => $('.tile'));
const all = titles(), kept = [...document.querySelectorAll('.tile')].find(el => el.textContent.includes('Drones')); found.all = all.split(',').length === 3;
search('drones'); await until('the search', () => titles() === 'Drones');
found.same = $('.tile') === kept && document.activeElement === $('#find'); await until('the glide', () => glides(kept)); // It begins with the next frame.
$('#group').dispatchEvent(new Event('input', {bubbles: true})); found.goesOn = glides(kept); // A redraw without news does not stop it.
await until('the end of the glide', () => !glides(kept)); found.clean = !kept.getAttribute('style');
search(''); await until('all albums', () => titles() === all); found.back = $('#view').contains(kept);

// The cover moves to its album. News of groovedex waits until it is there.
const moving = () => document.getAnimations().some(one => one.effect.pseudoElement?.startsWith('::view-transition')), shown = () => $('.top .artist')?.textContent;
await until('the glide back', () => ![...document.querySelectorAll('.tile')].some(glides));
kept.querySelector('a').click(); await until('the album', () => shown()); await until('the motion', moving); found.moves = true;
await fetch('/news', {method: 'POST', body: '{}'}); dispatchEvent(new Event('focus'));
let early = false; await until('the news', () => { if (moving() && shown() === 'Other') early = true; return shown() === 'Other'; });
found.waits = !early;
document.title = JSON.stringify(found);
"""


def test_the_motion_of_the_albums(tmp_path):
    state = STATE | {"job": STATE["job"] | {"running": False, "waiting": [], "request": None}}

    def news(*_):
        state["albums"] = [one | {"artist": "Other"} for one in state["albums"]]
        return {}
    found = checked(tmp_path, "#library", GRID, {"/api/state": lambda *_: state, "/news": news, "/api/album": {}}, motion=True)
    assert found and all(found.values()), found
