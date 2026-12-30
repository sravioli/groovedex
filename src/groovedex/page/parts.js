// The parts that the sections share: UI.md tells which. Lit escapes each value by itself.
import {Directive, directive, html, live, nothing, repeat} from './lit.js';
import {RESULTS, awaited, busy, by, cover, day, hasKey, job, lost, moment, player, plays, plural, requested, state, unfolded, wants} from './state.js';

export const WAIT = 'Some buttons are grey: groovedex does one task at a time. Imports and downloads can still join the queue.';
// The icon of an action, by how its label begins: the same one on every page. The first that fits counts. Labels that are not here have none.
const ACTIONS = [[/^(Play|Listen)\b/, 'play'], [/^Stop looking/, 'hide'], [/^Stop\b/, 'stop'], [/^Compare$/, 'compare'], [/^Download\b/, 'download'], [/^Get a better copy/, 'better'], [/^(Get another copy|Get copies|Try another copy)/, 'another'],
  [/^Try (again|both|all)/, 'retry'], [/^Buy\b/, 'buy'], [/^Import options/, 'options'], [/^Import\b/, 'import'], [/^Restore\b/, 'restore'], [/^See spectrum/, 'spectrum'], [/^See lyrics/, 'lyrics'], [/^(Open in )?(MusicBrainz|Bandcamp|Discogs)$|^Search on|^Add it to MusicBrainz/, 'external'], [/^Show log/, 'log'],
  [/^(Look for new folders|Look now|Ask again|Check again|Check slskd|Search again)/, 'refresh'], [/^(Looking|Asking|Searching)\b/, 'running'], [/^Queued/, 'queued'], [/^Choose a match/, 'choose'], [/^Copy\b/, 'copy'], [/^Delete\b/, 'trash'], [/^Remove\b/, 'remove'],
  [/^Show again/, 'show'], [/^Hide$/, 'hide'], [/^Save for later/, 'later'], [/^(Undo|Discard)/, 'undo'], [/^Find missing songs/, 'gaps'], [/in Discover$/, 'discover'], [/^Wrong match/, 'disc'], [/^Get tags/, 'tags'],
  [/^Edit$/, 'edit'], [/^Change cover/, 'image'], [/^Show all tags/, 'table'], [/^Show back cover/, 'booklet'], [/^Open in player/, 'player'], [/^Shuffle/, 'mix'], [/^Numbers$/, 'numbers'], [/^Save the list/, 'file'],
  [/^Ask (Bandcamp|Discogs) too|^Search for\b/, 'search'], [/^Ask it now/, 'refresh'], [/^Previous song/, 'before'], [/^Next song/, 'next'], [/^Back$/, 'back'], [/^Take back/, 'undo'], [/^(Translate|Hide the translation)$/, 'translate'], [/^(No stars|\d stars?)$/, 'star'], [/^Favorite$/, 'heart'], [/^Not a favorite$/, 'unheart']];
