import {html, nothing, render} from './lit.js';
import {PATHS, RESULTS, answers, arrived, artistOf, asking, broken, busy, by, checked, chosenGroups, disco, done, downloads, edited, failures, fieldSearch, form, front, hurt, importing, isKey, job, lackingGroups, like, list, lost, match, mistakes, music, names, options, ownLanguage, pictures, player, plays, plural, queued, retryOf, rowName, same, sending, set, size, songsIn, starting, state, stuck, ticks, unfolded} from './state.js';
import {$, LOADING, beBrief, button, empty, head, icon, kept, keyed, labelled, waiting, wasCut} from './parts.js';
import {KEYS, mistakeIn, settings, tabOf} from './settings.js';
import {foundOf, playlistsPage} from './playlists.js';
import {discoverPage, hiding} from './discover.js';
import {AFTER, ENDS, importRows, inboxPage, onTheWay} from './inbox.js';
import {matchPage, othersToChoose, rematchPage} from './matches.js';
import {found, libraryPage, takeAlbums, ticked} from './library.js';
import {afterFrame, discard, groupsShown, orderShown, showGrid} from './grid.js';
import {albumPage} from './album.js';
import {closeGap, farFrom, glide, go, markOf, measure, move, settle, spot} from './moves.js';
import {answerInBox, choosingCover, drawCovers, drawEdit, drawSongs, drawSpectrum, drawTags, editChanges, editing, leaveBox, noSpectrum, openCovers, openEdit, openOptions, openProblems, openScans, openSongs, openSpectrum, openTags, openWords, setImport, showCover, sure, tellBox, troubled, wholeTag} from './boxes.js';
import {backToLine, closePlayer, hearFolder, hearPlaylist, hideLyrics, keptVolume, listen, lyrics, nextSong, play, showLyrics, singFrom, songBefore, switchFile, togglePlay, translateLyrics} from './player.js';
// The rules: DESIGN.md for look, icons, buttons and motion, UI.md for code, speed and accessibility.

let asked = false;
let host = null, lists, below; // Where Lit draws: the page, the lists of albums, and what comes after them. What is never among the albums is looked for in `host` alone: Firefox takes 5 ms to go through 3000 of them.
let away = false;          // groovedex does not answer.

// What stays in this browser: how the albums are grouped, and which finished task was closed. One that keeps nothing: until a reload.
const stored = (name, value) => { try { if (value) localStorage.setItem(name, value); else return localStorage.getItem(name); } catch { /* As above. */ } };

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
// An album that became another release has a new number. Its page goes along.
let rematched = null;
function followRematch() {
  const now = rematched && state.albums.find(a => a.release === rematched.release), old = `#album/${rematched?.id}`;
  if (!now) return;
  rematched = null;
  if (location.hash === old && `#album/${now.id}` !== old) history.replaceState(history.state, '', `#album/${now.id}`);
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
    const who = rest?.split('/')[0], known = who && who !== 'lacking' && disco?.artist?.id !== who && artistOf(who);
    if (known) loadDiscography(known); // A bookmark, or the way back in the browser.
  }
}

const songOf = id => state.albums.flatMap(a => a.songs).find(s => String(s.id) === id);
const pages = {
  library: libraryPage,
  album: id => albumPage(id, from),
  inbox: inboxPage,
  match: matchPage,
  rematch: rematchPage,
  discover: at => discoverPage(at, listed),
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
  if (checked !== mine) return;
  set.checked({...found, loading: false});
  draw();
  return !found.error;
}

// ---- Settings
const settingsNow = () => settings({state, form, edited, busy: busy()});
const SHARES = { // What the page says before it sends something.
  'share-acoustid': () => ['Send the fingerprints to AcoustID?', `Up to ${plural(state.albums.filter(a => a.release).reduce((n, a) => n + a.tracks, 0), 'song')}, without those that it has from you already. They belong to your account there.`],
  'share-musicbrainz': () => ['Add your albums to your collection at MusicBrainz?', `${plural(state.albums.filter(a => a.release).length, 'album')}. Those that are in it already stay. Your collection may be public: you choose that there.`],
};

