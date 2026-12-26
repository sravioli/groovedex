import {html, nothing, render} from './lit.js';
import {animate, spring} from './motion.js';
import {PATHS, RESULTS, answers, arrived, artistOf, asking, broken, busy, by, checked, chosenGroups, clock, cover, disco, done, downloads, edited, fieldSearch, form, front, hurt, importing, isKey, job, lackingGroups, like, list, lost, match, music, names, options, pictures, player, plays, plural, queued, retryOf, rowName, same, sending, set, size, songAt, songsIn, starting, state, stuck, ticks, unfolded} from './state.js';
import {LOADING, beBrief, button, empty, head, icon, iconOf, labelled, waiting, wasCut} from './parts.js';
import {KEYS, settings} from './settings.js';
import {playlistsPage} from './playlists.js';
import {discoverPage} from './discover.js';
import {AFTER, ENDS, importRows, inboxPage, onTheWay} from './inbox.js';
import {matchPage, rematchPage} from './matches.js';
import {found, libraryPage, takeAlbums, ticked} from './library.js';
import {afterFrame, discard, groupsShown, orderShown, showGrid} from './grid.js';
import {albumPage} from './album.js';
import {choosingCover, drawEdit, drawSongs, drawTags, editing, openCovers, openEdit, openOptions, openProblems, openScans, openSongs, openSpectrum, openTags, setImport, sure, troubled} from './boxes.js';
// The rules for icons, buttons, motion and speed: UI-GUIDELINES.md.
const $ = id => document.getElementById(id);
// Names come from file tags: every value goes through here before it joins HTML.
const e = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const iconText = (name, full = false) => `<svg class="icon${full ? ' full' : ''}" aria-hidden="true"><use href="#i-${name}"/></svg>`;

let asked = false;
let host = null, lists, below; // Where Lit draws: the page, the lists of albums, and what comes after them.
let away = false;          // groovedex does not answer.

// ---- Parts
const labelledText = label => { const found = iconOf(label); return (found ? iconText(found) : '') + label; };
const buttonText = (label, variant, data) => `<button type="button" class="btn" data-variant="${variant}" ${data}>${labelledText(label)}</button>`;
// `src` may name an icon ("#person") for what has no picture. `behind` is the icon until the picture is there.
const artText = (src, behind = 'library') => `<span class="art">${iconText(src?.startsWith('#') ? src.slice(1) : behind)}${src && !src.startsWith('#') && !lost.has(src) ? `<img loading="lazy" alt="" src="${e(src)}">` : ''}</span>`;


// ---- The pages
let picturing = false;
const wantsPictures = () => state?.settings?.values.artist_pictures === 'yes' && !state.setup && route()[0] === 'library' && (form.group || 'artist') === 'artist';
async function loadPictures() {
  if (picturing || !wantsPictures()) return;
  picturing = true;
  let drawn = Date.now(), news = false;
  for (const id of new Set(state.albums.map(a => a.artistId).filter(Boolean))) {
    if (id in pictures) continue;
    if (!wantsPictures()) break;
    try { pictures[id] = await call('/api/picture', {artist: id, library: true}); } catch { pictures[id] = ''; break; } // It goes on at the next look at the library.
    news ||= !!pictures[id];
    if (news && Date.now() - drawn > 1000) { drawn = Date.now(); news = false; draw(); }
  }
  picturing = false;
  if (news) draw();
}
// The songs of the search, or all songs of the albums that the Library page shows.
function shuffled() {
  const {fields, fit, shown} = found(route()[1]), ids = fields && new Set(fit?.songs), songs = shown.flatMap(a => { const all = songsIn(a); return a.songs.flatMap((s, i) => !ids || ids.has(s.id) ? [all[i]] : []); });
  for (let i = songs.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [songs[i], songs[j]] = [songs[j], songs[i]]; }
  return songs;
}
async function need(name, value) {
  const path = PATHS[name](value), before = answers[name]?.path === path ? answers[name] : null;
  if (before && !before.old) return;
  const mine = answers[name] = {path, data: before?.data ?? null, last: answers[name]?.data || answers[name]?.last};
  try { mine.data = await call(path); } catch (error) { mine.data = {error: error.message}; }
  if (answers[name] === mine) draw();
}
// What the page needs and does not have yet. Before the draw: a template asks for nothing.
function askFacts(page, rest) {
  if (page === 'album') need('album', rest ?? '');
  else if (page === 'library' && rest === 'numbers') need('stats', fieldSearch());
  else if (page === 'library') {
    if (fieldSearch()) need('search', fieldSearch());
    if (form.kind && !state.albums.some(a => a.types.includes(form.kind))) form.kind = '';
  } else if (page === 'match') {
    const w = state.waiting.find(w => w.folders?.[0] === rest);
    if (w && match?.folder !== rest) startMatch(w.folders, w.artist, w.album);
  } else if (page === 'rematch') {
    const a = state.albums.find(a => String(a.id) === rest);
    if (a && match?.folder !== a.folder) startMatch([a.folder], a.artist, a.album, true);
  } else if (page === 'discover') {
    const who = rest?.split('/')[0], known = who && who !== 'lacking' && disco?.artist?.id !== who && !disco?.loading && artistOf(who);
    if (known) loadDiscography(known); // A bookmark, or the way back in the browser.
  }
}

const pages = {
  library: libraryPage,
  album: id => albumPage(id, from) || libraryPage(),
  inbox: inboxPage,
  match: folder => matchPage(folder) || inboxPage(),
  rematch: id => rematchPage(id) || libraryPage(),
  discover: discoverPage,
  playlists: playlistsPage,

  settings: tab => settingsNow().page(tab),
};

async function loadImported() {
  try { set.done(await call('/api/imported')); } catch (error) { fail(error.message); }
  draw();
}

async function checkPlaylist(file) {
  const before = file?.filename ? {name: file.filename, file} : checked || {name: ''}, mine = set.checked({...before, loading: true, error: ''});
  draw();
  let found;
  try { found = await call('/api/playlist', file || {}); } catch (error) { found = {...before, error: error.message}; }
  if (checked === mine) { set.checked({...found, loading: false}); draw(); }
}

// ---- Settings
const settingsNow = () => settings({state, form, edited, busy: busy()});
const SHARES = { // What the page says before it sends something.
  'share-acoustid': () => ['Send the fingerprints to AcoustID?', `Up to ${plural(state.albums.filter(a => a.release).reduce((n, a) => n + a.tracks, 0), 'song')}, without those that it has from you already. They belong to your account there.`],
  'share-musicbrainz': () => ['Add your albums to your collection at MusicBrainz?', `${plural(state.albums.filter(a => a.release).length, 'album')}. Those that are in it already stay. Your collection may be public: you choose that there.`],
};

// ---- Drawing
const route = () => { const [page, ...rest] = (location.hash.slice(1) || 'library').split('/'); return [Object.hasOwn(pages, page) ? page : 'library', rest.length ? decodeURIComponent(rest.join('/')) : undefined]; };
let shown = '', place = '', from = '#library';
const seen = {};  // How far each page was scrolled.
// A redraw may replace elements: not while the person presses a button, or has a menu or a list of choices open.
let pressed = false, choosing = 0, late = false;
const holding = () => pressed || morphing || document.querySelector('#view .menu[open]') || (document.activeElement?.tagName === 'SELECT' && $('view').contains(document.activeElement) && Date.now() < choosing);
function release() { if (late && !holding()) { late = false; draw(); } }
// ---- Motion. It shows what changed. None with reduced motion, and none for what the keyboard does often.
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const move = (el, frames, duration, more) => el && !still() ? el.animate(frames, {duration, easing: 'cubic-bezier(.2,0,0,1)', ...more}).finished.catch(() => {}) : undefined;
const spot = el => el?.getBoundingClientRect();
// The mark of the chosen tab or section slides from where it was.
function glide(now, was, down = false) {
  const is = spot(now);
  if (is && was && !typed) move(now, [{transformOrigin: '0 0', transform: down ? `translateY(${was.top - is.top}px)` : `translateX(${was.left - is.left}px) scaleX(${was.width / is.width})`}, {transformOrigin: '0 0', transform: 'none'}], 200, {pseudoElement: '::before'});
}
// Albums and the titles of their groups glide to their new places after a search, a filter or another order. Only what is on the screen is measured: the rest has no layout yet.
let stopGlide = () => {};
// `list` goes down the page. Each place that is asked for costs time, so of 3000 albums only a few are.
function onScreen(list) {
  let from = 0, end = list.length;
  while (from < end) { const middle = (from + end) >> 1; if (spot(list[middle]).bottom <= 0) from = middle + 1; else end = middle; }
  while (end < list.length && spot(list[end]).top < innerHeight) end++;
  return [...list].slice(from, end);
}
const places = () => new Map(onScreen(groupsShown()).flatMap(group => onScreen(group.querySelectorAll('.tile,.title')))
  .map(el => [el.querySelector('a')?.getAttribute('href') || el.querySelector('h2')?.textContent, [el, spot(el)]]));