export const $ = id => document.getElementById(id);
export const iconOf = label => ACTIONS.find(([words]) => words.test(label))?.[1];
export const icon = (name, full = false) => html`<svg class="icon${full ? ' full' : ''}" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
// A label is a text, or a template: that one has no icon of its own.
export const labelled = label => html`${typeof label === 'string' && iconOf(label) ? icon(iconOf(label)) : nothing}${label}`;
// The buttons of a row say which row it is: a screen reader may read them without the rest.
const ofRow = (label, name) => name && name !== label ? html`<span class="sr-only">: ${name}</span>` : nothing;
// An object with the attributes of an element. `true`: without a value. `false` or nothing: not there.
const attributes = directive(class extends Directive {
  render() { return nothing; }
  update({element}, [now]) {
    for (const name of Object.keys(this.before || {})) if (!(name in now)) element.removeAttribute(name);
    for (const [name, value] of Object.entries(now)) {
      if (value === false || value == null) element.removeAttribute(name);
      else if (element.getAttribute(name) !== String(value === true ? '' : value)) element.setAttribute(name, value === true ? '' : value);
    }
    this.before = now;
  }
});
// A row keeps its element while others come, go or change place: by its key, which does not depend on the place.
export const keyed = (key, row) => Object.assign(row, {key});
export function kept(rows) {
  const seen = new Map(); // Two with the same key would confuse Lit.
  return repeat(rows, ({key}) => { const n = seen.get(key) || 0; seen.set(key, n + 1); return n ? `${key}\n${n}` : key; }, row => row);
}

// `off`: it cannot be pressed. `name`: the row that it is in.
export const button = (label, variant, data = {}, {off = false, name = ''} = {}) => html`<button type="button" class="btn" data-variant="${variant}" ${attributes(data)} ?disabled=${live(!!off)}>${labelled(label)}${ofRow(label, name)}</button>`;
export const link = (label, href, variant = 'outline', name = '') => html`<a class="btn" data-variant="${variant}" href="${href}" ${attributes(href.startsWith('#') ? {} : {target: '_blank', rel: 'noreferrer'})}>${labelled(label)}${ofRow(label, name)}</a>`;
export const dots = html`${icon('more')}<span class="sr-only">More</span>`;
export const menu = (label, rows, {side = '', arrow = label !== dots, name = ''} = {}) => html`<details class="menu ${side}"><summary class="btn" data-variant="outline">${arrow ? html`${labelled(label)}${icon('open')}` : label}${ofRow(label, name)}</summary><div>${rows}</div></details>`;
// A button in a menu. `alone`: only while groovedex does nothing else.
export const entry = (label, data, {off = false, alone = false, name = ''} = {}) => html`<button type="button" ${attributes(data)} ?disabled=${live(!!off || alone && busy())}>${labelled(label)}${alone && busy() ? ' (groovedex is busy)' : ''}${ofRow(label, name)}</button>`;
// `src` may name an icon ("#person") for what has no picture. `behind` is the icon until the picture is there. One that fails gets `hidden`.
export const art = (src, behind = 'library') => html`<span class="art">${icon(src?.startsWith('#') ? src.slice(1) : behind)}${src && !src.startsWith('#') && !lost.has(src) ? html`<img loading="lazy" alt="" ?hidden=${live(false)} src="${src}">` : nothing}</span>`;
const some = actions => actions.some(one => one && one !== nothing);
// `actions` gets the name for its buttons and returns a list: '' for one that is not there.
export function item({src = '', title, status = '', actions = () => [], tone = 'muted', name = title, href = '', key = href || name}) {
  const all = actions(name);
  return Object.assign(keyed(key, html`<div class="item" data-moves="${key}">${src === null ? nothing : href ? html`<a href="${href}" tabindex="-1" aria-hidden="true">${art(src)}</a>` : art(src)}<div class="text"><b>${href ? html`<a href="${href}">${title}</a>` : title}</b><span class="${tone}">${status}</span></div>${some(all) ? html`<div class="actions">${all}</div>` : nothing}</div>`), {title}); // The Inbox searches in it.
}
export const section = (title, about, rows, action = '') => rows.length ? html`<section class="section"><div class="title" data-moves="${`List ${title}`}"><h2>${title}</h2><span class="muted">${about}</span>${action}</div>${kept(rows)}</section>` : nothing;
// The way to each list of a page, with how many it has: the first one can be long. A name is how the heading begins.
export function toLists(all) {
  const lists = all.filter(([, n]) => n);
  return lists.length > 1 ? html`<div class="actions ways" role="group" aria-label="Go to a list">${lists.map(([name, n]) => html`<button type="button" class="btn" data-variant="ghost" data-goto="${name}">${name} <small class="muted">${n}</small></button>`)}</div>` : nothing;
}
export const tabs = (label, rows, now) => html`<nav class="tabs" aria-label="${label}">${rows.map(([id, href, name, count]) => html`<a href="${href}" aria-current="${id === now ? 'page' : nothing}">${name}${count === undefined ? nothing : html` <small>${count}</small>`}</a>`)}</nav>`;
export const head = (title, about = '', side = '', kind = '') => html`<header class="head ${kind}"><div><h1>${title}</h1>${about ? html`<p class="muted">${about}</p>` : nothing}</div>${side}</header>`;
// Something that went wrong, among grey text.
export const warning = (words, sign = 'alert') => html`<span class="warn">${icon(sign)}${words}</span>`;
export const back = (href, title) => html`<a class="back" href="${href}">${icon('back')}${title}</a>`;
export const finder = (id, hint) => html`<div class="search">${icon('search')}<input class="input" type="search" id="${id}" placeholder="${hint}" aria-label="${hint}"></div>`;
export const empty = (name, title, about, actions = '') => html`<div class="empty"><header><figure>${icon(name)}</figure><h2>${title}</h2><p>${about}</p></header><div class="actions">${actions}</div></div>`;
export const note = (title, about, actions) => html`<div class="note">${icon('alert')}<div><b>${title}</b><span class="muted">${about}</span></div><div class="actions">${actions(title)}</div></div>`;
export const closeOnes = words => `Nothing fits “${words}” exactly. This is close:`;
export const nothingFits = (words, clear) => empty('search', `Nothing fits “${words}”`, 'Check the spelling, or look for the artist in Discover.', [button('Clear the search', 'outline', {'data-clear': clear}), button('Look in Discover', 'outline', {'data-find': words})]);
const times = (n, what) => Array(n).fill(what);
export const LOADING = html`<div class="covers" role="status" aria-label="Loading">${times(8, html`<div class="album"><span class="ghosted"></span><span class="line"></span></div>`)}</div>`;
// While something is looked for: what it is, and rows in the shape of what comes.
export const waiting = words => html`<p class="muted" role="status">${words}</p><div class="section" aria-hidden="true">${times(3, html`<div class="item"><span class="art"></span><div class="text"><span class="line"></span><span class="line"></span></div></div>`)}</div>`;
export const waitNote = () => busy() ? html`<p class="muted">${WAIT}</p>` : nothing;
export const columns = (...names) => html`<thead><tr>${names.map(name => html`<th scope="col"><span class="sr-only">${name}</span></th>`)}</tr></thead>`;

// ---- Buttons of more than one section
// The page sends a title and a picture along, so that the queue can show them.
// `many`: how many songs "all" is. The page asks first then. Without a `variant` it is for a menu.
export function ask(body, label, variant = 'primary', name = '', many = 0) {
  const found = wants(body).map(requested), now = found.every(Boolean) ? found[0] : '';
  const data = {'data-ask': JSON.stringify(body), 'data-many': many || null}, more = {off: now, name};
  return variant ? button(now || label, variant, data, more) : entry(now || label, data, more);
}
export const copyOf = (s, variant, name) => ask({tool: 'download', songs: [s.id], title: by(s.title, s.artist), art: `/cover?id=${s.album_id}`}, 'Get another copy', variant, name);
export const betterOf = (a, variant, name) => ask({tool: 'better', folder: a.folder, title: by(a.album, a.artist), art: cover(a)}, 'Get a better copy', variant, name);
export const songsOf = (row, variant, name) => ask({tool: 'download', songs: row.songs.map(s => s.id), title: `${plural(row.songs.length, 'song')} of ${by(row.album, row.artist)}`, art: row.of ? cover(row.of) : ''}, `Download ${plural(row.songs.length, 'song')}`, variant, name);
export const findMissing = name => button('Find missing songs', 'outline', {'data-findmissing': true}, {off: busy(), name});
export const hear = (song, name) => button(plays(song) ? 'Stop' : 'Play', 'outline', {'data-hear': JSON.stringify(song)}, {name});
export const spectrum = (s, name) => button('See spectrum', 'outline', {'data-spectrum': s.path}, {name});
export const hearFolderOf = (w, name) => w.zip ? '' : button(player?.key === `folder ${w.folders[0]}` ? 'Stop' : 'Play', 'outline', {'data-hearfolder': w.folders[0], 'aria-busy': awaited(`folder ${w.folders[0]}`) && 'true'}, {name});
export const noKey = () => hasKey() ? nothing : note('Downloads are off', 'Add an slskd API key to get songs from Soulseek. Everything else works without it.', name => link('Open Settings', '#settings/services', 'outline', name));
// The page has the address of a Qobuz search: the other shop gets the same words.
export const searchFor = (url, name, label = 'Buy') => url ? menu(label, [['Qobuz', url], ['Bandcamp', `https://bandcamp.com/search?q=${encodeURIComponent(new URL(url).searchParams.get('q'))}`]].map(([shop, href]) => html`<a href="${href}" target="_blank" rel="noreferrer">${labelled(`Search on ${shop}`)}${ofRow('', name)}</a>`), {side: 'end-side', name}) : '';