// ---- Drawing
const route = () => { const [page, ...rest] = (location.hash.slice(1) || 'library').split('/'); return [Object.hasOwn(pages, page) ? page : 'library', rest.length ? decodeURIComponent(rest.join('/')) : undefined]; };
// An address that leads nowhere, or that cannot be read, such as "100%".
function checkAddress() {
  let right = false;
  try { decodeURIComponent(location.hash); right = !location.hash || Object.hasOwn(pages, location.hash.slice(1).split('/')[0]); } catch { /* Not right. */ }
  if (right) return;
  history.replaceState(history.state, '', '#library');
  fail('This page does not exist');
}
const SECTIONS = {library: 'Library', inbox: 'Inbox', discover: 'Discover', playlists: 'Playlists', settings: 'Settings'};
const sectionOf = page => ({album: 'library', rematch: 'library', match: 'inbox'})[page] || page;
const drawSections = (here, counts = {}) => render(Object.entries(SECTIONS).map(([id, name]) => html`<a href="#${id}" aria-current="${id === here ? 'page' : nothing}">${icon(id)}<span>${name}</span><small>${counts[id] || ''}</small></a>`), $('nav'));
// The title of the tab: the page, and before it how far a task is, or how it ended while the person was elsewhere.
let titled = '', base = '', unseen = '', progressing = '';
function retitle(name = base) {
  base = name;
  const now = away ? GONE : [(job.running ? progressing : unseen), name, 'groovedex'].filter(Boolean).join(' · ');
  if (now !== titled) document.title = titled = now;
}
let shown = '', place = '', from = '#library', listed = '#discover';
const ofArtist = address => address.match(/^#discover\/(?!lacking$)([^/]+)/)?.[1];
const seen = {};  // How far each page was scrolled.
// A redraw may replace elements: not while the person presses a button, or has a menu or a list of choices open.
let pressed = false, choosing = 0, late = false;
const holding = () => pressed || host?.querySelector('.menu[open]') || (document.activeElement?.tagName === 'SELECT' && $('view').contains(document.activeElement) && Date.now() < choosing);
function release() { if (late && !holding()) { late = false; draw(); } }
// The person takes a row off a list, or gets it back: `draw(taken)` makes it go or come at once, and all below glides. Only that draw does. One that must wait leaves it in `owed`.
// `rows`: buttons that may get the focus, as [name, value] of their data. `list`: the heading of the list. `back`: the button of the row that comes back.
let owed = null, given = null; // `given`: what has the focus because a row went.
const buttonOf = ([name, value]) => [...host.querySelectorAll(`[data-${name}]`)].find(one => one.dataset[name] === value);
// Before the draw: the same button of the rows below, the nearest first, then of those above.
function rowGone(name, value, back) {
  const row = buttonOf([name, value])?.closest('.item,.note'), same = one => [...one.querySelectorAll(`[data-${name}]`)];
  if (!row) return {rows: [], back};
  const at = same(row).findIndex(one => one.dataset[name] === value), all = [...row.parentElement.children], here = all.indexOf(row);
  return {rows: [...all.slice(here + 1), ...all.slice(0, here).reverse()].map(one => same(one)[at]).filter(Boolean).map(one => [name, one.dataset[name]]), list: row.closest('.section')?.querySelector('.title h2'), back};
}
// Only if the person has not gone on meanwhile. After the mouse it goes to the heading: no ring would show on a button, and Space, that scrolls, would press it.
function focusRow({rows = [], list, back}) {
  const at = document.activeElement, lost = at === document.body;
  if (!lost && ![given, $('view'), $('view').querySelector('h1')].includes(at)) return;
  if (!typed) return lost ? land() : undefined;
  let next;
  for (const one of [back, ...rows]) if (one && (next = buttonOf(one))) break;
  const to = next?.closest('.menu:not([open])')?.querySelector('summary') || next || lost && list?.isConnected && list;
  if (!to) return lost ? land() : undefined;
  if (to === list) list.tabIndex = -1;
  to.focus({focusVisible: true});
  given = to;
}
// To the start of the page: its heading. A screen reader (Orca) says nothing when the focus goes from something in #view to #view itself.
function land() {
  const heading = $('view').querySelector('h1');
  if (heading) heading.tabIndex = -1;
  (heading || $('view')).focus({preventScroll: true});
}
// What opened the page that one comes back from. An artist can be in more than one list: the one in view.
function cameBy(left) {
  const all = [...$('view').querySelectorAll(ofArtist(left) ? `[data-artist="${ofArtist(left)}"]` : `a[href=${JSON.stringify(left)}]:not([tabindex])`)].filter(one => !one.closest('[data-away]'));
  return all.find(one => spot(one).top >= 0 && spot(one).bottom <= innerHeight) || all[0];
}
// Back in the Inbox, and the folder has left it: to the next one that needs a choice.
function toNextChoice() {
  const next = [...$('view').querySelectorAll('a[href^="#match/"]')].find(link => spot(link).top > 0);
  if (next) next.focus({preventScroll: true}); else { scrollTo(0, 0); land(); }
}
function goTo(heading) {
  if (!heading) return;
  heading.tabIndex = -1;
  heading.focus({preventScroll: true});
  (heading.closest('.tool') || heading).scrollIntoView();
}
// Between the lists and an album its cover moves, and nothing else.
function toPage(from, to) {
  const album = address => address.match(/^#album\/\d+$/)?.[0], id = album(from) || album(to);
  const seen = el => !el.closest('[data-away]') && spot(el).bottom > 0 && spot(el).top < innerHeight;
  const cover = () => [...host.querySelectorAll(`.top>.art, a[href="${id}"] .art`)].find(seen) || [...lists.querySelectorAll(`a[href="${id}"] .art`)].find(seen);
  go(() => id && !album(from) !== !album(to) && cover(), draw);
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
// Without a library: why it cannot be read, or until it is there the page in its shape, so that nothing jumps.
let unread = '';
function drawEmpty() {
  const [page] = route(), section = sectionOf(page);
  makeHost();
  drawSections(section);
  render(unread ? html`<h1 class="sr-only">groovedex</h1>${empty('alert', 'The library cannot be read', unread, button('Try again', 'primary', {'data-refresh': true}))}`
    : page === 'album' ? html`<h1 class="sr-only">Album</h1><div class="top" role="status" aria-label="Loading"><span class="art ghosted"></span><div><span class="line"></span><span class="line"></span></div></div><div class="ghosts" aria-hidden="true">${Array(8).fill(html`<span class="line"></span>`)}</div>`
    : page === 'library' ? html`${head('Library', '', '', 'library')}<span class="ghosted tabs-ghost"></span><span class="ghosted tabs-ghost"></span><div class="title"><span class="line"></span></div>${LOADING}`
    : html`${head(SECTIONS[section], '\u00a0')}${waiting('Reading the library…')}`, host);
  retitle(unread ? '' : page === 'album' ? 'Album' : SECTIONS[section]);
}
// groovedex stopped. The page stays below what is shown then, so that the person finds the same place and the same button again.
const GONE = 'groovedex is not running';
let leftAt = null;
function goAway() {
  away = true;
  makeHost();
  host.querySelectorAll('.menu[open]').forEach(menu => { menu.open = false; });
  const at = document.activeElement, page = Object.assign(document.createElement('div'), {className: 'lit'});
  leftAt = {top: scrollY, at, page, under: [host.parentElement, below]};
  for (const one of leftAt.under) one.hidden = true;
  showGrid(lists, null);
  $('view').prepend(page);
  render(html`<h1 class="sr-only">groovedex</h1>${empty('alert', GONE, 'Start it again with “groovedex ui”. This page comes back by itself.', button('Try again', 'outline', {'data-refresh': true}))}`, page);
  $('activity').hidden = true;
  retitle();
  const box = [...document.querySelectorAll('dialog[open]')].at(-1);
  if (box?.querySelector('.told')) tellBox(box, GONE); // What is outside of it is not told.
  $('alarm').textContent = GONE;
  if (!box && (at === document.body || $('view').contains(at) || $('activity').contains(at))) { scrollTo(0, 0); land(); }
}
function comeBack() {
  const {top, at, page, under} = leftAt, was = place, now = document.activeElement, free = now === document.body || page.contains(now), box = [...document.querySelectorAll('dialog[open]')].at(-1);
  away = false; leftAt = null;
  page.remove();
  for (const one of under) one.hidden = false;
  drawJob(job); draw();
  if (place !== was) seen[was] = top; // The person went on meanwhile.
  else {
    scrollTo(0, top);
    if (free && at !== document.body) { at?.focus({preventScroll: true}); if (document.activeElement === document.body) land(); }
  }
  if (box?.querySelector('.told')) tellBox(box, 'groovedex is back', null, false); else say('groovedex is back');
}
let sought = '\n\n', wantedCard = ''; // The words of the last draw; the card of Maintenance that a link led to.
let rows = Infinity; // How many of each list a draw may make: see `firstOf`.
// No further than it needs: the chosen tab, and a bit of the next one on both sides.
const showTabs = () => host?.querySelectorAll('.tabs [aria-current]').forEach(tab => { const row = tab.parentElement, at = tab.offsetLeft - row.offsetLeft; row.scrollLeft = Math.min(at - 40, Math.max(at + tab.offsetWidth + 40 - row.clientWidth, row.scrollLeft)); });
export function draw(taken = null) {
  if (away) return;
  checkAddress(); // An answer may draw before the browser says that the address is another one.
  if (!state) return drawEmpty();
  if ($('spectrum').open) drawSpectrum(); // Its song may have begun or ended.
  followRematch();
  const [page, rest] = route(), moved = place !== (location.hash || '#library');
  const inbox = state.setup ? 0 : arrived().length + onTheWay().length + broken().length + importRows().length + stuck().length;
  const chosenNow = () => $('nav').querySelector('[aria-current]'), section = moved && !typed ? markOf(chosenNow()) : null;
  if (state.setup) render(nothing, $('nav')); else drawSections(sectionOf(page), {library: state.albums.length, inbox});
  glide(chosenNow(), section);
  if (!moved && holding()) { late = true; if (taken) owed = {...owed, ...taken}; return; }
  taken = moved ? null : taken || owed; owed = null;
  if (moved) given = null;
  if (moved) {
    seen[place] = scrollY;
    host?.querySelectorAll('.menu[open]').forEach(menu => { menu.open = false; });
    if (location.hash === '' || location.hash.startsWith('#library')) from = location.hash || '#library';
    if (['#discover', '#discover/lacking'].includes(location.hash)) listed = location.hash;
  }
  if (state.setup || page === 'settings') { for (const [k, v] of Object.entries({auto: state.settings.auto, ...state.settings.values})) if (!isKey(k) && !(state.setup && ['old', 'keep', 'prefer'].includes(k)) && (form[`set-${k}`] === undefined || moved && !edited.has(`set-${k}`))) form[`set-${k}`] = k === 'translate_to' ? v || ownLanguage() : v; }
  form.group ??= stored('group') || 'artist'; form.which ??= 'all';
  if (!state.setup) askFacts(page, rest);
  const deeper = /^#(album|rematch|match)\b/.test(place) || ofArtist(place) && !ofArtist(location.hash), top = moved && deeper && seen[location.hash || '#library'] || 0;
  const words = `${form.find || ''}\n${form['find-inbox'] || ''}\n${form.lack || ''}`;
  if (moved || words !== sought) rows = top ? Infinity : 30; // A search too shows its first rows at once.
  sought = words;
  beBrief(rows);
  const content = state.setup ? settingsNow().setup(page === 'settings' && rest) : pages[page](rest), grid = takeAlbums();
  const chosen = () => host?.querySelector('nav.tabs [aria-current]'), tab = moved ? chosen() : null, group = tab?.parentElement.ariaLabel, was = markOf(tab), scrolled = tab?.parentElement.scrollLeft;
  const before = taken && !groupsShown().length ? measure(() => [host], null, innerHeight, '.lit>:not(.section),.section>*') : measure(groupsShown, moved && deeper ? [] : orderShown()); // All that is below the row, also what comes from below the screen.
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
    const same = tab && chosen()?.parentElement.ariaLabel === group;
    if (same) chosen().parentElement.scrollLeft = scrolled; // The row may be another element.
    if (whole) showTabs();
    if (same && !typed) glide(chosen(), was);
  }, taken);
  if (taken?.rows || taken?.back) focusRow(taken);
  retitle($('view').querySelector('h1')?.textContent); // A name may come later.
  const bar = page === 'settings' || state.setup ? host.querySelector('.save.unsaved') : null;
  if (bar !== saving) { if (saving) sizes.unobserve(saving); saving = bar; if (bar) sizes.observe(bar); measureBars(); }
  if (moved) {
    const first = !place, left = place;
    place = location.hash || '#library';
    if (!first) { scrollTo(0, top); const link = deeper ? cameBy(left) : null; link?.closest('.group')?.removeAttribute('inert'); if (link) link.focus({preventScroll: true}); else if (deeper && page === 'inbox') toNextChoice(); else if (!chosen()?.matches(':focus')) land(); }
    if (wantedCard) { goTo($('view').querySelector(`[data-tool="${wantedCard}"] h3`)); wantedCard = ''; }
    if (page === 'library') loadPictures();
    if (page === 'discover' && !state.setup) loadMusic();
    if (location.hash === '#inbox/folders' && !state.setup) loadImported();
    if (location.hash === '#playlists/checked' && !state.setup && !checked?.loading) checkPlaylist(); // The library may have changed.
  }
  settle(before);
  if (wasCut()) afterFrame(() => { if (wasCut()) { rows *= 2; draw(); } });
}
// After work or a dialog, the button that it began with may be another element: `sign` says what a button is for.
const sign = el => el.id || JSON.stringify([el.dataset, el.getAttribute('href')]);
const twin = (tag, signed) => [...document.querySelectorAll(tag)].find(el => sign(el) === signed);
// An element that moves loses the focus: give it back.
function keepFocus(change, taken) {
  const old = document.activeElement, at = old?.selectionStart;
  change();
  if (!old || old === document.body || old === document.activeElement) return;
  if (!old.isConnected) return taken?.rows || taken?.back ? undefined : land(); // It is gone: go on from the page, not from its start.
  old.focus({preventScroll: true});
  if (at != null && old.setSelectionRange) try { old.setSelectionRange(at, at); } catch {} // Not every input has a caret.
}
// What went wrong beside a task that did its work. The log has more.
const DOING = {Import: 'Importing', check: 'Checking the library', missing: 'Finding missing songs', dedupe: 'Finding duplicate albums', lyrics: 'Getting lyrics', tags: 'Getting tags from MusicBrainz', playlist: 'Making a playlist',
  smart: 'Making playlists', clear: 'Clearing imported downloads', clean: 'Moving leftover files to the trash', search: 'Saving the list of albums', rule: 'Making a playlist', mix: 'Making a mix', listenbrainz: 'Making playlists from ListenBrainz', listens: 'Reading your plays', phone: 'Making the copy for the phone', diff: 'Comparing', backup: 'Backup', server: 'Asking the music server', lacking: 'Looking for the albums you lack', share: 'Sending what you share', concert: 'Making a playlist of a concert', remove: 'Removing an album', edit: 'Changing tags', cover: 'Changing the cover', covers: 'Looking for covers', changed: 'Reading the tags of the files', restore: 'Restoring old files', delete: 'Deleting old files', rematch: 'Changing the match', 'Audio analysis': 'Checking the sound'};
let closed = stored('closed'), doing = {};  // The number of the finished task whose box was closed; what the task is about, if this page started it.
let shownLog = null, shownFrom = 0, oldLog = null;  // The log on the screen, and the number of its first line; that of an automatic import, while it is open.
let told = null; // `null`: nothing was looked at yet. What there is then is not new.
// groovedex sends only the new lines of a log that the page has. `end`: how many lines that log has.
function takeJob(now) {
  const start = job.end - job.lines.length, more = now.number === job.number && now.first >= start && now.first <= job.end;
  now.end = now.first + now.lines.length;
  if (job.running && !now.running && /^covers?$/.test(job.title)) set.coversAt(Date.now());
  if (more) now.lines = [...job.lines.slice(0, now.first - start), ...now.lines].slice(-2000);
  drawJob(now);
}
const stopWord = () => job.stopping ? 'Stop at once' : queued().length ? 'Stop all' : 'Stop';
const doingOf = ({title, request}) => DOING[title] || (request || /download|better|repair/i.test(title) ? 'Searching Soulseek' : title);
export const nameOfTask = one => [doingOf(one), one.request?.title].filter(Boolean).join(', ');
function drawJob(now) {
  const ended = told !== null && !now.running && (job.running || now.number !== job.number);
  set.job(now);
  const several = failures().length, one = !job.running && !several && job.failures?.[0] || job, shut = !job.running && closed === String(job.number);
  const what = several ? 'The queue' : doingOf(one), queue = queued().length, lacked = job.failures?.length || 0;
  const who = several ? '' : one.request?.title || (doing.title === one.title && doing.who), albums = importing(),
    [n, all] = !job.after && albums.length ? [albums.filter(a => a.step in ENDS).length, albums.length] : [job.done, job.total],
    done = all ? `${n} of ${plural(all, !job.after && albums.length ? 'album' : job.unit || 'song')}` : '', count = [AFTER[job.after], done].filter(Boolean).join(', ');
  const end = job.running ? '' : several ? [job.stopping ? 'Stopped' : '', `${plural(several, 'task')} failed`].filter(Boolean).join(' · ') : job.stopping ? 'Stopped' : job.failed && one.reason ? one.reason : troubled() ? `Finished with ${plural(troubled(), 'problem')}` : job.failed ? 'Finished with problems, see the log' : 'Finished';
  const head = `${what}${who ? `, ${who}` : ''}: `, news = !job.title || shut ? '' : `${head}${end || (job.stopping ? 'stopping' : `started${lacked ? `. ${lacked} failed` : ''}`)}`;
  // An answer from before "Stop" was pressed is no news.
  if (state && news !== told && !(job.running && told === `${head}stopping`)) { if (told !== null && news) $('live').textContent = news; told = news; }
  progressing = !job.title ? '' : job.stopping ? `Stopping · ${what}` : all ? `${n} of ${all} · ${what}` : `${what}…`;
  if (ended && job.title && !document.hasFocus()) unseen = `${job.stopping ? 'Stopped' : several ? `${several} failed` : troubled() ? plural(troubled(), 'problem') : job.failed ? 'Failed' : 'Finished'} · ${what}`;
  retitle();
  const said = [job.running ? job.stopping ? 'Stopping' : count : end, job.running && lacked ? `${lacked} failed` : '', queue ? `${queue} more in the queue` : ''].filter(Boolean).join(' · '), problems = !job.running && (several || troubled());
  const content = starting && !job.running ? html`<div><p class="what">${icon('running')}Starting…</p></div><div></div>` : !job.title || shut ? nothing
    : html`<div><p class="what">${icon(job.running ? 'running' : job.failed || troubled() ? 'alert' : job.stopping ? 'stop' : 'done')}${what}</p> ${who ? html`<p class="who" title="${who}">${who}</p>` : nothing}
    <p class="${!job.running && job.failed ? 'warn' : 'muted'} queue">${said}</p>${job.running && all ? html`<div class="progress" aria-hidden="true"><span style="width:${100 * n / all}%"></span></div>` : nothing}</div>
    <div>${job.running ? button(stopWord(), 'outline', {'data-stop': true}) : nothing}${problems ? button('Show problems', 'outline', {'data-problems': true}) : nothing}${button('Show log', !job.running && job.failed && !problems ? 'outline' : 'ghost', {'data-log': true})}${job.running ? nothing : button('Close', 'ghost', {'data-done': true})}</div>`;
  const box = $('activity');
  box.hidden = content === nothing || away; box.toggleAttribute('data-running', job.running);
  keepFocus(() => render(content, box));
  const stop = $('log').querySelector('[data-stop]');
  stop.hidden = !job.running || oldLog != null; render(labelled(stopWord()), stop);
  if ($('log').open) drawLog();
}
function drawLog() {
  const log = oldLog ?? job.lines.join('\n'), lines = $('lines'), from = oldLog == null ? job.end - job.lines.length : 0;
  $('log-about').textContent = oldLog == null ? 'What groovedex is doing, line by line' : 'What this automatic import did';
  if (shownLog === log) return;
  const end = lines.scrollHeight - lines.scrollTop - lines.clientHeight < 40, picked = getSelection();
  let past = 0; // How much of what is shown was dropped at the start, as a long log keeps its last lines.
  for (let left = from - shownFrom; shownLog && left > 0 && past >= 0; left--) past = shownLog.indexOf('\n', past) + 1 || -1;
  const still = shownLog && past >= 0 && (!past || picked.isCollapsed) && shownLog.slice(past);
  // Only the new lines are added: a selection in the others stays.
  if (still && log.startsWith(still)) {
    for (let left = shownLog.slice(0, past).replace(/\x1b\[[\d;]*m/g, '').length; left > 0;) {
      const first = lines.firstChild, long = first.textContent.length;
      if (long <= left) first.remove(); else first.textContent = first.textContent.slice(left);
      left -= long;
    }
    lines.append(...colored((shownLog.match(/\x1b\[[\d;]*m/g)?.at(-1) || '') + log.slice(still.length)));
  }
  else if (!picked.isCollapsed && lines.contains(picked.anchorNode) && job.running && oldLog == null) return; // Old lines were dropped: draw it once nothing is selected.
  else lines.replaceChildren(...colored(log));
  shownLog = log; shownFrom = from;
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
// Both dialogs close once groovedex has taken it. Else they say why not, and what was typed stays.
async function sendEdit(change, song) {
  const mine = editing, box = $('edit'), a = state.albums.find(a => a.id === mine.id), s = a?.songs.find(s => String(s.id) === song);
  if (!a) return box.close();
  tellBox(box, ''); mine.sent = true;
  const taken = await run({tool: 'edit', folder: a.folder, ...change}, by(s ? s.title : a.album, a.artist), answerInBox(box));
  mine.sent = false;
  if (taken && editing === mine) box.close();
}
async function saveEdit() {
  const {'': values = {}, ...songs} = editChanges(), ids = Object.keys(songs), some = Object.keys(values).length;
  if (some || ids.length) await sendEdit({values, songs}, !some && ids.length === 1 && ids[0]); else $('edit').close();
}
async function takeBack(name) {
  const s = state.albums.find(a => a.id === editing.id)?.songs.find(s => String(s.id) === editing.song);
  if (!Object.keys(editChanges()).length || await sure('Discard your changes?', 'What you typed is not saved yet.', 'Discard', 'danger')) await sendEdit({reset: [name], ...(s ? {song: `${s.disc}-${s.number}`} : {})}, editing.song);
}
async function takeCover(choice) {
  const mine = choosingCover, box = $('covers'), a = state.albums.find(a => a.id === mine.id);
  if (!a) return box.close();
  tellBox(box, '');
  if (await run({tool: 'cover', folder: a.folder, ...choice}, by(a.album, a.artist), answerInBox(box)) && choosingCover === mine) box.close(); else if (choosingCover === mine) drawCovers(); // They may have come meanwhile, with buttons that are off.
}

// ---- Talking to the server
// Errors and those with "Undo" stay. Up to 3 are shown, the newest at the top, so that no other one moves when it comes: a 4th takes the place of the oldest "Undo". Errors are not lost: the oldest waits until another one is closed.
// A short one shows above them until the next short one, or for a while. Over a dialog nobody can use them, so all wait.
let notes = [], hush, numbered = 0;
const stays = one => one.bad || !!one.undo;
export function say(message, undo, bad = false) {
  if (bad && player && $('spectrum').open) return void tellBox($('spectrum'), message); // Where one pressed "Play".
  const note = {id: ++numbered, message, undo, bad};
  notes = notes.filter(one => one.undo || one.message !== message && (one.bad || stays(note)));
  if (notes.filter(stays).length > 2 && stays(note)) { const oldest = notes.find(one => one.undo); notes = notes.filter(one => one !== oldest); }
  notes.push(note);
  showNotes();
  return note;
}
function showNotes() {
  const box = $('notice'), news = document.querySelectorAll('dialog[open]').length ? [] : notes.filter(one => !one.told);
  for (const [id, some] of [['alarm', news.filter(one => one.bad)], ['live', news.filter(one => !one.bad)]]) if (some.length) { $(id).textContent = ''; $(id).textContent = some.map(one => one.message).join('. '); }
  for (const one of news) one.told = true;
  const lasting = notes.filter(one => one.told && stays(one)), under = lasting.splice(0, lasting.length - 3), all = [...lasting, ...notes.filter(one => one.told && !stays(one))].reverse();
  if (!all.length) return box.hidePopover();
  const draw = () => keepFocus(() => render(html`${under.length ? html`<p class="muted">${`${plural(under.length, 'earlier error')}. Close one of these to see ${under.length === 1 ? 'it' : 'them'}.`}</p>` : nothing}${kept(all.map(({id, message, undo, bad}) => keyed(id, html`<div class="telling ${undo ? 'undoable' : ''}"><div class="${bad ? 'bad' : ''}">${icon(bad ? 'alert' : 'done')}<span>${message}</span></div>
    ${bad || undo ? html`<div class="actions">${undo ? button('Undo', 'outline', {'data-undo': id}, {name: message}) : nothing}${button('Close', 'ghost', {'data-hush': id}, {name: message})}</div>` : nothing}</div>`)))}`, box));
  const fell = box.matches(':popover-open:not([data-long])') ? closeGap(box.children, draw) : draw(); // One that scrolls stands still.
  if (news.length) {
    const at = document.activeElement;
    if (!box.contains(at)) { box.hidePopover(); box.showPopover({source: at === document.body ? undefined : at}); } // The next Tab goes from there into the message.
    measureBars(); box.scrollTop = 0;
    move(box.children[all.indexOf(news.at(-1)) + !!under.length], [{opacity: fell ? 1 : .4, transform: 'translateY(8px)'}, {opacity: 1, transform: 'none'}], 140); // It can be read at once: where others go away from below it, they do not shine through.
    // What was pressed is gone: Undo would be far away for the keyboard.
    if (news.at(-1).undo && typed && [document.body, $('view'), $('view').querySelector('h1')].includes(document.activeElement)) box.querySelector(`[data-undo="${news.at(-1).id}"]`).focus();
  }
  quiet();
}
// The focus goes on to the next message, or to the page: where it was after a row went.
function closeNote(note) {
  const box = $('notice'), had = box.contains(document.activeElement);
  notes = notes.filter(one => one !== note);
  showNotes();
  if (had && !notes.some(one => one.told)) typed && given?.isConnected ? given.focus() : land(); else if (had && !box.contains(document.activeElement)) box.querySelector('[data-hush]')?.focus();
}
const noteOf = id => notes.find(one => one.id === Number(id));
// A short message leaves after a while, but not while the person is on it.
function quiet() { clearTimeout(hush); const short = notes.find(one => one.told && !stays(one)); if (short) hush = setTimeout(() => closeNote(short), 8000); }
export const fail = message => { if (!away) say(message, null, true); }; // While groovedex is away, the page says so already.
export async function call(path, body) {
  const missed = away; // An answer to an older question does not say that groovedex is back.
  let response;
  try { response = await fetch(path, body ? {method: 'POST', headers: {'X-Groovedex': '1', 'Content-Type': 'application/json'}, body: JSON.stringify(body)} : {cache: 'no-store'}); } // Or Chromium waits for the same request before it.
  catch { if (!away) goAway(); throw Error(GONE); }
  if (missed && away) comeBack();
  const answer = await response.json();
  if (!response.ok) throw Error(answer.error);
  return answer;
}
let polling = false, loads = 0, helpless = null; // The message that "Try again" did not help.
const follow = () => { if (job.running && !polling) { polling = true; setTimeout(poll, 1000); } };
const have = () => `number=${job.number ?? -1}&known=${job.end || 0}`;
export const getJob = () => call(`/api/job?${have()}`);
// True if it worked. Only the newest answer counts: an older one may arrive after it.
let acting = 0; // Changes that groovedex has not taken yet: a list from before them would bring back what the person took off. Another one follows each.
let brings = null; // What the answer on its way brings, for its draw. A newer one brings it too.
async function load(taken) {
  const mine = ++loads;
  if (taken) brings = {...brings, ...taken};
  try {
    const now = await call(`/api/state?${have()}&albums=${state?.albumsMark || ''}`);
    if (mine !== loads || acting) return true;
    now.albums ??= state.albums; // Left out: they are those that the page has.
    now.looking ??= []; // An older groovedex does not send them.
    if (state?.setup && !now.setup) { // It has a library now, from here or from a terminal.
      Object.keys(form).filter(name => name.startsWith('set-')).forEach(name => { delete form[name]; edited.delete(name); delete mistakes[name]; });
      place = '#setup';
      location.hash = now.sources.length ? '#inbox' : '#library';
    }
    const first = !state || state.setup;
    if (!first && now.library !== state.library) closePlayer(); // The numbers of its songs are those of the other library.
    set.state(now); unread = '';
    if (helpless) { closeNote(helpless); helpless = null; }
    for (const one of Object.values(answers)) one.old = true;
    if (first && !state.setup) loadRecent();
    for (const w of state.waiting) w.folders?.forEach((folder, i) => { const songs = w.parts?.[folder]; names[folder] = songs ? [by(list(songs), w.artist), w.joins ? w.joins.split(' – ').slice(1).join(' – ') : w.album] : [i ? folder.split('/').pop() : by(w.album || w.name, w.artist)]; });
    taken = brings; brings = null;
    takeJob(state.job); draw(taken); loadDownloads(); follow();
    return true;
  } catch (error) {
    if (mine === loads) brings = null;
    if (state || away) fail(`Cannot read the library: ${error.message}`);
    else if (unread !== error.message) { $('alarm').textContent = `The library cannot be read: ${unread = error.message}`; draw(); }
    return false;
  }
}
let trouble = ''; // An error is told once, not at each look.
async function poll() {
  try {
    const before = [job.request, job.waiting, job.stopping], albums = [job.albums, job.after];
    takeJob(await getJob());
    trouble = '';
    if (!job.running) { polling = false; await load(); return refreshMarks(); }
    if (!same([job.albums, job.after], albums)) draw();
    setTimeout(poll, 1000);
    if (!same([job.request, job.waiting, job.stopping], before)) { draw(); load(); if (!same(job.request, before[0])) refreshMarks(); } // The next one of the queue started: show what the last one did.
  } catch (error) { if (trouble !== error.message) fail(`groovedex does not answer: ${trouble = error.message}`); setTimeout(poll, 5000); }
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
// `taken`: it takes a row off a list or back, as for `draw()`.
async function act(path, body, taken) {
  let problem = '';
  acting++;
  try { await call(path, body); } catch (error) { problem = error.message; }
  acting--;
  const loaded = load(problem ? taken && {} : taken);
  if (problem) { await loaded; fail(problem); }
  return !problem;
}
// A task: the buttons turn grey at once.
async function start(path, body, refused = fail) {
  if (starting) return false;
  set.starting(true); drawJob(job); draw();
  let problem = '';
  try { await call(path, body); takeJob(await getJob()); } catch (error) { problem = error.message; }
  set.starting(false); drawJob(job); draw(); follow(); load();
  if (problem) refused(problem);
  return !problem;
}
// `refused`: who gets the reason if groovedex does not take it.
async function run(body, who = '', refused = fail) {
  if (who) doing = {title: body.tool, who};
  return start('/api/run', body, refused);
}
// Imports and downloads. They show as queued at once. Returns those that groovedex refused.
async function askFor(requests) {
  const behind = job.running, mine = requests.filter(r => !like(r, job.request) && !queued().some(w => like(w, r))), refused = [];
  if (!mine.length) return refused;
  set.sending([...sending, ...mine]); drawJob(job); draw({});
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
  drawJob(job); draw(request ? rowGone('stop', JSON.stringify(request)) : {});
  act('/api/stop', request ? {request} : {});
}
const mark = (path, ok, taken) => { const s = state.suspects.find(s => s.path === path); if (s) s.ok = ok; draw(taken); };
async function hide(path, on, off, name, back) { if (await act(path, on, {})) say(`${name} is hidden`, () => act(path, off, {back})); }
async function startMatch(folders, artist, album, library = false) {
  form.also = [];
  Object.assign(form, {'match-artist': artist, 'match-album': album, 'match-release': ''});
  await loadMatches(folders, library);
}
async function loadMatches(folders, library) {
  const {list = [], songs = '', open = new Set()} = match?.folder === folders[0] ? match : {}; // Asked again: what is there stays until the answer.
  const mine = set.match({folder: folders[0], folders, library, loading: true, error: '', list, songs, open, unanswered: []});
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
  // On to the next folder that needs a choice. After a preview the person may want this one.
  if (route()[0] === 'match' && !chosen['dry-run']) { const next = othersToChoose(folders[0])[0]; location.hash = next ? `#match/${encodeURIComponent(next.folders[0])}` : '#inbox'; }
  const refused = await askFor([{tool: 'import', folders, ...chosen, ...more, title, art: rows.length === 1 ? `/cover?folder=${encodeURIComponent(folders[0])}` : ''}]);
  if (refused.length) { setImport(chosen); draw(); } else if (chosen['dry-run'] && direct) openLog();
}
async function loadRecent() { try { set.recent(await call('/api/recent')); } catch { set.recent(recent || []); } draw(); } // Only a shortcut.
let musics = 0, hidings = 0; // `hidings`: as `acting`, for these lists.
async function loadMusic(taken) {
  const mine = ++musics;
  try { const now = await call('/api/discover'); if (mine === musics && !hidings) { set.music(now); draw(taken); } } catch (error) { if (mine === musics) fail(`Cannot read what is new: ${error.message}`); }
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
async function hideMusic(one, off = true, taken = {}) {
  const saved = one.kind === 'saved', key = off ? one.kind === 'release' ? 'releases' : 'artists' : saved ? 'saved' : 'hidden';
  music[key] = music[key].filter(x => x.id !== one.id);
  draw(taken);
  let problem = '';
  hidings++;
  try { await call('/api/hide-music', {kind: one.kind, id: one.id, hide: off}); } catch (error) { problem = error.message; }
  hidings--;
  await loadMusic({back: off ? null : ['hidemusic', hiding(one.kind, one.id, one.name)]}); // Now it is in its other list, or back.
  if (problem) fail(problem); else if (off || saved) say(`${one.name} is ${!saved ? 'hidden' : off ? 'saved for later' : 'not saved any more'}`, () => hideMusic(one, !off));
}
async function loadDiscography(artist, fresh = false) {
  const old = artist && disco?.artist?.id === artist.id && disco.groups ? disco : {}; // Asked again: the list and what is selected stay.
  const mine = set.disco({chosen: new Set(), ...old, loading: true, error: '', artist});
  $('live').textContent = 'Searching MusicBrainz…';
  const goal = artist ? `#discover/${artist.id}` : '#discover';
  if (!fresh && (artist ? !location.hash.startsWith(goal) : location.hash !== goal)) location.hash = goal;
  await null; // Called before a draw: that one comes first.
  draw();
  try {
    if (!artist) { mine.artists = await call('/api/artists', {name: form['artist-name'] || ''}); const exact = mine.artists.filter(a => a.exact); if (exact.length === 1) artist = exact[0]; }
    if (artist && !location.hash.startsWith(`#discover/${artist.id}`)) { mine.artist = artist; if (route()[0] === 'discover') history.replaceState(null, '', `#discover/${artist.id}`); draw(); }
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
// Beside its field, which may be on another tab or in a closed part of the setup.
function tellMistake(name, words) {
  const id = `set-${name}`, there = document.activeElement?.id === id;
  mistakes[id] = words;
  if (!state.setup) location.hash = ['#settings', tabOf(name)].filter(Boolean).join('/');
  draw();
  const field = $(id);
  if (!field) { delete mistakes[id]; return fail(words); } // The setup has only some of the fields.
  const fold = field.closest('details');
  if (fold) fold.open = true;
  field.focus({preventScroll: true}); field.scrollIntoView({block: 'center'});
  if (there) { $('alarm').textContent = ''; $('alarm').textContent = words; } // Else a screen reader says it with the field.
}
const forgetMistakes = () => { for (const id in mistakes) delete mistakes[id]; };
async function saveSettings(values) {
  forgetMistakes();
  const save = document.querySelector('#settings-form button:not([type])');
  if (save) { save.disabled = true; save.ariaBusy = 'true'; }
  try {
    await call('/api/settings', values);
    Object.keys(values).forEach(k => { delete form[`set-${k}`]; edited.delete(`set-${k}`); }); // Not what was typed in other fields.
    shown = ''; // The fields go back to what is saved.
    await load(); say('Settings saved');
  } catch (error) { await load(); const mistake = mistakeIn(error.message); if (mistake) tellMistake(...mistake); else fail(error.message); } // All but the automatic import may be saved.
  finally { if (save) { save.disabled = false; save.ariaBusy = null; } }
}
// A button that is off loses the focus: give it back, unless the person went on.
export async function hold(b, work) {
  const signed = sign(b), had = document.activeElement === b;
  b.disabled = true; b.ariaBusy = 'true';
  await work();
  b.disabled = false; b.ariaBusy = null;
  if (!had || ![document.body, b].includes(document.activeElement)) return;
  const now = twin('button', signed);
  if (now) now.focus({preventScroll: true}); else land();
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
document.addEventListener('mousedown', event => { if (downOutside) event.preventDefault(); }); // The focus stays in the dialog, which may ask before it closes.
// Not only `cancel`: Chromium lets a dialog refuse only once, and closes one together with the question that Escape opened.
function escapeBox(event) {
  const box = ['ask', 'edit', 'covers'].map($).find(box => box.open);
  if (box?.id === 'covers' && choosingCover.large) { event.preventDefault(); showCover(''); }
  else if (box && box.id !== 'covers') { event.preventDefault(); leaveBox(box); }
}
document.addEventListener('cancel', escapeBox, true);
// Escape closes the newest message, if nothing is open that it belongs to. It asks first, before the others close theirs.
document.addEventListener('keydown', event => {
  const newest = notes.findLast(one => one.told);
  if (!newest || event.key !== 'Escape' || event.isComposing || lyrics || document.querySelector('dialog[open],.menu[open],#volume:popover-open')) return;
  event.preventDefault(); // Chromium would empty the search too.
  closeNote(newest);
}, true);
document.addEventListener('keydown', event => { if (event.key === 'Escape' && !event.isComposing) escapeBox(event); });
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
// The links to the lists are one line on a phone. A browser leaves one that is half in view where it is.
$('view').addEventListener('focusin', event => { if (event.target.closest('.ways')) event.target.scrollIntoView({block: 'nearest', inline: 'nearest'}); });
$('notice').addEventListener('focusin', () => clearTimeout(hush));
$('notice').addEventListener('pointerenter', () => clearTimeout(hush));
$('notice').addEventListener('pointerleave', () => quiet());
document.addEventListener('invalid', event => { const fold = event.target.closest('details'); if (fold) fold.open = true; }, true);
// A closed dialog gives the focus back by itself, unless a redraw replaced the button that opened it.
let opener = '', typed = false;  // `typed`: the last action came from the keyboard.
document.addEventListener('close', () => setTimeout(() => { if (document.activeElement === document.body || document.activeElement.closest('dialog:not([open])')) { const back = twin('button', opener), menu = back?.closest('.menu:not([open])'); (menu?.querySelector('summary') || back || $('view')).focus({preventScroll: true}); } if (notes.some(one => !one.told)) showNotes(); }), true); // A button in a menu that is closed cannot have it.
document.addEventListener('click', async event => {
  pressed = false; choosing = 0; // What the click does is drawn at once.
  if (event.target.tagName === 'DIALOG') { if (downOutside && outside(event.target, event)) leaveBox(event.target); return; }
  const b = event.target.closest('button');
  for (const menu of document.querySelectorAll('.menu[open]')) if (b || event.target.closest('.menu a') || !menu.contains(event.target)) {
    if (b && menu.contains(document.activeElement)) menu.querySelector('summary').focus({preventScroll: true}); // Its entry is gone with it.
    menu.open = false;
  }
  if (event.target.closest('a[href="#discover"]') && !disco?.groups) { set.disco(null); draw(); } // Away from a search.
  wantedCard = event.target.closest('a[data-card]')?.dataset.card || '';
  if (event.target.closest('a[href^="#"]')) hideLyrics(); // Also to the page that is under them.
  const here = event.target.closest('#nav a[aria-current]');
  if (here?.getAttribute('href') === place && !event.ctrlKey && !event.metaKey && !event.shiftKey) { scrollTo(0, 0); land(); }
  const way = event.target.closest('dialog a[href^="#"]');
  if (way) { way.closest('dialog').close(); if (wantedCard && way.hash === location.hash) { goTo($('view').querySelector(`[data-tool="${wantedCard}"] h3`)); wantedCard = ''; } } // To the page that is behind it, nothing else closes it.
  if (!b) return;
  const d = b.dataset;
  if (!b.closest('dialog')) opener = sign(b);
  if ('close' in d) return leaveBox(b.closest('dialog'));
  if ('yes' in d) b.closest('dialog').close('yes'); // "Import all" in the options goes on below.
  if ('log' in d) openLog();
  else if ('problems' in d) openProblems();
  else if (d.autolog) hold(b, async () => { try { oldLog = await call(`/api/auto-log?id=${d.autolog}`) || 'systemd no longer keeps this log.'; drawJob(job); openLog(); } catch (error) { fail(error.message); } });
  else if ('done' in d) { stored('closed', closed = String(job.number)); drawJob(job); }
  else if (d.undo) { const note = noteOf(d.undo); closeNote(note); note?.undo(); }
  else if (d.hush) closeNote(noteOf(d.hush));
  else if ('refresh' in d && (away || !state)) hold(b, async () => {
    const back = !away;
    if (!await load()) helpless = say(away ? 'groovedex is still not running' : `The library still cannot be read: ${unread}`, null, true);
    else if (back) say('The library can be read again');
  });
  else if ('refresh' in d) hold(b, async () => { if (await load()) say(d.refresh !== 'programs' ? 'The list is up to date' : state.programs.length ? `Still missing: ${state.programs.map(({name}) => name).join(', ')}` : 'All programs are installed'); });
  else if ('options' in d) { await openOptions(); draw(); }
  else if (d.copy || 'copylog' in d) {
    const box = b.closest('dialog'), text = d.copy || (oldLog ?? job.lines.join('\n')).replace(/\x1b\[[\d;]*m/g, '');
    let bad = false;
    try { await navigator.clipboard.writeText(text); } catch { bad = true; }
    const said = bad ? 'The browser did not allow copying' : d.said;
    if (box) tellBox(box, said, null, bad); else say(said, null, bad);
  }
  else if (d.clear) { form[d.clear] = ''; draw(); $(d.clear)?.focus(); }
  else if (d.search) {
    form.find = d.search; form.kind = '';
    if (location.hash === '#library') { hideLyrics(); draw(); toResults($('find')); } // From the player: the page may be there already.
    else location.hash = '#library';
  }
  else if ('shuffle' in d) { if (player?.key === 'shuffle') closePlayer(); else { const songs = shuffled(); if (songs.length) play('shuffle', songs); else say('There is nothing to play'); } }
  else if ('savelist' in d) run({tool: 'search', query: fieldSearch()});
  else if (d.alltags) openTags(d.alltags, d.song);
  else if (d.words) openWords(songOf(d.words));
  else if (d.seesong) openSpectrum(state.suspects.find(s => String(s.item) === d.seesong && !s.ok) || songOf(d.seesong));
  else if (d.open) hold(b, () => openPlayer(Number(d.open)));
  else if (d.scans) openScans(Number(d.scans));
  else if (d.find) { form['artist-name'] = d.find; loadDiscography(); }
  else if (d.unfold) { if (!unfolded.delete(d.unfold)) unfolded.add(d.unfold); draw(); }
  else if ('stop' in d) stop(d.stop && JSON.parse(d.stop));
  else if (d.goto) goTo([...$('view').querySelectorAll('h2')].find(h => h.textContent.startsWith(d.goto)));
  else if (d.ask) {
    const body = JSON.parse(d.ask);
    if (d.many && !await sure(`Download ${plural(Number(d.many), 'song')}?`, `groovedex looks for ${body.suspects || state.suspects.some(s => s.id === body.songs[0]) ? 'another copy of each suspect song' : 'each missing song'} on Soulseek. What it finds goes to the Inbox. Your library stays as it is until that is imported.`, 'Download')) return;
    $('spectrum').close(); askFor([body]);
  }
  else if ('retryall' in d) askFor(broken().map(retryOf));
  else if (d.startagain) { const {error, ...request} = JSON.parse(d.startagain); askFor([request]); }
  else if (d.hide) { delete downloads[d.hide]; state.looking = state.looking.filter(l => l.id !== d.hide); draw(rowGone('hide', d.hide)); if (await act('/api/hide-download', {id: d.hide}, {})) say('Removed from the list', () => act('/api/hide-download', {id: d.hide, hide: false}, {back: ['hide', d.hide]})); }
  else if (d.spectrum) openSpectrum(state.suspects.find(s => s.path === d.spectrum));
  else if ('checkSlskd' in d) hold(b, checkSlskd);
  else if (d.ok) { $('spectrum').close(); mark(d.ok, true, rowGone('ok', d.ok)); hide('/api/ok', {path: d.ok, ok: true}, {path: d.ok, ok: false}, `“${state.suspects.find(s => s.path === d.ok)?.title}”`, ['ok', d.ok]); }
  else if (d.sound) { const path = `${state.library}/${d.sound}`; state.results.check.warnings = state.results.check.warnings.filter(w => w.kind !== 'sound changed without groovedex' || w.path !== d.sound); draw(rowGone('sound', d.sound)); if (await act('/api/ok', {path, ok: true}, {})) say('It is not reported again'); }
  else if (d.notok) { mark(d.notok, false, rowGone('notok', d.notok, ['ok', d.notok])); act('/api/ok', {path: d.notok, ok: false}, {}); }
  else if (d.nohires) { state.noHires.push(d.nohires); draw(rowGone('nohires', d.nohires)); hide('/api/no-hires', {name: d.nohires, recorded: true}, {name: d.nohires, recorded: false}, `“${d.nohires}”`, ['nohires', d.nohires]); }
  else if (d.hires) { state.noHires = state.noHires.filter(name => name !== d.hires); draw(rowGone('hires', d.hires, ['nohires', d.hires])); act('/api/no-hires', {name: d.hires, recorded: false}, {}); }
  else if (d.mark) {
    const {song, album, ...value} = JSON.parse(d.mark), of = album ? state.albums.filter(a => a.id === album) : state.albums.filter(a => a.songs.some(s => s.id === song));
    for (const a of of) { a.songs.filter(s => album || s.id === song).forEach(s => Object.assign(s, value)); a.rating = a.songs.every(s => s.rating === a.songs[0].rating) ? a.songs[0].rating : 0; a.favorite = a.songs.every(s => s.favorite); }
    state.albumsMark = ''; // Not those of groovedex any more: if it refuses, they must come again.
    draw(); act('/api/mark', JSON.parse(d.mark));
  }
  else if (d.edit) openEdit(Number(d.edit));
  else if (d.takeback) hold(b, () => takeBack(d.takeback));
  else if (d.covers) openCovers(Number(d.covers));
  else if (d.take) hold(b, () => takeCover({take: Number(d.take)}));
  else if (d.large) showCover(d.large);
  else if ('allcovers' in d) showCover('');
  else if (d.wholetag) { wholeTag(d.wholetag); b.scrollIntoView({block: 'nearest'}); }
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
    state.waiting = state.waiting.filter(w => !w.folders?.some(f => folders.includes(f))); draw(rowGone('hidefolders', d.hidefolders));
    if (await act('/api/hide-folders', body(true), {})) say('Removed from the list', () => act('/api/hide-folders', body(false), {back: ['hidefolders', d.hidefolders]}));
  }
  else if (d.showdownload) { state.hiddenDownloads = state.hiddenDownloads.filter(h => h.id !== d.showdownload); draw(rowGone('showdownload', d.showdownload)); act('/api/hide-download', {id: d.showdownload, hide: false}, {back: ['hide', d.showdownload]}); }
  else if (d.again) {
    const name = d.again.split('/').pop();
    if (await sure(`Import “${name}” again?`, 'If the album is in your library, these files take its place, also if they are worse. The old ones go to Replaced files.', 'Import again') && !(await askFor([{tool: 'import', ...options('import'), folders: [d.again], force: true, title: name, art: `/cover?folder=${encodeURIComponent(d.again)}`}])).length) { setImport({}); draw(); }
  }
  else if (d.showfolder) { state.hidden = state.hidden.filter(h => h.folder !== d.showfolder); draw(rowGone('showfolder', d.showfolder)); act('/api/hide-folders', {folders: [d.showfolder], hide: false}, {back: ['hidefolders', JSON.stringify([d.showfolder])]}); }
  else if (d.trash) {
    const folders = JSON.parse(d.trash), names = folders.map(f => f.split('/').pop()).join(', '), w = state.waiting.find(w => w.folders?.includes(folders[0])), many = folders.length > 1;
    if (await sure('Delete the files?', `${w ? `${by(w.album || w.name, w.artist)}: ` : ''}${names}. ${many ? 'These folders go' : 'The folder goes'} to the trash of your computer. Your library stays as it is.`, 'Delete the files', 'danger')
      && (state.waiting = state.waiting.filter(w => !w.folders?.some(f => folders.includes(f))), draw(rowGone('trash', d.trash)), await act('/api/trash', {folders}, {}))) { say('Moved to the trash'); if (done) loadImported(); }
  }
  else if ('matchagain' in d) loadMatches(match.folders, match.library);
  else if (d.asktoo) { form.also = [...(form.also || []), d.asktoo]; loadMatches(match.folders, match.library); }
  else if (d.compare) { if (!match.open.delete(d.compare)) match.open.add(d.compare); draw(); }
  else if (d.release) startImport(match.folders, {release: d.release});
  else if (d.rematch) { const a = state.albums.find(a => a.folder === match.folder); if (a && await run({tool: 'rematch', folder: a.folder, release: d.rematch}, by(a.album, a.artist))) { rematched = {id: a.id, release: d.rematch}; set.match(null); location.hash = `#album/${a.id}`; } }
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
  else if ('backtoline' in d) backToLine();
  else if ('lyricsagain' in d) showLyrics(true);
  else if ('lyrics' in d) { if (lyrics) hideLyrics(); else { showLyrics(); if (typed) $('lyrics').focus(); } }
  else if (d.line) singFrom(Number(d.line));
  else if ('closeplayer' in d) closePlayer();
  else if ('switch' in d) switchFile();
  else if (d.hearfolder) { const w = state.waiting.find(w => w.folders[0] === d.hearfolder); player?.key === `folder ${d.hearfolder}` ? closePlayer() : w && hearFolder(w); }
  else if (d.hearplaylist) player?.key === `playlist ${d.hearplaylist}` ? closePlayer() : hearPlaylist(d.hearplaylist);
  else if (d.hear) { const song = JSON.parse(d.hear); plays(song) ? closePlayer() : play('', [song]); }
  else if (d.both) { const {key, songs} = JSON.parse(d.both); player?.key === key ? closePlayer() : play(key, songs, 0, true); }
  else if (d.playalbum) {
    const a = state.albums.find(a => a.id === Number(d.playalbum)), songs = a && songsIn(a), key = `album ${d.playalbum}`;
    if (a) (d.at ? plays(songs[d.at]) : player?.key === key) ? closePlayer() : play(key, songs, Number(d.at || 0));
  }
  else if (d.askmusic) askMusic(d.askmusic);
  else if (d.hidemusic) hideMusic(JSON.parse(d.hidemusic), true, rowGone('hidemusic', d.hidemusic));
  else if (d.showmusic) hideMusic(JSON.parse(d.showmusic), false, rowGone('showmusic', d.showmusic));
  else if (d.getnew) { const r = music.releases.find(r => r.id === d.getnew); askFor([{tool: 'discography', artist: r.artist_id, albums: [r.id], title: by(r.title, r.artist), art: front(r.id)}]); }
  else if ('fresh' in d) { if (!disco.loading) loadDiscography(disco.artist, true); }
  else if ('artistagain' in d) loadDiscography(disco.artist);
  else if (d.group) openSongs(d.group);
  else if (d.choose) { $('songs').close(); if (!disco.chosen.delete(d.choose)) disco.chosen.add(d.choose); draw(); }
  else if ('selectall' in d) {
    const all = lackingGroups(d.selectall), every = all.every(g => disco.chosen.has(g.id));
    for (const g of all) disco.chosen[every ? 'delete' : 'add'](g.id);
    draw();
  }
  else if ('getmany' in d) getAlbums();
  else if ('choosecsv' in d) $('csv').click();
  else if ('checkagain' in d) { if (!checked.loading && await checkPlaylist()) say(foundOf(checked)); }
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
    edited.clear(); forgetMistakes(); draw();
    say('Changes discarded', () => { for (const [id, value] of typed) { form[id] = value; edited.add(id); } draw(); });
  }
  else if (d.forget) { const [name, about] = KEYS[d.forget]; if (await sure(`Delete the ${name}?`, about, 'Delete', 'danger')) saveSettings({[d.forget]: ''}); }
  else if ('askserver' in d) { if (await run({tool: 'server'})) openLog(); }
});
document.addEventListener('keydown', event => { if (event.repeat && event.key === 'Enter' && event.target.matches('button,summary')) event.preventDefault(); typed = true; const menu = event.key === 'Escape' && document.querySelector('.menu[open]'); if (menu) { menu.open = false; menu.querySelector('summary').focus(); } });
document.addEventListener('toggle', event => { const id = event.target.dataset?.fold; if (id) unfolded[event.target.open ? 'add' : 'delete'](id); }, true);
document.addEventListener('submit', async event => {
  event.preventDefault();
  const f = event.target;
  if (f.id === 'artist') { if ((form['artist-name'] || '').trim()) loadDiscography(); }
  else if (f.id === 'editor') hold(event.submitter, saveEdit);
  else if (f.id === 'own-cover') hold(event.submitter, () => takeCover({from: form['cover-from'].trim()}));
  else if (f.id === 'research') loadMatches(match.folders, match.library);
  else if (f.id === 'settings-form') {
    const values = options('set');
    if (!values.library?.trim()) return tellMistake('library', 'Enter the library folder');
    for (const name of Object.keys(values)) if (isKey(name) && !values[name]) delete values[name]; // Empty: keep the saved one.
    // The language that the page chose is saved once there is a key for it.
    if (!edited.has('set-translate_to') && ![values.translator_key, state.settings.values.translator_key, state.settings.values.translate_to].some(Boolean)) delete values.translate_to;
    saveSettings(values);
  }
  else if (f.dataset.tool === 'playlist') $('csv').click();
  else if (f.dataset.tool === 'name') {
    const name = form['playlist-name'] || '', fold = f.closest('details');
    form['playlist-name'] = '';
    unfolded.delete('playlist-name');
    const change = checkPlaylist({...checked.error && checked.file, name});
    fold?.querySelector('summary').focus({preventScroll: true}); // The field is no longer there.
    if (await change) say(`The playlist is called “${checked.name}”`);
  }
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
// The search stays in view far down the list. What it finds begins at the top.
function toResults(input) {
  const bar = input.closest('.stays'), start = bar && spot(bar.previousElementSibling).bottom + scrollY;
  if (bar && scrollY > start) scrollTo(0, start);
}
// Once the person stops typing: how much is left.
let telling = 0;
function tellFound() {
  clearTimeout(telling); $('live').textContent = '';
  telling = setTimeout(() => {
    const [page, tab = ''] = route(), albums = page === 'library' && !['attention', 'better'].includes(tab);
    if (albums && fieldSearch() && !found(tab).now) return tellFound(); // groovedex has not answered yet.
    $('live').textContent = $('view').querySelector('.empty h2')?.textContent || (albums ? `${plural(found(tab).shown.length, 'album')}${found(tab).near ? ', close to what you typed' : ''}` : plural($('view').querySelectorAll('.item').length, 'result'));
  }, 800);
}
document.addEventListener('compositionend', event => { if (['find', 'find-inbox'].includes(event.target.id)) { form[event.target.id] = event.target.value; draw(); } });
document.addEventListener('input', event => {
  const input = event.target;
  if (!input.id || input.type === 'file') return;
  if (input.id === 'player-at') { $('audio').currentTime = Number(input.value); return; }
  if (input.id === 'player-volume') { $('audio').muted = false; $('audio').volume = input.value / 100; keptVolume(input.value / 100); return; }
  if (input.id === 'edition') { drawSongs(Number(input.value)); return $('edition').focus(); }
  if (input.id === 'edit-song') { const to = input.value; input.value = editing.song; if (!$('editor').reportValidity()) return; editChanges(); editing.song = to; drawEdit(); return $('edit-song').focus(); }
  if (input.id === 'tag-song') { drawTags(Number(input.value)); return $('tag-song').focus(); }
  if (input.id.startsWith('look-')) return looks.set(input.id.slice(5), input.value);
  form[input.id] = input.type === 'checkbox' ? input.checked : input.value;
  if (input.id === 'group') stored('group', input.value);
  // The button of the setup names the page that opens: it depends on the source folders.
  if (input.id.startsWith('set-') && (!edited.has(input.id) || mistakes[input.id] || state.setup && input.id === 'set-source')) { edited.add(input.id); delete mistakes[input.id]; draw(); }
  if (input.id === 'set-server') delete mistakes['set-server_url']; // Each kind has its own form of address.
  if (['group', 'which', 'kind', 'set-server'].includes(input.id)) { input.blur(); draw(); $(input.id).focus(); }
  else if (['find', 'find-inbox', 'lack'].includes(input.id)) { clearTimeout(typing); tellFound(); if (event.isComposing) return; if (input.id === 'find' && fieldSearch()) typing = setTimeout(draw, 120); else draw(); toResults(input); } // Only a search with a field asks groovedex.
  // These two exclude each other.
  else if (input.checked && ['check-fast', 'check-unchecked'].includes(input.id)) { const other = input.id === 'check-fast' ? 'check-unchecked' : 'check-fast'; form[other] = false; if ($(other)) $(other).checked = false; }
});
const drawn = new Set(); // Pictures that were there once: they do not fade in again.
document.addEventListener('load', event => { const {tagName, src} = event.target; if (tagName === 'IMG' && !drawn.has(src)) { drawn.add(src); move(event.target, [{opacity: 0}, {opacity: 1}], 200); } }, true);
document.addEventListener('error', event => {
  if (event.target.tagName === 'IMG' && event.target.closest('.plot')) noSpectrum();
  else if (event.target.matches?.('img.large')) tellBox($('covers'), 'This picture cannot be shown');
}, true);
document.addEventListener('error', event => { if (event.target.tagName === 'IMG' && event.target.closest('.art')) { lost.add(event.target.getAttribute('src')); event.target.hidden = true; } }, true);
addEventListener('hashchange', () => { checkAddress(); hideLyrics(); document.querySelectorAll('dialog[open]').forEach(box => leaveBox(box)); toPage(place, location.hash || '#library'); loadDownloads(); });
history.scrollRestoration = 'manual'; // `draw` does it. The browser would scroll the page that one leaves, just before.
addEventListener('beforeunload', event => { if (edited.size) event.preventDefault(); });
addEventListener('focus', () => { unseen = ''; retitle(); if (state && !busy()) load(); });
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && lyrics && !document.querySelector('dialog[open],#volume:popover-open')) hideLyrics();
  const step = event.target.id === 'player-at' && {ArrowLeft: -5, ArrowRight: 5}[event.key]; // By seconds a song is long.
  if (step) { event.preventDefault(); $('audio').currentTime = Math.max(0, $('audio').currentTime + step); }
});
// The address stays: it chooses the section.
$('skip').addEventListener('click', event => { event.preventDefault(); if (lyrics) $('lyrics').focus(); else { scrollTo(0, 0); land(); } });
$('log').addEventListener('close', () => { oldLog = null; tellBox($('log'), ''); drawJob(job); });
// How high the bars of a phone are, "Save" and the messages: what gets the focus stays above them, and so does a message above the bars.
// Where the bars would cover too much of a small window, or with large text, they stand at the top instead.
let saving = null; // "Save", while it stays in view.
function measureBars() {
  const high = $('side').offsetHeight, root = document.documentElement, tall = high > innerHeight * .4, box = $('notice'), said = box.offsetHeight;
  root.toggleAttribute('data-tall', tall); root.style.setProperty('--below', `${tall ? 0 : high}px`);
  for (const [name, value] of [['--said', said && said + 32], ['--save', saving?.offsetHeight || 0]]) for (const el of [root, $('view'), $('lyrics'), box]) el.style.setProperty(name, `${value}px`); // Not for all below them: thousands of albums would look at it.
  const end = box.lastElementChild; // Not `scrollHeight`: what moves in would count.
  box.toggleAttribute('data-long', !!said && end.offsetTop + end.offsetHeight > said + 1);
  const at = document.activeElement;
  if (!said || !at?.matches(':focus-visible') || box.contains(at)) return;
  const one = spot(at), over = spot(box), far = farFrom(at); // Where it will be, not where it glides now.
  if (one.bottom - far > over.top && one.top - far < over.bottom && one.right > over.left && one.left < over.right) (lyrics ? $('lyrics') : window).scrollBy(0, one.bottom - far - over.top + 8);
}
const sizes = new ResizeObserver(measureBars);
for (const id of ['side', 'notice']) sizes.observe($(id));
addEventListener('resize', () => { measureBars(); showTabs(); }); // Also when a phone is turned.
document.addEventListener('click', event => { if (event.target.closest('#theme')) $('live').textContent = document.documentElement.classList.contains('dark') ? 'Dark' : 'Light'; }); // After the one in looks.js.
document.addEventListener('looks', () => { measureBars(); draw(); });
setInterval(look, 5000);
setInterval(() => { if (state?.automatic && !document.hidden && !busy()) load(); }, 60000); // The timer imports without this page.
draw();
load();
