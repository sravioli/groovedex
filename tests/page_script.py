"""The modules of the page as one script, for tests that read or run it without a server."""

import re
from collections import Counter
from functools import cache

from groovedex import ui

MODULES = ("state.js", "parts.js", "settings.js", "playlists.js", "discover.js", "inbox.js", "matches.js", "library.js", "grid.js", "album.js", "boxes.js", "player.js", "moves.js")  # Each one after those that it imports.
# Lit draws into a real document. Here a template gives its text. test_lit.py has the real one.
LIT = r"""
export const nothing = Symbol('nothing');
export const live = value => value;
export const noChange = '';
export const guard = (_, draw) => draw();
export const repeat = (rows, key, row) => [...rows].map((one, at) => { key(one, at); return row(one, at); });
export const Directive = class {};
export const directive = () => attributes => Object.assign(new String(Object.entries(attributes).filter(([, value]) => value !== false && value != null).map(([name, value]) => value === true ? name : `${name}="${escaped(value)}"`).join(' ')), {template: true}); // The page has one, for attributes.
const escaped = value => String(value).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const written = value => value === nothing || value == null ? '' : Array.isArray(value) ? value.map(written).join('') : value.template ? String(value) : escaped(value);
export const html = (texts, ...values) => Object.assign(new String(texts.reduce((all, text, at) => {
  const value = values[at - 1], [, kind, name] = /\s([?.])?([\w-]+)="?$/.exec(all) || [];
  if (kind || name && value === nothing) { // Not a plain attribute: `?name=`, `.name=`, or one that goes.
    all = all.replace(/\s[?.]?[\w-]+="?$/, '');
    if (kind ? value !== nothing && value !== false && value !== '' : false) all += kind === '?' || value === true ? ` ${name}` : ` ${name}="${escaped(value)}"`;
    return all + text.replace(/^"/, '');
  }
  return all + written(value) + text;
})), {template: true});
export const render = (template, box) => { (box.className === 'lit' ? document.getElementById('view') : box).innerHTML = written(template); };
"""


def bare(text: str) -> str:
    """A module without its imports and exports."""
    return re.sub(r"^export ", "", re.sub(r"^import .*\n", "", text, flags=re.MULTILINE), flags=re.MULTILINE)


@cache
def source() -> str:
    """All that is written for the page, without the libraries."""
    return "\n".join(bare((ui.PAGE / name).read_text()) for name in (*MODULES, "page.js"))


@cache
def script() -> str:
    """All of it in one scope, so that a test can read and replace everything."""
    text = "\n".join(("'use strict';", bare(LIT), "const spring = 0;", f"const uFuzzy = (() => {{{(ui.PAGE / 'vendor/ufuzzy.js').read_text().replace('export { uFuzzy as default };', 'return uFuzzy;')}}})();", source()))
    ours = source()  # A library has a scope of its own.
    names = Counter(re.findall(r"^(?:async )?function (\w+)", ours, re.MULTILINE))  # JavaScript itself refuses the same `const` twice.
    assert not [name for name, times in names.items() if times > 1 or re.search(rf"^(?:const|let) {name}\b", ours, re.MULTILINE)]
    return text