// ---- Long lists begin with 200 rows: thousands take seconds to lay out.
// A page that opens gets its first rows at once, more than fit on a screen. The next draws make the others.
let most = Infinity, cut = false;
export const beBrief = rows => { most = rows; cut = false; };
export const wasCut = () => cut;
const folded = (id, all, first) => !unfolded.has(id) && all.length > first;
export function firstOf(id, all, first = 200) {
  const some = folded(id, all, first) ? all.slice(0, first) : all;
  if (some.length <= most) return some;
  cut = true;
  return some.slice(0, most);
}
export const rest = (id, all, first = 200) => folded(id, all, first) ? html`<div class="actions">${button(`Show all ${all.length}`, 'outline', {'data-unfold': id})}</div>` : nothing;
export const begin = (id, all, row) => [...firstOf(id, all).map(row), ...(folded(id, all, 200) ? [rest(id, all)] : [])];

// ---- The form of a command: its tick boxes and fields are `<id>-<option>`.
const TOOLS = {check: 'checkup', missing: 'gaps', dedupe: 'double', lyrics: 'lyrics', tags: 'tags', backup: 'archive', unzip: 'unpack', phone: 'phone', clear: 'clean', diff: 'compare', playlist: 'csv', listenbrainz: 'radio', smart: 'smart',
  rule: 'smart', lacking: 'missing', changed: 'changed', covers: 'image', clean: 'leftover', 'share-acoustid': 'fingerprint', 'share-musicbrainz': 'collection', concert: 'concert', listens: 'plays', mix: 'mix'};