function settle(before) {
  if (!before?.size || morphing || still()) return;
  const changed = () => { const all = places(), news = [...all].map(([id, [el, to]]) => [el, to, before.get(id)?.[1]]).filter(([, to, from]) => !from || Math.hypot(from.left - to.left, from.top - to.top) > 1); return news.length || all.size !== before.size ? news : null; };
  if (!changed()) return; // A redraw without news leaves a glide alone.
  stopGlide(); // Else the new places are measured on the way.
  const now = changed() || [];
  const groups = new Set(now.map(([el]) => el.closest('.group')));
  // One that was in the list, but not on the screen, comes in from that side. A title goes with the first album below it.
  const at = new Map(before.order.map((id, at) => [id, at])), seenAt = [...before.keys()].map(id => at.get(id)).filter(one => one !== undefined), first = Math.min(...seenAt), last = Math.max(...seenAt);
  const side = el => { const was = at.get((el.querySelector('a') || el.closest('.group').querySelector('.tile a')).getAttribute('href')); return was > last ? 1 : was < first ? -1 : 0; };
  for (const group of groups) group.style.contentVisibility = 'visible'; // It would cut off what comes from outside.
  const all = now.map(([el, to, from]) => from ? animate(el, {transform: [`translate(${from.left - to.left}px, ${from.top - to.top}px)`, 'translate(0px, 0px)']}, {type: spring, visualDuration: .3, bounce: .15})
    : side(el) ? animate(el, {transform: [`translate(0px, ${side(el) * 64}px)`, 'translate(0px, 0px)'], opacity: [0, 1]}, {type: spring, visualDuration: .3, bounce: 0})
    : animate(el, {opacity: [0, 1]}, {duration: .2}));
  const stop = stopGlide = () => { stopGlide = () => {}; for (const one of all) one.cancel(); for (const el of [...groups, ...now.map(([el]) => el)]) el.removeAttribute('style'); };
  Promise.allSettled(all.map(one => one.finished)).then(() => { if (stopGlide === stop) stop(); });
}
// A row that the person takes off the list closes first. A row of a list only: not a notice on an album.
async function close(row) {
  if (row?.matches('.item')) await move(row, [{height: `${row.offsetHeight}px`, overflow: 'clip'}, {height: 0, paddingBlock: 0, marginBottom: '-12px', borderWidth: 0, opacity: 0, overflow: 'clip'}], 180);
}
// Between the lists and an album its cover moves, and nothing else. Redraws wait: they would end it.
let morphing = null;
async function go(from, to) {
  const album = address => address.match(/^#album\/\d+$/)?.[0], id = album(from) || album(to);
  const find = () => [...document.querySelectorAll(`#view .top>.art, #view a[href="${id}"] .art`)].find(el => !el.closest('[data-away]') && spot(el).bottom > 0 && spot(el).top < innerHeight);
  const old = id && !album(from) !== !album(to) && document.startViewTransition && !still() && find();
  if (!old) return draw();
  let now, around;
  old.style.viewTransitionName = 'cover';
  const mine = morphing = document.startViewTransition(() => {
    old.removeAttribute('style');
    draw();
    now = find();
    if (!now) return;
    now.style.viewTransitionName = 'cover';
    around = [now.closest('.group'), now.closest('.tile')].filter(Boolean);
    for (const el of around) el.style.contentVisibility = 'visible'; // What is new is skipped until its first frame, and has no picture then.
  });
  mine.ready.catch(() => {}); // The next one may cut it short.
  try { await mine.finished; } finally { for (const el of [now, ...around || []]) el?.removeAttribute('style'); if (morphing === mine) { morphing = null; release(); } }
}
// Each in a box of its own: a new element beside the albums makes Firefox work out the style of all of them again.
function makeHost() {
  if (host?.isConnected) return;
  [host, lists, below] = ['lit', '', 'lit below'].map(className => Object.assign(document.createElement('div'), {className}));
  lists.id = 'grid';
  const around = Object.assign(document.createElement('div'), {className: 'lit'});
  around.replaceChildren(host);
  $('view').replaceChildren(around, lists, below);
}
// What is shown instead of a page.
function alone(content) {
  makeHost();
  render(shown = content, host);
  showGrid(lists, null);
  render(nothing, below);
}
let rows = Infinity; // How many of each list a draw may make: see `firstOf`.
function draw() {
  if (away) {
    $('activity').hidden = true;
    alone(html`<h1 class="sr-only">groovedex</h1>${empty('alert', 'groovedex is not running', 'Start it again with “groovedex ui”. This page comes back by itself.', button('Try again', 'outline', {'data-refresh': true}))}`);
    return;
  }
  if (!state) return;
  const [page, rest] = route(), here = {album: 'library', rematch: 'library', match: 'inbox'}[page] || page, moved = place !== (location.hash || '#library');
  const inbox = state.setup ? 0 : arrived().length + onTheWay().length + broken().length + importRows().length + stuck().length;
  const chosenNow = () => $('nav').querySelector('[aria-current]'), section = moved ? spot(chosenNow()) : null;
  render(state.setup ? nothing : Object.entries(SECTIONS).map(([id, name]) => html`<a href="#${id}" aria-current=${id === here ? 'page' : nothing}>${icon(id)}<span>${name}</span><small>${{library: state.albums.length, inbox}[id] || ''}</small></a>`), $('nav'));
  if (moved) glide(chosenNow(), section, true);
  if (!moved && holding()) { late = true; return; }
  if (moved) {
    seen[place] = scrollY;
    $('view').querySelectorAll('.menu[open]').forEach(menu => { menu.open = false; });
    if (location.hash === '' || location.hash.startsWith('#library')) from = location.hash || '#library';
  }
  if (state.setup || page === 'settings') { for (const [k, v] of Object.entries({auto: state.settings.auto, ...state.settings.values})) if (!isKey(k) && !(state.setup && ['old', 'keep', 'prefer'].includes(k)) && (form[`set-${k}`] === undefined || moved && !edited.has(`set-${k}`))) form[`set-${k}`] = v; }
  form.group ??= 'artist'; form.which ??= 'all'; form['check-unchecked'] ??= true;
  if (!state.setup) askFacts(page, rest);
  const deeper = /^#(album|rematch|match)\b/.test(place), top = moved && deeper && seen[location.hash || '#library'] || 0;
  if (moved) rows = top ? Infinity : 30;
  beBrief(rows);
  const content = state.setup ? settingsNow().setup() : pages[page](rest), grid = takeAlbums();
  const chosen = () => $('view').querySelector('nav.tabs [aria-current]'), tab = moved ? chosen() : null, bar = tab?.parentElement.ariaLabel, was = spot(tab);
  const before = places();
  before.order = moved && deeper ? [] : orderShown();
  keepFocus(() => {
    const whole = moved || !shown;
    const many = moved && host?.isConnected ? host.querySelectorAll('.item,tr') : [];
    if (many.length > 60) {
      const old = host;
      old.before(host = Object.assign(document.createElement('div'), {className: 'lit'}));
      old.hidden = true;
      discard(old, many);
    }
    makeHost();
    render(content, host);
    showGrid(lists, grid);
    render(grid?.songs ?? nothing, below);
    shown = content;
    for (const [id, value] of Object.entries(form)) { const input = $(id); if (input?.type === 'checkbox') input.checked = value; else if (input && input.value !== value) input.value = value; }
    if (whole) $('view').querySelectorAll('.tabs [aria-current]').forEach(tab => { tab.parentElement.scrollLeft = tab.offsetLeft - tab.parentElement.offsetLeft - 40; });
    if (was && chosen()?.parentElement.ariaLabel === bar) glide(chosen(), was);
  });
  if (moved) {
    const first = !place, left = place;
    place = location.hash || '#library';
    document.title = `${$('view').querySelector('h1')?.textContent || 'groovedex'} · groovedex`;
    if (!first) { scrollTo(0, top); const link = deeper ? [...$('view').querySelectorAll(`a[href=${JSON.stringify(left)}]:not([tabindex])`)].find(a => !a.closest('[data-away]')) : null; link?.closest('.group')?.removeAttribute('inert'); (link || $('view')).focus({preventScroll: true}); }
    if (page === 'library') loadPictures();
    if (page === 'discover' && !state.setup) loadMusic();
    if (location.hash === '#inbox/folders' && !state.setup) loadImported();
    if (location.hash === '#playlists/checked' && !state.setup && !checked?.loading) checkPlaylist(); // The library may have changed.
  }
  settle(before);
  if (wasCut()) afterFrame(() => { if (wasCut()) { rows *= 2; draw(); } });
}
// A redraw makes new elements: give the focus back to the one that stands for the old one.
const sign = el => el.id || JSON.stringify([{...el.dataset, now: ''}, el.getAttribute('href')]);
const twin = (tag, signed) => [...document.querySelectorAll(tag)].find(el => sign(el) === signed);
function keepFocus(change) {
  const old = document.activeElement, before = old && sign(old), at = old?.selectionStart;
  change();
  if (!old || old === document.body || old === document.activeElement) return; // One that was moved lost it too.
  const now = old.isConnected ? old : twin(old.tagName, before);
  if (!now) return $('view').focus({preventScroll: true}); // It is gone: go on from the page, not from its start.
  now.focus({preventScroll: true});
  if (at != null && now.setSelectionRange) try { now.setSelectionRange(at, at); } catch {} // Not every input has a caret.
}
// Writes only what differs: what stays keeps its focus, its picture and its animation.
function renew(box, html) {
  const next = document.createElement('template');
  next.innerHTML = html;
  merge(box, next.content);
}
// What an element is about: a row that goes must not turn into the one below it.
const subject = el => el.nodeName + (el.nodeType !== 1 ? '' : el.id || (el.matches('a,button') ? sign(el) : el.querySelector('h1,h2,h3,b')?.textContent ?? ''));
function merge(box, next) {
  const old = [...box.childNodes], now = [...next.childNodes];
  let from = 0, end = 0;
  while (from < old.length && from < now.length && old[from].isEqualNode(now[from])) from++;
  while (end < old.length - from && end < now.length - from && old.at(-1 - end).isEqualNode(now.at(-1 - end))) end++;
  const some = Map.groupBy(old.slice(from, old.length - end), subject), stay = now.slice(from, now.length - end).map(node => [node, some.get(subject(node))?.shift()]);
  for (const gone of [...some.values()].flat()) gone.remove(); // First, so that what stays does not have to move.
  let at = box.childNodes[from] || null;
  for (const [node, here] of stay) {
    if (here && !here.isEqualNode(node)) change(here, node);
    if (here && here === at) at = at.nextSibling; else box.insertBefore(here || node, at);
  }
}
function change(old, now) {
  if (old.nodeType !== 1) { old.nodeValue = now.nodeValue; return; }
  for (const {name} of [...old.attributes]) if (!now.hasAttribute(name)) old.removeAttribute(name);
  for (const {name, value} of now.attributes) if (old.getAttribute(name) !== value) old.setAttribute(name, value);
  if (old.type === 'checkbox') old.checked = now.checked; // Once ticked by hand, it no longer follows the attribute.
  merge(old, now);
}
// What went wrong beside a task that did its work. The log has more.
const DOING = {Import: 'Importing', check: 'Checking the library', missing: 'Finding missing songs', dedupe: 'Finding duplicate albums', lyrics: 'Getting lyrics', tags: 'Getting tags from MusicBrainz', playlist: 'Making a playlist',
  smart: 'Making playlists', clear: 'Clearing imported downloads', clean: 'Moving leftover files to the trash', search: 'Saving the list of albums', rule: 'Making a playlist', mix: 'Making a mix', listenbrainz: 'Making playlists from ListenBrainz', listens: 'Reading your plays', phone: 'Making the copy for the phone', diff: 'Comparing', backup: 'Backup', server: 'Asking the music server', lacking: 'Looking for the albums you lack', share: 'Sending what you share', concert: 'Making a playlist of a concert', remove: 'Removing an album', edit: 'Changing tags', cover: 'Changing the cover', covers: 'Looking for covers', changed: 'Reading the tags of the files', restore: 'Restoring old files', delete: 'Deleting old files', rematch: 'Changing the match', 'Audio analysis': 'Checking the sound'};
let closed = false, doing = {};  // The box of a finished task was closed; what the task is about, if this page started it.
let shownLog = null, oldLog = null;  // The log on the screen; that of an automatic import, while it is open.
let told = '';
// groovedex sends only the new lines of a log that the page has. `end`: how many lines that log has.
function takeJob(now) {
  const start = job.end - job.lines.length, more = now.number === job.number && now.first >= start && now.first <= job.end;
  now.end = now.first + now.lines.length;
  if (job.running && !now.running && /^covers?$/.test(job.title)) set.coversAt(Date.now());
  if (more) now.lines = [...job.lines.slice(0, now.first - start), ...now.lines].slice(-2000);
  drawJob(now);
}
const stopWord = () => job.stopping ? 'Stop at once' : queued().length ? 'Stop all' : 'Stop';
function drawJob(now) {
  set.job(now);
  if (job.running) closed = false;
  const what = DOING[job.title] || (job.request || /download|better|repair/i.test(job.title) ? 'Searching Soulseek' : job.title), queue = queued().length;
  const who = job.request?.title || (doing.title === job.title && doing.who), albums = importing(),
    done = job.total ? `${job.done} of ${plural(job.total, job.unit || 'song')}` : '',
    count = job.after ? [AFTER[job.after], done].filter(Boolean).join(', ') : albums.length ? `${albums.filter(a => a.step in ENDS).length} of ${plural(albums.length, 'album')}` : done;
  const end = job.running ? '' : job.stopping ? 'Stopped' : job.failed && job.reason ? job.reason : troubled() ? `Finished with ${plural(troubled(), 'problem')}` : job.failed ? 'Finished with problems, see the log' : 'Finished';
  const news = job.title && !closed ? `${what}${who ? `, ${who}` : ''}: ${end || 'started'}` : '';
  if (news && news !== told) $('live').textContent = told = news;
  const said = job.running && job.stopping ? 'Stopping' : [job.running ? count : end, queue ? `${queue} more in the queue` : ''].filter(Boolean).join(' · ');
  const content = starting && !job.running ? html`<div><p class="what">${icon('running')}Starting…</p></div><div></div>` : !job.title || closed ? nothing
    : html`<div><p class="what">${icon(job.running ? 'running' : job.failed || troubled() ? 'alert' : job.stopping ? 'stop' : 'done')}${what}</p> ${who ? html`<p class="who">${who}</p>` : nothing}
    <p class="${!job.running && job.failed ? 'warn' : 'muted'} queue">${said}</p></div>
    <div>${job.running ? button(stopWord(), 'outline', {'data-stop': true}) : nothing}${!job.running && troubled() ? button('Show problems', 'outline', {'data-problems': true}) : nothing}${button('Show log', !job.running && job.failed && !troubled() ? 'outline' : 'ghost', {'data-log': true})}${job.running ? nothing : button('Close', 'ghost', {'data-done': true})}</div>`;
  const box = $('activity');
  box.hidden = content === nothing || away; box.toggleAttribute('data-running', job.running);
  keepFocus(() => render(content, box));
  const stop = $('log').querySelector('[data-stop]');
  stop.hidden = !job.running || oldLog != null; render(labelled(stopWord()), stop);
  if ($('log').open) drawLog();
}
function drawLog() {
  const log = oldLog ?? job.lines.join('\n'), lines = $('lines');
  $('log-about').textContent = oldLog == null ? 'What groovedex is doing, line by line' : 'What this automatic import did';
  if (shownLog === log) return;
  const end = lines.scrollHeight - lines.scrollTop - lines.clientHeight < 40, picked = getSelection();
  // Only the new lines are added: a selection in the others stays.
  if (shownLog && log.startsWith(shownLog)) lines.append(...colored((shownLog.match(/\x1b\[[\d;]*m/g)?.at(-1) || '') + log.slice(shownLog.length)));
  else if (!picked.isCollapsed && lines.contains(picked.anchorNode) && job.running && oldLog == null) return; // Old lines were dropped: draw it once nothing is selected.
  else lines.replaceChildren(...colored(log));
  shownLog = log;
  if (end) lines.scrollTop = lines.scrollHeight;
}
// Terminal colors as spans: the codes of "\x1b[1;32m" become the classes a1 and a32. A reset has no style.
const colored = text => text.split(/\x1b\[([\d;]*)m/).reduce((spans, part, i, parts) => {
  if (i % 2 || !part) return spans; // A code, or nothing between two.
  const span = document.createElement('span');
  span.className = (parts[i - 1] ?? '').split(';').map(code => `a${+code}`).join(' ');
  span.textContent = part;
  spans.push(span);
  return spans;
}, []);
function openLog() { if (!$('log').open) $('log').showModal(); drawLog(); $('lines').scrollTop = $('lines').scrollHeight; }

async function openPlayer(id) { try { await call('/api/open', {album: id}); say('The player has started'); } catch (error) { fail(error.message); } }

// ---- Correct by hand
async function sendEdit(change) {
  const a = state.albums.find(a => a.id === editing.id), s = a?.songs.find(s => String(s.id) === editing.song);
  $('edit').close();
  if (a) await run({tool: 'edit', folder: a.folder, ...(s ? {song: `${s.disc}-${s.number}`} : {}), ...change}, by(s ? s.title : a.album, a.artist));
}
function takeCover(choice) {
  const a = state.albums.find(a => a.id === choosingCover.id);
  $('covers').close();
  if (a) run({tool: 'cover', folder: a.folder, ...choice}, by(a.album, a.artist));
}

// ---- Talking to the server
let hush, undoing;
function say(message, undo, bad = false) {
  const box = $('notice');
  undoing = undo;
  $(bad ? 'alarm' : 'live').textContent = ''; $(bad ? 'alarm' : 'live').textContent = message;
  render(html`${icon(bad ? 'alert' : 'done')}<span class="${bad ? 'bad' : ''}">${message}</span>${undo ? button('Undo', 'outline', {'data-undo': true}) : nothing}${bad ? button('Close', 'ghost', {'data-hush': true}) : nothing}`, box);
  box.hidePopover(); box.showPopover(); // On top, also of an open dialog.
  move(box, [{opacity: 0, transform: 'translateY(8px)'}, {opacity: 1, transform: 'none'}], 180);
  lasting = bad; quiet();
  // What was pressed is gone: Undo would be far away for the keyboard.
  if (undo && typed && [document.body, $('view')].includes(document.activeElement)) box.querySelector('[data-undo]').focus();
}
// A message leaves after a while, but not an error, nor while the person is on it.
let lasting = false;
function quiet() { clearTimeout(hush); if (!lasting) hush = setTimeout(() => $('notice').hidePopover(), 8000); }
const fail = message => { if (!away) say(message, null, true); }; // While groovedex is away, the page says so already.
async function call(path, body) {
  let response;
  try { response = await fetch(path, body ? {method: 'POST', headers: {'X-Groovedex': '1', 'Content-Type': 'application/json'}, body: JSON.stringify(body)} : {cache: 'no-store'}); } // Or Chromium waits for the same request before it.
  catch { away = true; draw(); throw Error('groovedex is not running'); }
  if (away) { away = false; shown = ''; drawJob(job); draw(); }
  const answer = await response.json();
  if (!response.ok) throw Error(answer.error);
  return answer;
}
let polling = false, loads = 0;
const follow = () => { if (job.running && !polling) { polling = true; setTimeout(poll, 1000); } };
const have = () => `number=${job.number ?? -1}&known=${job.end || 0}`;
const getJob = () => call(`/api/job?${have()}`);
// True if it worked. Only the newest answer counts: an older one may arrive after it.
async function load() {
  const mine = ++loads;
  try {
    const now = await call(`/api/state?${have()}`);
    if (mine !== loads) return true;
    now.looking ??= []; // An older groovedex does not send them.
    if (state?.setup && !now.setup) { // It has a library now, from here or from a terminal.
      Object.keys(form).filter(name => name.startsWith('set-')).forEach(name => { delete form[name]; edited.delete(name); });
      place = '#setup';
      location.hash = now.sources.length ? '#inbox' : '#library';
    }
    const first = !state || state.setup;
    if (!first && now.library !== state.library) closePlayer(); // The numbers of its songs are those of the other library.
    set.state(now);
    for (const one of Object.values(answers)) one.old = true;
    if (first && !state.setup) loadRecent();
    for (const w of state.waiting) w.folders?.forEach((folder, i) => { const songs = w.parts?.[folder]; names[folder] = songs ? [by(list(songs), w.artist), w.joins ? w.joins.split(' – ').slice(1).join(' – ') : w.album] : [i ? folder.split('/').pop() : by(w.album || w.name, w.artist)]; });
    takeJob(state.job); draw(); loadDownloads(); follow();
    return true;
  } catch (error) {
    if (state || away) fail(`Cannot read the library: ${error.message}`);
    else alone(html`<h1 class="sr-only">groovedex</h1>${empty('alert', 'The library cannot be read', error.message, button('Try again', 'primary', {'data-refresh': true}))}`);
    return false;
  }
}
async function poll() {
  try {
    const before = [job.request, job.waiting, job.stopping], albums = [job.albums, job.after];
    takeJob(await getJob());
    if (!job.running) { polling = false; await load(); return refreshMarks(); }
    if (!same([job.albums, job.after], albums)) draw();
    setTimeout(poll, 1000);
    if (!same([job.request, job.waiting, job.stopping], before)) { draw(); load(); if (!same(job.request, before[0])) refreshMarks(); } // The next one of the queue started: show what the last one did.
  } catch (error) { fail(`groovedex does not answer: ${error.message}`); setTimeout(poll, 5000); }
}
let looking = false, idle = 0;
async function loadDownloads() {
  if (looking || state?.setup || !state?.settings.values.slskd_key || document.hidden || asked && route()[0] === 'settings') return;
  looking = true;
  let now;
  try { now = await call('/api/downloads'); } catch (error) { now = {error: error.message}; }
  looking = false; idle = 0;
  const first = !asked;
  asked = true;
  const arrivals = all => Object.values(all).map(d => [d.state, d.checking]), changed = !same(arrivals(now), arrivals(downloads));
  if (!first && same(now, downloads)) return;
  set.downloads(now);
  draw();
  if (changed || first) load(); // Which folders are ready depends on it.
}
// Every 5 seconds. With no download on its way, slskd is asked every 30 seconds.
async function look() {
  if (away || !state) return load();
  if (document.hidden) return;
  if (state.setup) return load(); // A terminal may set the library.
  if (!polling && !starting) try { // Another window, or the repair of the downloads, may have started a task.
    const now = await getJob();
    if (!polling && now.number !== job.number) { takeJob(now); draw(); follow(); load(); } // Which folders are ready depends on it.
  } catch {} // The next look tells.
  if (job.running || ++idle >= 6 || downloads.error || Object.values(downloads).some(d => ['active', 'checking'].includes(d.state))) loadDownloads();
}
// Something small, that the page shows before groovedex has answered. If it fails, the page gets the truth.
async function act(path, body) {
  try { await call(path, body); load(); return true; } catch (error) { await load(); fail(error.message); return false; }
}
// A task: the buttons turn grey at once.
async function start(path, body) {
  if (starting) return false;
  set.starting(true); drawJob(job); draw();
  let problem = '';
  try { await call(path, body); takeJob(await getJob()); } catch (error) { problem = error.message; }
  set.starting(false); drawJob(job); draw(); follow(); load();
  if (problem) fail(problem);
  return !problem;
}
async function run(body, who = '') {
  if (who) doing = {title: body.tool, who};
  return start('/api/run', body);
}
// Imports and downloads. They show as queued at once. Returns those that groovedex refused.
async function askFor(requests) {
  const behind = job.running, mine = requests.filter(r => !like(r, job.request) && !queued().some(w => like(w, r))), refused = [];
  if (!mine.length) return refused;
  set.sending([...sending, ...mine]); drawJob(job); draw();
  let problem = '';
  try { for (const r of (await call('/api/queue', {requests: mine})).refused) { problem = r.error; refused.push(r.request); } } catch (error) { problem = error.message; refused.push(...mine); }
  try { takeJob(await getJob()); } catch {} // The next look tells.
  set.sending(sending.filter(s => !mine.includes(s))); drawJob(job); draw(); follow(); load();
  if (problem) fail(problem); else if (behind) say('Added to the queue');
  return refused;
}
async function stop(request) {
  if (job.running && job.stopping && (!request || like(request, job.request))) {
    if (await sure('Stop at once?', 'groovedex finishes the file that it writes, and then stops. Use this only if that takes too long: the file may stay incomplete. Then import its album again.', 'Stop at once', 'danger') && job.running && job.stopping) act('/api/stop', {now: true});
    return;
  }
  if (!request && queued().length && !await sure('Stop everything?', `The task that runs stops, and ${plural(queued().length, 'task')} in the queue ${queued().length === 1 ? 'is' : 'are'} dropped.`, 'Stop all', 'danger')) return;
  if (!request || like(request, job.request)) job.stopping = true;
  job.waiting = request ? job.waiting.filter(w => !like(w, request)) : [];
  if (request) job.stuck = stuck().filter(r => !like(r, request));
  drawJob(job); draw();
  act('/api/stop', request ? {request} : {});
}
const mark = (path, ok) => { const s = state.suspects.find(s => s.path === path); if (s) s.ok = ok; draw(); };
async function hide(path, on, off, name) { if (await act(path, on)) say(`${name} is hidden`, () => act(path, off)); }
async function startMatch(folders, artist, album, library = false) {
  form.also = [];
  Object.assign(form, {'match-artist': artist, 'match-album': album, 'match-release': ''});
  await loadMatches(folders, library);
}
async function loadMatches(folders, library) {
  const mine = set.match({folder: folders[0], folders, library, loading: true, error: '', list: [], songs: '', open: new Set(), unanswered: []});
  const wanted = {folders, library, artist: form['match-artist'], album: form['match-album'], release: form['match-release'], also: form.also || []};
  await null; // Called before a draw: that one comes first.
  draw();
  try { ({matches: mine.list, song_list: mine.songs, unanswered: mine.unanswered = []} = await call('/api/matches', wanted)); } catch (error) { mine.error = error.message; }
  mine.loading = false;
  if (match === mine) { $('live').textContent = mine.error || `${plural(mine.list.length, 'release')} found`; draw(); }
}
async function startImport(folders, more = {}) {
  const chosen = options('import'), rows = state.waiting.filter(w => folders.includes(w.folders?.[0]));
  const title = rows.length === 1 ? rowName(rows[0]) : plural(rows.length, 'album'), direct = !job.running;
  if (rows.some(hurt)) more = {...more, damaged: true}; // The page has said so.
  setImport({});
  if (route()[0] === 'match') location.hash = '#inbox';
  const refused = await askFor([{tool: 'import', folders, ...chosen, ...more, title, art: rows.length === 1 ? `/cover?folder=${encodeURIComponent(folders[0])}` : ''}]);
  if (refused.length) { setImport(chosen); draw(); } else if (chosen['dry-run'] && direct) openLog();
}
async function loadRecent() { try { set.recent(await call('/api/recent')); draw(); } catch {} } // Only a shortcut.
let musics = 0;
async function loadMusic() {
  const mine = ++musics;
  try { const now = await call('/api/discover'); if (mine === musics) { set.music(now); draw(); } } catch (error) { if (mine === musics) fail(`Cannot read what is new: ${error.message}`); }
}
// "Look now" and "Find artists": the lists show what is known, also if a service does not answer.
async function askMusic(path) {
  if (asking) return;
  set.asking(path); draw();
  $('live').textContent = path === 'new' ? 'Asking MusicBrainz…' : 'Asking ListenBrainz…';
  let problem = '';
  try { await call(`/api/${path}`, {}); } catch (error) { problem = error.message; }
  set.asking('');
  await loadMusic();
  draw();
  if (problem) fail(problem); else if (music) $('live').textContent = path === 'new' ? plural(music.releases.length, 'new release') : `${plural(music.artists.length, 'artist')} found`;
}
// Also saves an artist for later (kind "saved"): it leaves the suggestions too.
async function hideMusic(one, off = true) {
  const saved = one.kind === 'saved', key = off ? one.kind === 'release' ? 'releases' : 'artists' : saved ? 'saved' : 'hidden';
  music[key] = music[key].filter(x => x.id !== one.id);
  draw();
  let problem = '';
  try { await call('/api/hide-music', {kind: one.kind, id: one.id, hide: off}); } catch (error) { problem = error.message; }
  await loadMusic();
  if (problem) fail(problem); else if (off || saved) say(`${one.name} is ${!saved ? 'hidden' : off ? 'saved for later' : 'not saved any more'}`, () => hideMusic(one, !off));
}
// One player, for songs of the library, replaced files and previews. It stays while the page is redrawn. The last press counts.
// `key`: what was started, for its button. `compare`: the two songs are an old file and the present one.
function play(key, songs, at = 0, compare = false) { set.player({key, songs, at, compare}); playSong(); }
// `find` asks groovedex for the songs. Until it answers, the button says "Stop".
async function playLater(key, find, none) {
  closePlayer();
  const mine = set.player({key, songs: [], at: 0});
  draw();
  let problem = '';
  try { mine.songs = await find(); } catch (error) { problem = error.message; }
  if (player !== mine) return;
  if (mine.songs.length) return playSong();
  closePlayer();
  if (problem) fail(problem); else say(none);
}
const listen = artist => playLater(`artist ${artist.id}`, async () =>
  (await call('/api/listen', {artist: artist.id})).songs.map(song => ({...song, artist: artist.name, quality: 'Preview'})), `There is no preview of ${artist.name}`);
const hearFolder = w => playLater(`folder ${w.folders[0]}`, async () => (await call('/api/songs', {folders: w.folders})).songs.map(s =>
  songAt(s.title, s.artist, s.quality, `folder=${encodeURIComponent(s.folder)}&file=${encodeURIComponent(s.file)}`, {name: w.album || w.name, cover: `/cover?folder=${encodeURIComponent(s.folder)}`})), `There is no song to play in ${w.name}`);
function playSong() {
  const song = player.songs[player.at], name = by(song.title, song.artist), last = player.compare || player.at + 1 >= player.songs.length;
  const about = [player.compare ? ['Old file', 'Present file'][player.at] : '', song.quality].filter(Boolean).join(' · '), leaves = last && document.activeElement === $('player-next');
  $('player').hidden = false;
  const {album} = song, goal = album?.id ? `#album/${album.id}` : '';
  $('player-song').textContent = song.title;
  $('player-artist').textContent = song.artist;
  $('player-album').textContent = album?.name || '';
  for (const id of ['player-song', 'player-album']) if (goal) $(id).href = goal; else $(id).removeAttribute('href');
  const picture = artText(album?.cover || goal && cover(album));
  if ($('player-art').dataset.now !== picture) $('player-art').innerHTML = $('player-art').dataset.now = picture; // Songs of one album share it.
  $('player-about').textContent = about;
  $('player-next').disabled = last;
  $('player-switch').hidden = !player.compare;
  $('player-lyrics').hidden = song.quality === 'Preview';
  if (leaves) $('player-toggle').focus();
  $('live').textContent = `Playing: ${name}, ${about}`;
  $('audio').src = song.url;
  if (!player.moving) $('audio').play().catch(() => {}); // The browser may want another press first.
  if (lyrics) song.quality === 'Preview' ? hideLyrics() : showLyrics();
  draw();
}
const togglePlay = () => { if ($('audio').paused) $('audio').play().catch(() => {}); else $('audio').pause(); };
// The space bar plays and pauses, whatever has the focus: Enter presses a button. Not where a space is written or ticks a box.
function spaceKey(event) {
  const {tagName, type, value} = event.target;
  if (!player || event.key !== ' ' || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
  if (tagName === 'SELECT' || ['checkbox', 'radio'].includes(type) || (tagName === 'TEXTAREA' || tagName === 'INPUT' && type !== 'range') && value) return;
  event.preventDefault(); // Also on `keyup`, or Firefox presses the button.
  if (event.type === 'keydown' && !event.repeat) togglePlay();
}
// As players do: first back to the start of the song, then to the one before.
function songBefore() {
  if (!player) return;
  if (player.compare || !player.at || $('audio').currentTime > 3) $('audio').currentTime = 0; else { player.at--; playSong(); }
}
function nextSong() { if (player && ++player.at < player.songs.length) playSong(); else closePlayer(); }
// The other file from the same position. Until that is loaded, the audio element knows no position.
function switchFile() {
  const audio = $('audio');
  if (!player.moving) player.moving = {to: audio.currentTime, paused: audio.paused && !audio.ended};
  player.at = 1 - player.at;
  playSong();
}
function goOn() {
  if (!player?.moving) return;
  const audio = $('audio'), {to, paused} = player.moving;
  player.moving = null;
  if (to < audio.duration) audio.currentTime = to;
  if (!paused) audio.play().catch(() => {});
}
function closePlayer() {
  if (!player) return;
  set.player(null);
  hideLyrics();
  if ($('player').contains(document.activeElement)) $('view').focus({preventScroll: true});
  $('player').hidden = true;
  $('audio').pause(); $('audio').removeAttribute('src'); $('audio').load(); // Ends its connection too.
  draw();
}
const slide = (input, part) => input.style.setProperty('--slider-value', `${part * 100}%`);
function showTime() {
  const audio = $('audio'), at = $('player-at'), long = Number.isFinite(audio.duration) ? audio.duration : 0, now = clock(audio.currentTime) || '0:00', all = clock(long) || '0:00';
  at.max = Math.ceil(long);
  at.value = audio.currentTime;
  slide(at, long && audio.currentTime / long);
  at.setAttribute('aria-valuetext', `${now} of ${all}`);
  $('player-now').textContent = now;
  $('player-long').textContent = all;
}
function showPlaying() {
  const paused = $('audio').paused;
  $('player-toggle').setAttribute('aria-label', paused ? 'Play' : 'Pause');
  document.body.toggleAttribute('data-playing', !paused); // The icon of the button, and the bars of the song.
}
function showVolume() {
  const {muted, volume} = $('audio'), silent = muted || !volume;
  $('player-volume').value = muted ? 0 : volume * 100;
  slide($('player-volume'), muted ? 0 : volume);
  $('player-mute').setAttribute('aria-pressed', muted);
  $('player-sound').setAttribute('href', silent ? '#i-mute' : '#i-sound');
}

// The lyrics of the song that plays, in place of the page. `lyrics`: null while they are closed; `at`: the line that is sung; `shown`: the line that was scrolled to. `reading`: when the person last moved in them.
let lyrics = null, frame = 0, reading = 0;
const lyricsOf = (lines, translated = []) => !lines.length ? '<p class="muted">This file has no lyrics. “Get lyrics” in <a href="#library/maintenance">Maintenance</a> looks for them.</p>' : lines.map(({at, parts}, i) => {
  const words = parts.map(([from, text]) => `<span${from === null ? '' : ` data-from="${from}"`}>${e(text)}</span>`).join('') + (translated[i] ? `<small>${e(translated[i])}</small>` : '');
  return at === null ? `<p>${words || '&nbsp;'}</p>` : `<button type="button" data-line="${at}" ${words ? '' : 'aria-label="No words"'}>${words || '<span>♪</span>'}</button>`;
}).join('');
const lineAt = (lines, now) => lines.findLastIndex(({at}) => at !== null && at <= now);
async function showLyrics() {
  const song = player.songs[player.at], mine = lyrics = {lines: null, at: -1}, panel = $('lyrics');
  const {translator_key: key, translate_to: to} = state.settings.values, words = () => key && to && mine.lines?.some(line => line.parts.length) ? buttonText(mine.translated ? 'Hide the translation' : 'Translate', 'outline', 'data-translate') : '';
  const show = html => { panel.innerHTML = `<h2 class="sr-only">Lyrics of ${e(by(song.title, song.artist))}</h2>${words()}<div class="${mine.lines?.some(line => line.at !== null) ? 'timed' : ''}">${html}</div>`; };
  panel.hidden = false; $('view').inert = true; reading = 0;
  $('player-lyrics').setAttribute('aria-pressed', true);
  show('<p class="muted">Reading the lyrics…</p>');
  let lines = [], problem = '';
  try { ({lines} = await call(song.url.replace('/audio', '/api/lyrics'))); } catch (error) { problem = error.message; }
  if (lyrics !== mine) return;
  mine.lines = lines; mine.url = song.url;
  mine.redraw = () => { show(lyricsOf(lines, mine.translated)); mine.at = mine.shown = -1; followLyrics(); };
  show(problem ? `<p class="muted">The lyrics cannot be read: ${e(problem)}</p>` : lyricsOf(lines));
  panel.scrollTo({top: 0, behavior: 'instant'}); // Not past the lines of the song before.
  followLyrics();
}
// Only after a press: the service gets the words, and counts them.
async function translateLyrics() {
  const mine = lyrics, b = $('lyrics').querySelector('[data-translate]');
  if (!mine?.redraw) return;
  if (mine.translated) delete mine.translated;
  else {
    let wrong = '';
    await hold(b, async () => { try { mine.translated = (await call('/api/translate', Object.fromEntries(new URL(mine.url, 'http://127.0.0.1').searchParams))).lines; } catch (error) { wrong = error.message; } });
    if (wrong) return fail(wrong);
    if (lyrics !== mine) return;
  }
  mine.redraw();
  $('lyrics').querySelector('[data-translate]')?.focus({preventScroll: true});
}
function hideLyrics() {
  if (!lyrics) return;
  lyrics = null;
  cancelAnimationFrame(frame);
  if ($('lyrics').contains(document.activeElement)) $('player-lyrics').focus();
  $('lyrics').hidden = true; $('view').inert = false;
  $('player-lyrics').setAttribute('aria-pressed', false);
}
// Lights the line and its words, and keeps the line in sight, unless the person reads elsewhere.
function followLyrics() {
  cancelAnimationFrame(frame);
  if (!lyrics?.lines) return;
  const audio = $('audio'), panel = $('lyrics'), now = audio.currentTime + .05, at = lineAt(lyrics.lines, now), rows = panel.querySelector('.timed')?.children;
  if (!rows) return;
  if (at !== lyrics.at) {
    rows[lyrics.at]?.removeAttribute('aria-current');
    lyrics.at = at;
    rows[at]?.setAttribute('aria-current', true);
  }
  if (rows[at] && at !== lyrics.shown && Date.now() - reading > 4000) {
    lyrics.shown = at;
    panel.scrollTo({top: rows[at].offsetTop - panel.clientHeight * .35});
  }
  if (rows[at]) for (const word of rows[at].children) word.classList.toggle('later', Number(word.dataset.from || 0) > now);
  if (!audio.paused) frame = requestAnimationFrame(followLyrics);
}
async function cannotPlay() {
  if (!player?.songs.length) return;
  const song = player.songs[player.at];
  closePlayer();
  try { await getJob(); } catch {} // Is it groovedex that is gone? Then the page says that.
  fail(song.quality === 'Preview' ? `The preview of “${song.title}” cannot be played. Try again.` : `“${song.title}” cannot be played: this browser does not know the format, or the file is gone.`);
}
async function loadDiscography(artist, fresh = false) {
  const mine = set.disco({loading: true, artist, chosen: new Set()});
  $('live').textContent = 'Searching MusicBrainz…';
  const goal = artist ? `#discover/${artist.id}` : '#discover';
  if (!fresh && (artist ? !location.hash.startsWith(goal) : location.hash !== goal)) location.hash = goal;
  await null; // Called before a draw: that one comes first.
  draw();
  try {
    if (!artist) { mine.artists = await call('/api/artists', {name: form['artist-name'] || ''}); const exact = mine.artists.filter(a => a.exact); if (exact.length === 1) artist = exact[0]; }
    if (artist && !location.hash.startsWith(`#discover/${artist.id}`)) { mine.artist = artist; if (route()[0] === 'discover') history.replaceState(null, '', `#discover/${artist.id}`); }
    if (artist) Object.assign(mine, {artist}, await call('/api/discography', {artist, fresh}));
  } catch (error) { mine.error = error.message; }
  mine.loading = false;
  if (disco === mine) {
    $('live').textContent = mine.error || (mine.groups ? `${plural(mine.groups.length, 'release')} by ${artist.name}` : mine.artists.length ? `${plural(mine.artists.length, 'artist')} found. Choose one.` : 'MusicBrainz knows no such artist');
    draw(); loadRecent();
  }
  if (mine.groups) try { mine.picture = await call('/api/picture', {artist: artist.id}); if (disco === mine) draw(); } catch {} // Only decoration.
}
// After a task: which albums the library has now.
async function refreshMarks() {
  if (route()[0] === 'discover') loadMusic();
  const mine = disco;
  if (!mine?.groups) return;
  try { mine.groups = (await call('/api/discography', {artist: mine.artist, fresh: false})).groups; draw(); } catch (error) { fail(error.message); }
}
async function getAlbums() {
  const albums = chosenGroups(), artist = disco.artist;
  const mine = disco;
  mine.chosen.clear();
  const refused = await askFor(albums.map(g => ({tool: 'discography', artist: artist.id, albums: [g.id], title: by(g.title, artist.name), art: front(g.id)})));
  for (const request of refused) mine.chosen.add(request.albums[0]);
  if (refused.length) draw();
}
async function saveSettings(values) {
  const save = document.querySelector('#settings button:not([type])');
  if (save) { save.disabled = true; save.ariaBusy = 'true'; }
  try {
    await call('/api/settings', values);
    Object.keys(values).forEach(k => { delete form[`set-${k}`]; edited.delete(`set-${k}`); }); // Not what was typed in other fields.
    shown = ''; // The fields go back to what is saved.
    await load(); say('Settings saved');
  } catch (error) { await load(); fail(error.message); } // All but the automatic import may be saved.
  finally { if (save) { save.disabled = false; save.ariaBusy = null; } }
}
// A button that is off loses the focus: give it back, unless the person went on.
async function hold(b, work) {
  const signed = sign(b), had = document.activeElement === b;
  b.disabled = true; b.ariaBusy = 'true';
  await work();
  b.disabled = false; b.ariaBusy = null;
  if (had && [document.body, b].includes(document.activeElement)) twin('button', signed)?.focus({preventScroll: true});
}
async function checkSlskd() {
  $('live').textContent = 'Asking slskd…'; // To see, its button turns.
  try {
    const {problem} = await call('/api/slskd', {url: form['set-slskd_url'] || '', key: form['set-slskd_key'] || ''});
    if (problem) fail(problem); else say('slskd answers');
  } catch (error) { fail(error.message); }
}

// ---- Events
const outside = (dialog, {clientX: x, clientY: y}) => { const box = dialog.getBoundingClientRect(); return x < box.left || x > box.right || y < box.top || y > box.bottom; };
let downOutside = false;  // A text selection that ends outside does not close a dialog.
document.addEventListener('pointerdown', event => {
  pressed = true; typed = false;
  downOutside = event.target.tagName === 'DIALOG' && outside(event.target, event);
  if (event.target.tagName === 'SELECT') choosing = Date.now() + 15000;
}, true);
for (const name of ['pointerup', 'pointercancel']) document.addEventListener(name, () => setTimeout(() => { pressed = false; release(); }), true); // After the click.
addEventListener('blur', () => { pressed = false; release(); });
document.addEventListener('toggle', event => {
  const menu = event.target;
  if (!menu.matches?.('.menu')) return;
  if (!menu.open) release();
  else if (spot(menu.lastElementChild).right > document.documentElement.clientWidth) menu.classList.add('end-side'); // No room on the right.
}, true);
document.addEventListener('focusout', event => {
  if (event.target.tagName === 'SELECT') { choosing = 0; setTimeout(release); }
  const menu = event.target.closest('.menu[open]');
  if (menu && event.relatedTarget && !menu.contains(event.relatedTarget)) menu.open = false;
  if ($('notice').contains(event.target)) quiet();
});
$('notice').addEventListener('focusin', () => clearTimeout(hush));
$('notice').addEventListener('pointerenter', () => clearTimeout(hush));
$('notice').addEventListener('pointerleave', () => quiet());
document.addEventListener('invalid', event => { const fold = event.target.closest('details'); if (fold) fold.open = true; }, true);
// A closed dialog gives the focus back by itself, unless a redraw replaced the button that opened it.
let opener = '', typed = false;  // `typed`: the last action came from the keyboard.
document.addEventListener('close', () => setTimeout(() => { if (document.activeElement === document.body || document.activeElement.closest('dialog:not([open])')) (twin('button', opener) || $('view')).focus({preventScroll: true}); }), true);
document.addEventListener('click', async event => {
  pressed = false; choosing = 0; // What the click does is drawn at once.
  if (event.target.tagName === 'DIALOG') { if (downOutside && outside(event.target, event)) event.target.close(); return; }
  const b = event.target.closest('button');
  for (const menu of document.querySelectorAll('.menu[open]')) if (b || event.target.closest('.menu a') || !menu.contains(event.target)) menu.open = false;
  if (event.target.closest('a[href="#discover"]') && !disco?.groups) { set.disco(null); draw(); } // Away from a search.
  if (event.target.closest('a[href^="#"]')) hideLyrics(); // Also to the page that is under them.
  if (!b) return;
  const d = b.dataset;
  if (!b.closest('dialog')) opener = sign(b);
  if ('close' in d) return b.closest('dialog').close();
  if ('yes' in d) b.closest('dialog').close('yes'); // "Import all" in the options goes on below.
  if ('log' in d) openLog();
  else if ('problems' in d) openProblems();
  else if (d.autolog) hold(b, async () => { try { oldLog = await call(`/api/auto-log?id=${d.autolog}`) || 'systemd no longer keeps this log.'; drawJob(job); openLog(); } catch (error) { fail(error.message); } });
  else if ('done' in d) { closed = true; drawJob(job); }
  else if ('undo' in d) { $('notice').hidePopover(); undoing?.(); }
  else if ('hush' in d) $('notice').hidePopover();
  else if ('refresh' in d) hold(b, async () => { if (await load()) say('The list is up to date'); });
  else if ('options' in d) { await openOptions(); draw(); }
  else if (d.copy) { try { await navigator.clipboard.writeText(d.copy); say(d.said); } catch { fail('The browser did not allow copying'); } }
  else if (d.clear) { form[d.clear] = ''; draw(); $(d.clear)?.focus(); }
  else if (d.search) { form.find = d.search; form.kind = ''; location.hash = '#library'; }
  else if ('shuffle' in d) { if (player?.key === 'shuffle') closePlayer(); else { const songs = shuffled(); if (songs.length) play('shuffle', songs); else say('There is nothing to play'); } }
  else if ('savelist' in d) run({tool: 'search', query: fieldSearch()});
  else if (d.alltags) openTags(d.alltags);
  else if (d.open) hold(b, () => openPlayer(Number(d.open)));
  else if (d.scans) openScans(Number(d.scans), call);
  else if (d.find) { form['artist-name'] = d.find; loadDiscography(); }
  else if (d.unfold) { if (!unfolded.delete(d.unfold)) unfolded.add(d.unfold); draw(); }
  else if ('stop' in d) stop(d.stop && JSON.parse(d.stop));
  else if (d.ask) { $('spectrum').close(); askFor([JSON.parse(d.ask)]); }
  else if ('retryall' in d) askFor(broken().map(retryOf));
  else if (d.hide) { await close(b.closest('.item')); delete downloads[d.hide]; state.looking = state.looking.filter(l => l.id !== d.hide); draw(); if (await act('/api/hide-download', {id: d.hide})) say('Removed from the list', () => act('/api/hide-download', {id: d.hide, hide: false})); }
  else if (d.spectrum) openSpectrum(d.spectrum);
  else if ('checkSlskd' in d) hold(b, checkSlskd);
  else if (d.ok) { $('spectrum').close(); await close(b.closest('.item')); mark(d.ok, true); hide('/api/ok', {path: d.ok, ok: true}, {path: d.ok, ok: false}, `“${state.suspects.find(s => s.path === d.ok)?.title}”`); }
  else if (d.sound) { const path = `${state.library}/${d.sound}`; await close(b.closest('.item')); if (await act('/api/ok', {path, ok: true})) say('It is not reported again'); }
  else if (d.notok) { await close(b.closest('.item')); mark(d.notok, false); act('/api/ok', {path: d.notok, ok: false}); }
  else if (d.nohires) { await close(b.closest('.item')); state.noHires.push(d.nohires); draw(); hide('/api/no-hires', {name: d.nohires, recorded: true}, {name: d.nohires, recorded: false}, `“${d.nohires}”`); }
  else if (d.hires) { await close(b.closest('.item')); state.noHires = state.noHires.filter(name => name !== d.hires); draw(); act('/api/no-hires', {name: d.hires, recorded: false}); }
  else if (d.mark) {
    const {song, album, ...value} = JSON.parse(d.mark), of = album ? state.albums.filter(a => a.id === album) : state.albums.filter(a => a.songs.some(s => s.id === song));
    for (const a of of) { a.songs.filter(s => album || s.id === song).forEach(s => Object.assign(s, value)); a.rating = a.songs.every(s => s.rating === a.songs[0].rating) ? a.songs[0].rating : 0; a.favorite = a.songs.every(s => s.favorite); }
    draw(); act('/api/mark', JSON.parse(d.mark));
  }
  else if (d.edit) openEdit(Number(d.edit));
  else if (d.takeback) sendEdit({reset: [d.takeback]});
  else if (d.covers) openCovers(Number(d.covers), call);
  else if (d.take) takeCover({take: Number(d.take)});
  else if (d.tags) await run({tool: 'tags', folder: d.tags}, d.what);
  else if (d.remove) { if (await sure('Remove this album?', `${d.what}. Its files go to Replaced files in the Inbox, so you can restore them.`, 'Remove album') && await run({tool: 'remove', folder: d.remove}, d.what)) location.hash = '#library'; }
  else if ('dedupe' in d) {
    const rows = state.duplicates.filter(ticked), gone = rows.flatMap(row => row.lost);
    if (await sure(`Remove ${plural(rows.length, 'album')}?`, `${list(rows.map(row => by(row.album, row.artist)))}. ${gone.length ? `You lose ${plural(gone.length, 'song')} that only they have.` : 'The larger albums stay.'} The files go to Replaced files, so you can restore them.`, `Remove ${plural(rows.length, 'album')}`)
      && await run({tool: 'dedupe', folders: rows.map(row => row.folder)})) ticks.clear();
  }
  else if (d.import) startImport(JSON.parse(d.import));
  else if (d.hidefolders) {
    const folders = JSON.parse(d.hidefolders), body = hide => ({folders, hide});
    await close(b.closest('.item'));
    state.waiting = state.waiting.filter(w => !w.folders?.some(f => folders.includes(f))); draw();
    if (await act('/api/hide-folders', body(true))) say('Removed from the list', () => act('/api/hide-folders', body(false)));
  }
  else if (d.showdownload) { await close(b.closest('.item')); state.hiddenDownloads = state.hiddenDownloads.filter(h => h.id !== d.showdownload); draw(); act('/api/hide-download', {id: d.showdownload, hide: false}); }
  else if (d.again) {
    const name = d.again.split('/').pop();
    if (await sure(`Import “${name}” again?`, 'If the album is in your library, these files take its place, also if they are worse. The old ones go to Replaced files.', 'Import again') && !(await askFor([{tool: 'import', ...options('import'), folders: [d.again], force: true, title: name, art: `/cover?folder=${encodeURIComponent(d.again)}`}])).length) { setImport({}); draw(); }
  }
  else if (d.showfolder) { await close(b.closest('.item')); state.hidden = state.hidden.filter(h => h.folder !== d.showfolder); draw(); act('/api/hide-folders', {folders: [d.showfolder], hide: false}); }
  else if (d.trash) {
    const folders = JSON.parse(d.trash), names = folders.map(f => f.split('/').pop()).join(', '), w = state.waiting.find(w => w.folders?.includes(folders[0])), many = folders.length > 1;
    if (await sure('Delete the files?', `${w ? `${by(w.album || w.name, w.artist)}: ` : ''}${names}. ${many ? 'These folders go' : 'The folder goes'} to the trash of your computer. Your library stays as it is.`, 'Delete the files', 'danger')
      && (state.waiting = state.waiting.filter(w => !w.folders?.some(f => folders.includes(f))), draw(), await act('/api/trash', {folders}))) { say('Moved to the trash'); if (done) loadImported(); }
  }
  else if (d.asktoo) { form.also = [...(form.also || []), d.asktoo]; loadMatches(match.folders, match.library); }
  else if (d.compare) { if (!match.open.delete(d.compare)) match.open.add(d.compare); draw(); }
  else if (d.release) startImport(match.folders, {release: d.release});
  else if (d.rematch) { const a = state.albums.find(a => a.folder === match.folder); if (a && await run({tool: 'rematch', folder: a.folder, release: d.rematch}, by(a.album, a.artist))) { set.match(null); location.hash = '#library'; } }
  else if (d.bytags) startImport(JSON.parse(d.bytags), {'by-tags': true});
  else if ('asis' in d) startImport(match.folders, {'as-is': true});
  else if (d.restore) run({tool: 'replaced', action: 'restore', paths: JSON.parse(d.restore)});
  else if (d.delete) { if (await sure('Delete for good?', `This deletes ${d.what}. You cannot undo it. The songs in your library stay.`, 'Delete for good', 'danger')) run({tool: 'replaced', action: 'delete', paths: JSON.parse(d.delete)}); }
  else if ('deleteall' in d) {
    const files = state.replaced.flatMap(r => r.files);
    if (await sure('Delete all replaced files for good?', `${plural(files.length, 'old file')} of ${plural(state.replaced.length, 'album')}, ${size(state.replaced.reduce((n, r) => n + r.size, 0))}. You cannot undo this. The songs in your library stay.`, `Delete ${plural(files.length, 'file')}`, 'danger')) run({tool: 'replaced', action: 'delete', paths: files.map(f => f.path)});
  }
  else if (d.unzip) { if (await sure('Restore this backup?', `It puts the data of ${d.unzip} back. The present data is saved first. Your music files do not change.`, 'Restore')) run({tool: 'backup', restore: d.unzip}); }
  else if (d.artist) loadDiscography(artistOf(d.artist));
  else if (d.listen) player?.key === `artist ${d.listen}` ? closePlayer() : listen(disco?.artist?.id === d.listen ? disco.artist : artistOf(d.listen));
  else if ('nextsong' in d) nextSong();
  else if ('songbefore' in d) songBefore();
  else if ('toggleplay' in d) togglePlay();
  else if ('mute' in d) $('audio').muted = !$('audio').muted;
  else if ('translate' in d) translateLyrics();
  else if ('lyrics' in d) lyrics ? hideLyrics() : showLyrics();
  else if (d.line) { reading = 0; $('audio').currentTime = Number(d.line); }
  else if ('closeplayer' in d) closePlayer();
  else if ('switch' in d) switchFile();
  else if (d.hearfolder) { const w = state.waiting.find(w => w.folders[0] === d.hearfolder); player?.key === `folder ${d.hearfolder}` ? closePlayer() : w && hearFolder(w); }
  else if (d.hear) { const song = JSON.parse(d.hear); plays(song) ? closePlayer() : play('', [song]); }
  else if (d.both) { const {key, songs} = JSON.parse(d.both); player?.key === key ? closePlayer() : play(key, songs, 0, true); }
  else if (d.playalbum) {
    const a = state.albums.find(a => a.id === Number(d.playalbum)), songs = a && songsIn(a), key = `album ${d.playalbum}`;
    if (a) (d.at ? plays(songs[d.at]) : player?.key === key) ? closePlayer() : play(key, songs, Number(d.at || 0));
  }
  else if (d.askmusic) askMusic(d.askmusic);
  else if (d.hidemusic) { await close(b.closest('.item')); hideMusic(JSON.parse(d.hidemusic)); }
  else if (d.showmusic) { await close(b.closest('.item')); hideMusic(JSON.parse(d.showmusic), false); }
  else if (d.getnew) { const r = music.releases.find(r => r.id === d.getnew); askFor([{tool: 'discography', artist: r.artist_id, albums: [r.id], title: by(r.title, r.artist), art: front(r.id)}]); }
  else if ('fresh' in d) loadDiscography(disco.artist, true);
  else if (d.group) openSongs(d.group, call);
  else if (d.choose) { $('songs').close(); if (!disco.chosen.delete(d.choose)) disco.chosen.add(d.choose); draw(); }
  else if ('selectall' in d) {
    const tab = route()[1], all = lackingGroups(disco.groups.some(g => g.kind === tab) ? tab : disco.groups[0].kind), every = all.every(g => disco.chosen.has(g.id));
    for (const g of all) disco.chosen[every ? 'delete' : 'add'](g.id);
    draw();
  }
  else if ('getmany' in d) getAlbums();
  else if ('choosecsv' in d) $('csv').click();
  else if ('checkagain' in d) checkPlaylist();
  else if ('makeplaylist' in d) {
    const yes = checked.change === 'updated';
    if (yes && !await sure(`Update the playlist “${checked.name}”?`, 'It is in your library folder already. It gets the songs that are found now, in the order of the file.', 'Update')) return;
    if (await run({tool: 'playlist', checked: true, yes})) openLog();
  }
  else if ('findmissing' in d) run({tool: 'missing'}, plural(state.albums.length, 'album'));
  else if ('check' in d) { if (await run({tool: 'check'}, plural(state.albums.length, 'album'))) location.hash = RESULTS.check; }
  else if ('discard' in d) {
    const typed = [...edited].map(id => [id, form[id]]);
    for (const [id] of typed) delete form[id];
    edited.clear(); draw();
    say('Changes discarded', () => { for (const [id, value] of typed) { form[id] = value; edited.add(id); } draw(); });
  }
  else if (d.forget) { const [name, about] = KEYS[d.forget]; if (await sure(`Delete the ${name}?`, about, 'Delete', 'danger')) saveSettings({[d.forget]: ''}); }
  else if ('askserver' in d) { if (await run({tool: 'server'})) openLog(); }
});
document.addEventListener('keydown', event => { typed = true; const menu = event.key === 'Escape' && document.querySelector('.menu[open]'); if (menu) { menu.open = false; menu.querySelector('summary').focus(); } });
document.addEventListener('toggle', event => { const id = event.target.dataset?.fold; if (id) unfolded[event.target.open ? 'add' : 'delete'](id); }, true);
document.addEventListener('submit', async event => {
  event.preventDefault();
  const f = event.target;
  if (f.id === 'artist') { if ((form['artist-name'] || '').trim()) loadDiscography(); }
  else if (f.id === 'editor') {
    const values = Object.fromEntries(Object.entries(editing.before).filter(([name, was]) => form[`edit-${name}`].trim() !== was).map(([name]) => [name, form[`edit-${name}`].trim()]));
    if (Object.keys(values).length) sendEdit({values}); else $('edit').close();
  }
  else if (f.id === 'own-cover') takeCover({from: form['cover-from'].trim()});
  else if (f.id === 'research') loadMatches(match.folders, match.library);
  else if (f.id === 'settings') {
    const values = options('set');
    if (!values.library?.trim()) { location.hash = '#settings'; return fail('Enter the library folder.'); } // Its field may be on another tab.
    for (const name of Object.keys(values)) if (isKey(name) && !values[name]) delete values[name]; // Empty: keep the saved one.
    saveSettings(values);
  }
  else if (f.dataset.tool === 'playlist') $('csv').click();
  else if (f.dataset.tool === 'name') { const name = form['playlist-name'] || ''; form['playlist-name'] = ''; checkPlaylist({...checked.error && checked.file, name}); }
  else if (f.dataset.tool === 'folder') {
    const path = form['folder-path'].trim(), chosen = options('import');
    if (!(await askFor([{tool: 'import', ...chosen, path, title: path.split('/').filter(Boolean).pop() || path, art: ''}])).length) { setImport({}); form['folder-path'] = ''; location.hash = '#inbox'; draw(); }
  }
  else if (f.dataset.tool === 'unzip') {
    const path = form['unzip-path'].trim();
    if (await sure('Restore this backup?', `It puts the data of ${path} back. Only use backups that you made. The present data is saved first. Your music files do not change.`, 'Restore') && await run({tool: 'backup', path})) openLog();
  }
  else if (f.dataset.tool === 'check' && form['check-unchecked'] && !form['check-fast'] && state.unchecked) { if (await start('/api/analyze', {})) openLog(); }
  else if (f.dataset.tool) {
    const tool = f.dataset.tool;
    if (tool === 'phone' && form['phone-push'] && !form['phone-dry-run'] && !await sure('Send the copy to the phone?', 'Music/tunedex on the phone gets the new and changed files. Files there that left your library are deleted, but only those that groovedex put there.', 'Send')) return;
    if (tool === 'clear' && !form['clear-dry-run'] && !await sure('Clear the imported downloads?', 'Their folders go to the trash of this computer, and Soulseek users can no longer get the files from there. The songs in your library stay.', 'Clear')) return;
    if (tool === 'clean' && !form['clean-dry-run'] && !await sure('Clean up the leftover files?', 'All files in the library folder that belong to no album go to the trash of this computer. “Check the library” lists them. Your songs, covers and playlists stay.', 'Clean up')) return;
    if (tool === 'rule') { if (await run({tool, query: fieldSearch(), ...options(tool)})) { form['rule-name'] = ''; unfolded.delete('rule'); openLog(); } return; }
    if (SHARES[tool]) { if (await sure(...SHARES[tool](), 'Send') && await run({tool: 'share', where: tool.slice(6)})) openLog(); return; }
    if (!await run({tool, ...options(tool)}, tool === 'check' ? plural(state.albums.length, 'album') : '')) return;
    if (tool === 'dedupe') ticks.clear();
    if (RESULTS[tool]) location.hash = RESULTS[tool]; else openLog();
  }
});
document.addEventListener('change', async event => {
  if (event.target.dataset.tick) { ticks.set(event.target.dataset.tick, event.target.checked); draw(); }
  const file = event.target.id === 'csv' && event.target.files[0];
  if (!file) return;
  const content = await file.text();
  event.target.value = ''; // The same file can be chosen again.
  checkPlaylist({filename: file.name, content});
  location.hash = '#playlists/checked';
});
let typing;
document.addEventListener('compositionend', event => { if (['find', 'inbox'].includes(event.target.id)) { form[event.target.id] = event.target.value; draw(); } });
document.addEventListener('input', event => {
  const input = event.target;
  if (!input.id || input.type === 'file') return;
  if (input.id === 'player-at') { $('audio').currentTime = Number(input.value); return; }
  if (input.id === 'player-volume') { $('audio').muted = false; $('audio').volume = input.value / 100; return; }
  if (input.id === 'edition') { drawSongs(Number(input.value)); return $('edition').focus(); }
  if (input.id === 'edit-song') { editing.song = input.value; drawEdit(); return $('edit-song').focus(); }
  if (input.id === 'tag-song') { drawTags(Number(input.value)); return $('tag-song').focus(); }
  form[input.id] = input.type === 'checkbox' ? input.checked : input.value;
  if (input.id.startsWith('set-') && !edited.has(input.id)) { edited.add(input.id); draw(); }
  if (['group', 'which', 'kind', 'set-server'].includes(input.id)) { input.blur(); draw(); $(input.id).focus(); }
  else if (['find', 'inbox'].includes(input.id)) { clearTimeout(typing); if (event.isComposing) return; if (input.id === 'find' && fieldSearch()) typing = setTimeout(draw, 120); else draw(); } // Only a search with a field asks groovedex.
  // These two exclude each other.
  else if (input.checked && ['check-fast', 'check-unchecked'].includes(input.id)) { const other = input.id === 'check-fast' ? 'check-unchecked' : 'check-fast'; form[other] = false; if ($(other)) $(other).checked = false; }
});
const drawn = new Set(); // Pictures that were there once: they do not fade in again.
document.addEventListener('load', event => { const {tagName, src} = event.target; if (tagName === 'IMG' && !drawn.has(src)) { drawn.add(src); move(event.target, [{opacity: 0}, {opacity: 1}], 200); } }, true);
document.addEventListener('error', event => {
  if (event.target.tagName === 'IMG' && event.target.closest('.plot')) { event.target.previousElementSibling.textContent = 'The spectrum could not be drawn'; event.target.remove(); }
}, true);
document.addEventListener('error', event => { if (event.target.tagName === 'IMG' && event.target.closest('.art')) { lost.add(event.target.getAttribute('src')); event.target.hidden = true; } }, true);
addEventListener('hashchange', () => { hideLyrics(); document.querySelectorAll('dialog[open]').forEach(box => box.close()); go(place, location.hash || '#library'); loadDownloads(); });
addEventListener('focus', () => { if (state && !busy()) load(); });
$('audio').addEventListener('ended', () => { if (!player?.compare) nextSong(); });
$('audio').addEventListener('error', cannotPlay);
$('audio').addEventListener('loadedmetadata', goOn);
for (const name of ['timeupdate', 'durationchange', 'emptied', 'seeking']) $('audio').addEventListener(name, showTime);
for (const name of ['play', 'pause', 'emptied']) $('audio').addEventListener(name, showPlaying);
for (const name of ['playing', 'seeked']) $('audio').addEventListener(name, followLyrics);
$('audio').addEventListener('volumechange', showVolume);
for (const name of ['keydown', 'keyup']) document.addEventListener(name, spaceKey);
for (const name of ['wheel', 'touchmove', 'pointerdown', 'keydown', 'focusin']) $('lyrics').addEventListener(name, () => { reading = Date.now(); }, {passive: true});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && lyrics && !document.querySelector('dialog[open]')) hideLyrics();
  const step = event.target.id === 'player-at' && {ArrowLeft: -5, ArrowRight: 5}[event.key]; // By seconds a song is long.
  if (step) { event.preventDefault(); $('audio').currentTime = Math.max(0, $('audio').currentTime + step); }
});
$('log').addEventListener('close', () => { oldLog = null; drawJob(job); });
new ResizeObserver(() => document.documentElement.style.setProperty('--below', `${$('side').offsetHeight}px`)).observe($('side')); // On a phone, "Save" stays above it.
setInterval(look, 5000);
setInterval(() => { if (state?.automatic && !document.hidden && !busy()) load(); }, 60000); // The timer imports without this page.
// Until the library is there: the page in its shape, so that nothing jumps.
const SECTIONS = {library: 'Library', inbox: 'Inbox', discover: 'Discover', playlists: 'Playlists', settings: 'Settings'};
alone(SECTIONS[route()[0]] ? html`${head(SECTIONS[route()[0]], '\u00a0')}${route()[0] === 'library' ? html`<div class="bar"><span class="ghosted tabs-ghost"></span></div><div class="title"><span class="line"></span></div>${LOADING}` : waiting('Reading the library…')}` : LOADING);
shown = ''; // The first page is new as a whole.
load();