export const field = (id, label, hint = '', more = {}) => html`<div class="field"><label for="${id}">${label}</label><input type="text" id="${id}" ${attributes(more)}>${hint ? html`<p class="muted">${hint}</p>` : nothing}</div>`;
export const choice = (id, label, options, hint) => html`<div class="field"><label for="${id}">${label}</label><select id="${id}">${options.map(([v, t]) => html`<option value="${v}">${t}</option>`)}</select><p class="muted">${hint}</p></div>`;
export const ticksOf = (id, options) => options.length ? html`<div class="options">${options.map(([name, text]) => html`<label><input class="input" type="checkbox" id="${id}-${name}"> ${text}</label>`)}</div>` : nothing;
// `first`: the page of Settings that it needs something from before it can start. To choose a playlist file is no task: it need not wait for one.
export const tool = (id, title, about, options, label, more = '', first = '') => keyed(id, html`<form class="tool" data-tool="${id}">${icon(TOOLS[id])}<div><h3>${title}</h3><p class="muted">${about}</p>${ticksOf(id, options)}${more}</div>
  ${first ? link('Open Settings', first, 'outline', title) : html`<button class="btn" data-variant="outline" ?disabled=${live(id !== 'playlist' && !!busy())}>${label}${ofRow(label, title)}</button>`}</form>`);
export const rare = (id, title, ...fields) => html`<details class="more" data-fold="${id}" ?open=${live(unfolded.has(id))}><summary>More options${ofRow('', title)}</summary><div class="pair">${fields}</div></details>`;
export const lastOf = name => state.results?.[name] ? html`<a class="inline last" href="${RESULTS[name]}">See the last result</a>` : nothing;
const isBackup = ({name}) => name.endsWith('.zip');
export const isAlbumList = ({name}) => name === 'albums.csv';
export const ofLibrary = file => isBackup(file) || isAlbumList(file) || /^missing\.(csv|m3u8)$/.test(file.name);
const getFile = (name, label, row) => html`<a download="${name}" href="/file?name=${encodeURIComponent(name)}">${label}${ofRow(label, row)}</a>`;
const FORMS = {txt: 'Links for Spotify (TXT)', csv: 'Table (CSV)', m3u8: 'Links as a playlist (M3U8)'};
export function files(which, about) {
  const rows = [], lists = new Map(); // The songs that a playlist lacks are in up to three files: one row.
  for (const file of state.files.filter(which)) {
    const [, of, form] = file.name.match(/^(.+) - missing\.(txt|csv|m3u8)$/) || [];
    if (!of) rows.push(file);
    else {
      if (!lists.has(of)) { lists.set(of, {of, when: file.when, forms: {}}); rows.push(lists.get(of)); }
      lists.get(of).forms[form] = file.name;
    }
  }
  return section('Files made here', about, rows.map(file => {
    const {name, when, of, forms} = file;
    if (of) return item({key: `missing ${of}`, src: '#missing', title: `Missing songs of ${of}`, status: `List of songs · ${moment(when)}`,
      actions: row => [menu('Download', Object.keys(FORMS).filter(form => forms[form]).map(form => getFile(forms[form], FORMS[form], row)), {side: 'end-side', name: row})]});
    const backup = isBackup(file), playlist = /\.m3u8?$/.test(name);
    return item({key: name, src: backup ? '#archive' : playlist ? '#playlists' : '#file', title: backup ? `Backup of ${day(when)}` : name,
      status: backup ? `Library database, import history and your marks · ${name}` : `${playlist ? 'Playlist' : name === 'missing.csv' ? 'List of missing songs' : isAlbumList(file) ? 'List of albums' : 'List of songs'} · ${moment(when)}`,
      actions: row => [backup ? button('Restore', 'outline', {'data-unzip': name}, {off: busy(), name: row}) : '', html`<a class="btn" data-variant="outline" download="${name}" href="/file?name=${encodeURIComponent(name)}">${labelled('Download')}${ofRow('', row)}</a>`]});
  }));
}

// The last result of a task, on a page of its own. `about` and `body` get it. `from`: the page that starts it.
export function result(id, title, from, doing, none, about, body) {
  const last = state.results?.[id], runs = job.running && job.title === id;
  return html`${back(`#${from[0]}`, from[1])}${head(title, last && !runs ? `${about(last)} · ${moment(last.when)}` : '')}${runs ? html`<p class="muted" role="status">${doing}</p>`
    : last ? body(last) : empty(TOOLS[id], 'No result yet', none, link(`Open ${from[1]}`, `#${from[0]}`))}`;
}
