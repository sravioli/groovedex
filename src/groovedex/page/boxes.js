// The dialogs.
import {html, nothing, render} from './lit.js';
import {albumOf, answered, busy, by, clock, cover, disco, failures, form, hasKey, job, onItsWay, options, plural, ready, runsFor, songsIn, spoken, state, stops, suspectSong, upper} from './state.js';
import {$, art, button, columns, copyOf, field, hear, icon, keyed, kept, link, searchFor} from './parts.js';
import {call, fail, nameOfTask} from './page.js';
const shut = (variant = 'ghost', label = 'Close') => button(label, variant, {'data-close': true});
// Without what an earlier opening left: what was typed, chosen or could not be loaded.
const cleared = box => { render(nothing, box); return box; };
const ghosts = (words, first = nothing) => html`<p class="muted" role="status">${words}</p><div class="choices">${first}${Array(3).fill(html`<div aria-hidden="true"><span class="ghosted"></span><span class="line"></span></div>`)}</div>`;
// The title and the buttons stay in view: only what is between them scrolls. What went wrong here is told above the buttons.
function drawBox(box, head, middle, foot) {
  render(html`${head}<div class="inside" ?hidden=${middle === nothing}><div>${middle}</div></div><div class="told" aria-live="assertive"></div><footer>${foot}</footer>`, box);
  const inside = box.querySelector('.inside');
  for (const one of [inside, inside.firstElementChild]) boxSizes.observe(one);
}
// The focus goes to the first field. Chromium would choose the part that scrolls.
function toField(box) { box.showModal(); (box.querySelector('.inside :is(select,input)') || box.querySelector('footer [data-close]'))?.focus(); }
// Opens it at its top, with the focus. If it is open, it shows something else: the focus stays on its button, unless that is gone.
function showBox(box, draw) {
  if (!box.open) cleared(box);
  draw(); tellBox(box, '');
  const opens = !box.open;
  if (opens) box.showModal();
  box.querySelector('.inside').scrollTop = 0;
  if (opens || !box.contains(document.activeElement)) box.focus(); // Not its first button or link, which may be far down.
}
// `again`: what "Try again" does.
export function tellBox(box, words, again, bad = true) {
  const line = box.querySelector('.told');
  line.classList?.toggle('bad', bad);
  render(words ? html`${icon(bad ? 'alert' : 'done')}<span>${words}</span>${again ? button('Try again', 'outline', again) : nothing}` : nothing, line);
}
// Where the answer to a press goes: into the dialog, unless that was closed or opened anew since.
export function answerInBox(box) { const line = box.querySelector('.told'); return problem => box.open && line.isConnected ? tellBox(box, problem) : fail(problem); }
// A line where there is more, and the way there for the keyboard.
function seeMore(inside) {
  const {scrollTop, scrollHeight, clientHeight} = inside;
  inside.toggleAttribute('data-above', scrollTop > 1); inside.toggleAttribute('data-below', scrollTop + clientHeight < scrollHeight - 1);
  if (scrollHeight > clientHeight + 1) for (const [name, value] of [['tabindex', 0], ['role', 'region'], ['aria-labelledby', inside.parentElement.getAttribute('aria-labelledby')]]) inside.setAttribute(name, value);
  else if (document.activeElement !== inside) for (const name of ['tabindex', 'role', 'aria-labelledby']) inside.removeAttribute(name);
}
const boxSizes = new ResizeObserver(sizes => requestAnimationFrame(() => { // Not at once: it changes the sizes that it is told of.
  for (const inside of new Set(sizes.map(({target}) => target.closest('.inside')).filter(Boolean))) {
    inside.style.setProperty('--whole', `${inside.firstElementChild.offsetHeight}px`);
    seeMore(inside); findCut(inside);
  }
}));
document.addEventListener('scroll', ({target}) => { if (target.matches?.('.inside')) seeMore(target); }, true);

// ---- What went wrong in the last task
// By the names of records.py. The two about loudness go together. The third is where one can do something about it.
const forProblem = (href, name, card) => html`<a class="inline" href="${href}" data-card="${card || nothing}">${name}</a>`, TO_INBOX = forProblem('#inbox', 'Open the Inbox'), TO_PLAYLISTS = forProblem('#playlists', 'Open Playlists');
const PROBLEMS = {
  'no track gain': ['No loudness value', 'They play, but may sound louder or quieter than the rest.'], 'no album gain': ['No loudness value', 'They play, but may sound louder or quieter than the rest.'],
  'no cover': ['No cover', 'They play, but your player shows no picture.', forProblem('#library/maintenance', 'Find covers', 'covers')], 'decode errors': ['Damaged sound', 'The file is damaged. Get another copy.'], unreadable: ['Not readable', 'The file is damaged, or not a music file. Get another copy.'],
  'a video, not a song': ['A video, not a song', 'It plays, but holds a film. Get the song instead.'],
  'missing tags': ['Missing details', 'The file lacks its title, artist, album or number.', forProblem('#library/maintenance', 'Get tags', 'tags')], 'PMEDIA tags left': ['Leftover tags', 'The file still has advertising from where it was downloaded.'],
  'not in the beets database': ['Not known to groovedex', 'The file is in the library folder, but was not imported.'], 'in the beets database but the file is gone': ['File is gone', 'groovedex knows the song, but the file is not there.'],
  'never copied to the library, import the album again': ['Not in the library folder', 'An import was cut off before it copied the song. Import the album again.', TO_INBOX],
  'not imported': ['Not imported', 'The files are still where they were. Import them again once the reason is gone.', TO_INBOX], 'not removed': ['Not removed', 'It is still where it was. The log says why.'],
  'not downloaded': ['Not found on Soulseek', 'groovedex looks again every day.', TO_INBOX], service: ['No answer from a service', 'Try again in a few minutes.'],
  'not on the phone': ['Not in the copy for the phone', 'The other songs are. The log says why.', forProblem('#library/maintenance', 'Copy for the phone', 'phone')],
  rule: ['A playlist does not follow its search', 'Its search is no longer right, so it stays as it is. Delete its file, then save the search again.', TO_PLAYLISTS], playlist: ['A playlist could not be brought up to date', 'The task itself was done.', TO_PLAYLISTS], server: ['The music server does not answer', 'The task itself was done. The server finds the changes at its next scan.', forProblem('#settings/devices', 'Open Settings')],
  'step failed': ['A step did not work', 'The rest was done. The log says more.']};
const problemGroups = () => {
  const groups = {};
  for (const [key, files] of Object.entries(job.problems || {})) { const [title, about, way = nothing] = PROBLEMS[key] || [upper(key), '']; (groups[title] ||= {about, way, files: new Map()}); files.forEach(({path, text}) => groups[title].files.set(path || text, text)); }
  return Object.entries(groups);
};
export const troubled = () => new Set(problemGroups().flatMap(([, g]) => [...g.files.keys()])).size;
export function openProblems() {
  const folders = new Map(state.albums.map(a => [a.folder, a]));
  // `check` names a file from the library folder on, the others name all of it.
  const ofAlbum = parts => { for (let n = parts.length; n; n--) { const path = parts.slice(0, n).join('/'), a = folders.get(`/${path}`) || folders.get(`${state.library}/${path}`); if (a) return a; } return parts.length === 3 ? albumOf(parts[0], parts[1]) : null; };
  const line = ([file, text]) => { // A file, a folder, "Artist / Album / Title", or only a text: a downloaded album has an ID.
    if (file === text || /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/.test(file)) return html`<li>${text || file}</li>`;
    const parts = file.split('/').map(part => part.trim()).filter(Boolean), a = ofAlbum(parts), name = (parts.pop() || file).replace(/\.\w{2,4}$/, '').replace(/^[\d-]+ - /, '');
    return html`<li class="${a ? 'linked' : ''}">${a ? html`<a class="inline" href="#album/${a.id}">${name}</a>` : html`<b>${name}</b>`} <span class="muted">${[parts.slice(-2).join(' · '), text].filter(Boolean).join(': ')}</span></li>`; };
  showBox($('problems'), () => drawBox($('problems'), html`<header><h2 id="problems-title">${[failures().length && `${plural(failures().length, 'task')} failed`, troubled() && plural(troubled(), 'problem')].filter(Boolean).join(', ')}</h2><p class="muted" id="problems-about">${`What did not go well in the last ${failures().length ? 'tasks' : 'task'}.`}</p></header>`,
    html`${failures().length ? html`<section><h3>Tasks that failed <small class="muted">${failures().length}</small></h3><ul>${failures().map(one => html`<li>${`${nameOfTask(one)}:`} <span class="muted">${one.reason || 'The log says why.'}</span></li>`)}</ul></section>` : nothing}${problemGroups().map(([title, g]) => html`<section><h3>${title} <small class="muted">${g.files.size}</small></h3><p class="muted">${g.about} ${g.way}</p><ul>${[...g.files].map(line)}</ul></section>`)}`, shut('outline')));
}

// ---- Pictures of an album or a song
// To the songs beside it in the album. One that is off keeps the focus, as `disabled` would lose it.
const songSteps = (songs, at, data) => songs?.length > 1 ? html`<div class="steps">${[['Previous song', songs[at - 1]], ['Next song', songs[at + 1]]].map(([label, to]) => button(label, 'outline', {[data]: to?.id, 'aria-disabled': !to && 'true'}))}</div>` : nothing;
const placeInAlbum = id => { const a = state.albums.find(a => a.songs.some(s => s.id === id)); return [a, a?.songs.findIndex(s => s.id === id)]; };
// `s`: a suspect song, or any song of an album. That one has no `path`.
let spectrumOf = null, undrawn = false;
export function openSpectrum(s) { if (!s) return; spectrumOf = s; undrawn = false; showBox($('spectrum'), drawSpectrum); }
export function noSpectrum() { undrawn = true; drawSpectrum(); }
export function drawSpectrum() {
  const s = spectrumOf, known = parseFloat(s.quality.split('/')[1]), rate = known || 44.1, cut = stops(s.notes), own = !s.path, [a, at] = placeInAlbum(own ? s.id : s.item);
  const again = own ? {'data-seesong': s.id} : {'data-spectrum': s.path}, src = `/spectrum?${own ? `id=${s.id}` : `path=${encodeURIComponent(s.path)}`}`;
  const about = !s.notes.length ? 'A straight edge with nothing above it means that the high sounds were cut off, as in a lossy file.' : !cut ? `${upper(s.notes.join('; '))}.` : `${cut < rate / 4 * 1.05 ? 'The top half is empty: the' : 'The'} sound stops at ${cut} kHz, but a ${rate} kHz file has room up to ${rate / 2} kHz. It was probably ${/lossy/.test(s.notes.join()) ? 'made from a lossy file' : 'converted from a smaller file'}, so it takes more space without sounding better.`;
  drawBox($('spectrum'), html`<header><h2 id="spectrum-title" aria-live="polite">${`Spectrum of “${s.title}”`}</h2><p class="muted" id="spectrum-about">Up to a minute of the song. Height is pitch, brightness is loudness.</p></header>`,
    html`<div class="plot"><div>${known || !own ? html`<span>${`${rate / 2} kHz`}</span><span>${`${rate / 4} kHz`}</span><span>0</span>` : html`<span>High</span><span>Low</span>`}</div><p class="muted"><span role="status">${undrawn ? 'The spectrum could not be drawn' : 'Drawing the spectrum…'}</span>${undrawn ? button('Try again', 'outline', again) : nothing}</p>${undrawn ? nothing : kept([keyed(src, html`<img alt="" src="${src}">`)])}</div><p>${about}</p>`,
    html`${songSteps(a?.songs, at, 'data-seesong')}${shut(own ? 'outline' : 'ghost')}${a || !own ? hear(a ? songsIn(a)[at] : suspectSong(s)) : nothing}${own ? nothing : html`${s.ok ? nothing : button('It’s fine', 'outline', {'data-ok': s.path})}${searchFor(s.search)}${hasKey() ? copyOf(s) : nothing}`}`);
}
// What the file of a song has, without playing it.
const timesOf = lines => lines.some(({parts}) => parts.length > 1 && parts.some(([from]) => from !== null)) ? 'With a time for each word' : lines.some(({at}) => at !== null) ? 'With a time for each line' : 'Without times';
export async function openWords(song) {
  const box = $('words'), mine = box.dataset.of = String(song.id), [a, at] = placeInAlbum(song.id);
  const show = (about, content, bad = '') => drawBox(box, html`<header><h2 id="words-title" aria-live="polite">${`Lyrics of “${song.title}”`}</h2><p class="${bad || 'muted'}" id="words-about" role="status">${about}</p></header>`, content, html`${songSteps(a?.songs, at, 'data-words')}${shut('outline')}`);
  showBox(box, () => show('Reading the lyrics…', ''));
  let found, problem = '';
  try { found = await call(`/api/lyrics?id=${song.id}`); } catch (error) { problem = error.message; }
  if (!box.open || box.dataset.of !== mine) return;
  if (problem) return show(html`${icon('alert')}${`The lyrics cannot be read: ${problem}`}`, html`<div>${button('Try again', 'outline', {'data-words': song.id})}</div>`, 'bad');
  const {lines, language} = found, timed = lines.some(({at}) => at !== null);
  if (!lines.length) return show('This file has no lyrics.', html`<p>“Get lyrics” in <a class="inline" href="#library/maintenance" data-card="lyrics">Maintenance</a> looks for them.</p>`);
  show(timesOf(lines), html`<div class="words" lang="${spoken(language)}">${lines.map(({at, parts}) => html`<p>${timed ? html`<span class="muted">${at === null ? '' : clock(at) || '0:00'}</span>` : nothing}<span>${parts.map(([, text]) => text).join('').trim() || (at === null ? '\u00a0' : '♪')}</span></p>`)}</div>`);
}
// Asked for only by its button. The browser gets the pictures from the Cover Art Archive.
export async function openScans(id) {
  const a = state.albums.find(a => a.id === id), box = $('scans');
  if (!a) return;
  const show = content => drawBox(box, html`<header><h2 id="scans-title">${`Back cover and booklet of “${a.album}”`}</h2><p class="muted" id="scans-about">From the Cover Art Archive</p></header>`, content, shut('outline'));
  const mine = box.dataset.of = String(id);
  showBox(box, () => show(ghosts('Asking the Cover Art Archive…')));
  let content = nothing, problem = '';
  try {
    const {scans} = await call('/api/scans', {album: id});
    content = scans.length ? html`<div class="choices">${scans.map(({what, note, small, large}, i) => html`<div><a target="_blank" rel="noreferrer" href="${large}"><img loading="lazy" alt="${`${what}, picture ${i + 1}`}" src="${small}"></a><span class="muted">${[what, note].filter(Boolean).join(' · ')}</span></div>`)}</div>` : html`<p role="status">It has no such pictures for this release.</p>`;
  } catch (error) { problem = error.message; }
  if (box.open && box.dataset.of === mine) { show(content); if (problem) tellBox(box, problem, {'data-scans': id}); }
}

// Asks before something that is hard to undo. True if the person agrees.
export function sure(title, about, label, tone = 'primary') {
  const box = $('ask'), danger = tone === 'danger';
  render(html`<header><h2 id="ask-title">${title}</h2><p class="muted" id="ask-about">${about}</p></header><footer>${shut('outline', 'Cancel')}${button(label, danger ? 'outline' : tone, {'data-yes': true, 'data-tone': danger && 'danger'})}</footer>`, cleared(box));
  box.returnValue = '';
  box.showModal();
  return new Promise(resolve => box.addEventListener('close', () => resolve(box.returnValue === 'yes'), {once: true}));
}

// ---- Correct by hand
const EDITS = {title: 'Title', artist: 'Artist', track: 'Number', disc: 'Disc', album: 'Album', albumartist: 'Artist of the album', year: 'Year', genres: 'Genres'};
export let editing = null;  // {id, song, before, typed, sent}: the album, the song or '', what the fields showed first, what was typed for each song, and whether groovedex is asked.
export function openEdit(id) { editing = {id, song: '', typed: {}}; drawEdit(); toField($('edit')); }
// By the ID of the song, '' for the album: only what differs.
export function editChanges() {
  const now = Object.entries(editing.before).filter(([name, was]) => ![was, was.trim()].includes(form[`edit-${name}`].trim())).map(([name]) => [name, form[`edit-${name}`].trim()]);
  delete editing.typed[editing.song];
  if (now.length) editing.typed[editing.song] = Object.fromEntries(now);
  return editing.typed;
}
// Closes a dialog for the person. What was typed in "Edit" is not lost without a question.
export async function leaveBox(box) {
  if (box === $('edit') && !editing.sent && Object.keys(editChanges()).length && !await sure('Discard your changes?', 'What you typed is not saved yet.', 'Discard', 'danger')) return;
  box.close();
}
export function drawEdit() {
  const a = state.albums.find(a => a.id === editing.id), s = a?.songs.find(s => String(s.id) === editing.song);
  if (!a) return $('edit').close();
  editing.before = s ? {title: s.title, artist: s.artist || a.artist, track: String(s.number || ''), disc: String(s.disc)} : {album: a.album, albumartist: a.artist, year: String(a.year || ''), genres: a.genres.join('; ')};
  const names = Object.keys(editing.before), byHand = names.filter(name => (s ? [s] : a.songs).some(s => s.edited.includes(name)));
  const show = {...editing.before, ...editing.typed[editing.song]}, title = s => `${s.number || '?'}. ${s.title}`;
  for (const name of names) form[`edit-${name}`] = show[name];
  const more = name => ({value: show[name], ...(['year', 'track', 'disc'].includes(name) ? {inputmode: 'numeric', pattern: '[0-9]+'} : {}), required: ['title', 'artist', 'album', 'albumartist'].includes(name)});
  const hint = name => { const text = [name === 'genres' && 'Separate them with a semicolon.', byHand.includes(name) && 'You changed this.'].filter(Boolean).join(' '); return byHand.includes(name) ? html`<span>${text}</span>${button('Take back', 'outline', {'data-takeback': name}, {off: busy(), name: EDITS[name]})}` : text; };
  drawBox(cleared($('edit')), html`<header><h2 id="edit-heading">${`Edit “${a.album}”`}</h2><p id="edit-about" class="muted">The files, the folder and the playlists follow. Your change stays when groovedex gets new tags or a better copy.</p></header>`,
    html`<form id="editor"><div class="field"><label for="edit-song">What to change</label><select id="edit-song"><option value="">${editing.typed[''] ? 'The album (changed)' : 'The album'}</option>${a.songs.map(s => html`<option value="${s.id}" ?selected=${String(s.id) === editing.song}>${editing.typed[s.id] ? `${title(s)} (changed)` : title(s)}</option>`)}</select></div>
    ${names.map(name => field(`edit-${name}`, EDITS[name], hint(name), more(name)))}</form>`,
    html`${shut('ghost', 'Cancel')}<button class="btn" form="editor" ?disabled=${!!busy()}>${busy() ? 'groovedex is busy' : 'Save'}</button>`);
}

export let choosingCover = null;  // {id, list, error, now, large, top}: `now` is the size of the present one, null if there is none; `large` is 'now' or a number, and `top` the place to come back to.
export async function openCovers(id) {
  const a = state.albums.find(a => a.id === id), box = $('covers'), mine = choosingCover = {id, list: null, error: '', at: Date.now()};
  if (!box.open) form['cover-from'] = '';
  showBox(box, drawCovers);
  call(`/api/album?id=${id}`).then(({album}) => { mine.now = album?.cover; if (choosingCover === mine) drawCovers(); }).catch(() => {}); // Then without its size.
  try { mine.list = await call('/api/covers', {folder: a.folder}); } catch (error) { mine.error = error.message; }
  if (choosingCover !== mine) return;
  drawCovers();
  if (mine.error && box.open) tellBox(box, mine.error, {'data-covers': id});
}
// One of them alone and large, or all of them again: '' leads back to the same place.
export function showCover(which) {
  const box = $('covers'), inside = box.querySelector('.inside'), left = choosingCover.large;
  if (which) choosingCover.top = inside.scrollTop;
  choosingCover.large = which; tellBox(box, ''); drawCovers();
  inside.scrollTop = which ? 0 : choosingCover.top;
  box.querySelector(which ? '[data-allcovers]' : `[data-large="${left}"]`)?.focus({preventScroll: true});
}
// What was typed stays when the covers come.
export function drawCovers() {
  const a = state.albums.find(a => a.id === choosingCover.id), {list: found, error, now, at, large} = choosingCover, box = $('covers');
  if (!a) return box.close();
  const head = html`<header><h2 id="covers-title">${`Cover of “${a.album}”`}</h2><p class="muted" id="covers-about">The new one goes into the songs too. The old one goes to Replaced files.</p></header>`, size = (w, h) => `${w} × ${h}`;
  const use = c => button('Use this', 'outline', {'data-take': c.number}, {off: busy(), name: `cover ${c.number}, from ${c.source}`}), about = c => `${size(c.width, c.height)} · ${c.source}`, nowAbout = now === null ? 'No cover yet' : now ? `${size(...now)} · Now` : 'Now';
  box.toggleAttribute('data-large', !!large);
  if (large) {
    const c = found?.find(c => String(c.number) === large);
    return drawBox(box, head, html`<img class="large" alt="${c ? `Cover ${c.number}, from ${c.source}` : 'The present cover'}" src="${c ? `/cover?candidate=${c.number}&at=${at}` : cover(a)}&large=1"><p class="muted">${c ? about(c) : nowAbout}</p>`, html`${button('Back', 'ghost', {'data-allcovers': true})}${c ? use(c) : nothing}`);
  }
  const press = (which, picture) => html`<button type="button" class="see" data-large="${which}">${picture}<span class="sr-only">, show it large</span></button>`;
  const present = html`<div>${now === null ? art('') : press('now', html`${art(cover(a))}<span class="sr-only">The present cover</span>`)}<span class="muted">${nowAbout}</span></div>`;
  drawBox(box, head, html`${!found && !error ? ghosts('Looking for covers…', present) : html`<div class="choices">${present}${(found || []).map(c => html`<div>${press(c.number, html`<img alt="Cover ${c.number}, from ${c.source}" src="/cover?candidate=${c.number}&at=${at}">`)}<span class="muted">${about(c)}</span>${use(c)}</div>`)}</div>`}
    ${found && !found.length ? html`<p class="muted" role="status">No source has a cover for this album.</p>` : nothing}<form id="own-cover">${field('cover-from', 'Your own', 'A file on this computer, or a link that starts with https.', {placeholder: '/home/…/cover.jpg', value: form['cover-from'], required: true})}</form>`,
    html`${shut()}<button class="btn" form="own-cover" ?disabled=${!!busy()}>${busy() ? 'groovedex is busy' : 'Use this file'}</button>`);
}

// ---- For the next import
const IMPORT = [['dry-run', 'Preview only', 'Shows what would happen in the log. Changes nothing.'], ['fingerprint', 'Also match by sound', 'Helps with badly tagged files. Slower.'], ['partial', 'The folders hold only some songs of each album', 'Missing songs do not count against a match.'],
  ['no-lyrics', 'Do not look for lyrics', ''], ['no-check', 'Do not check the new songs afterwards', ''], ['move', 'Move the files instead of copying them', 'They leave the source folder, so torrents stop sharing them.'], ['force', 'Replace albums that are already in the library', 'The old files go to Replaced files.'],
  ['notify', 'Tell me when it is done', 'With a notification on the desktop.']];
export const chosenImport = () => IMPORT.filter(([id]) => form[`import-${id}`]).map(([, name]) => name);
export function setImport(values) {
  Object.keys(form).filter(k => k.startsWith('import-')).forEach(k => delete form[k]);
  for (const [k, v] of Object.entries(values)) form[`import-${k}`] = v;
}
// Until it is closed.
export function openOptions() {
  const box = $('options'), before = options('import'), all = ready();
  drawBox(cleared(box), html`<header><h2 id="options-title">Import options</h2><p class="muted" id="options-about">For the next import only</p></header>`, html`<div class="checks">${IMPORT.map(([id, title, about]) => html`<label><input class="input" type="checkbox" id="import-${id}" ?checked=${!!before[id]}><b>${title}</b>${about ? html`<span class="muted">${about}</span>` : nothing}</label>`)}</div>${field('import-lyrics-jobs', 'Songs at the same time, for lyrics', 'The lyrics sites limit requests, so keep it low.', {inputmode: 'numeric', pattern: '[1-9][0-9]?', placeholder: '4', value: before['lyrics-jobs'] ?? ''})}`,
    html`${shut('ghost', 'Cancel')}${button('Keep for the next import', all.length ? 'outline' : 'primary', {'data-yes': true})}${all.length ? button(all.length === 1 ? 'Import 1 album' : `Import all ${all.length}`, 'primary', {'data-yes': true, 'data-import': JSON.stringify(all.flatMap(w => w.folders))}) : nothing}`);
  box.returnValue = '';
  toField(box);
  return new Promise(resolve => box.addEventListener('close', () => { if (box.returnValue !== 'yes') setImport(before); resolve(); }, {once: true}));
}

// ---- What groovedex knows
let tagged = null, taggedAt = 0, taggedAlbum = ''; // The songs of the album in the box of all tags, the one that shows, and the name of the album.
const wholeTags = new Set(); // The long values that show in full.
export function openTags(id, song) {
  const found = answered('album', id)?.songs;
  if (!found?.length) return;
  tagged = found; taggedAlbum = state.albums.find(a => String(a.id) === String(id))?.album || '';
  cleared($('tags')); drawTags(Math.max(0, tagged.findIndex(s => String(s.id) === song))); toField($('tags'));
}
// "Show all" is only beside a value that does not fit.
const findCut = inside => inside.querySelectorAll('.short-value').forEach(text => { text.nextElementSibling.hidden = text.scrollHeight <= text.clientHeight + 1; });
export function wholeTag(name) { if (!wholeTags.delete(name)) wholeTags.add(name); drawTags(taggedAt, true); }
export function drawTags(at = 0, same = false) {
  taggedAt = at; if (!same) wholeTags.clear();
  const {tags, versions} = tagged[at], unread = tags.some(t => t.file === null), first = [...tags].sort((a, b) => !!b.differs - !!a.differs);
  const value = (text, name) => { const whole = wholeTags.has(name); return html`<div class="${whole ? '' : 'short-value'}">${text}</div><button type="button" class="inline" data-wholetag="${name}">${whole ? 'Show less' : 'Show all'}<span class="sr-only">${`: ${name}`}</span></button>`; };
  const name = s => { const n = s.tags.filter(t => t.differs).length; return `${s.number ? `${s.number}.` : ''} ${s.title}${n ? ` (${plural(n, 'difference')})` : ''}`.trim(); };
  drawBox($('tags'), html`<header><h2 id="tags-title">${`All tags of “${taggedAlbum}”`}</h2><p class="muted" id="tags-about">What the file says, beside what groovedex knows. Each name can be searched for, such as year:1999.</p></header>`,
    html`<div class="field"><label for="tag-song">Song</label><select id="tag-song">${tagged.map((s, i) => html`<option value="${i}" ?selected=${i === at}>${name(s)}</option>`)}</select></div>
    ${versions.length ? html`<section><h3>Other versions in your library</h3><ul>${versions.map(v => html`<li><a class="inline" href="#album/${v.album_id}">${`${v.title}, ${by(v.album, v.artist)}`}</a></li>`)}</ul></section>` : nothing}
    ${unread ? html`<p class="warn">${icon('alert')} The file cannot be read.</p>` : nothing}<table><thead><tr><th scope="col">Tag</th><th scope="col">In the file</th><th scope="col">In groovedex</th></tr></thead>
    <tbody>${first.map(t => html`<tr><th scope="row">${t.differs ? `${t.name} ` : t.name}${t.differs ? html`<span class="badge warn" data-variant="outline">Different</span>` : nothing}</th><td>${value(t.file || '', `${t.name} in the file`)}</td><td>${value(t.database, `${t.name} in groovedex`)}</td></tr>`)}</tbody></table>`, shut('outline'));
  findCut($('tags'));
}

let group = null; // The album of Discover in the box of its songs.
export async function openSongs(id) {
  const g = disco.groups.find(g => g.id === id), mine = group = {g, artist: disco.artist.name, list: null, error: ''};
  cleared($('songs')); drawSongs(); toField($('songs'));
  try { mine.list = await call('/api/editions', {album: id}); } catch (error) { mine.error = error.message; }
  if (group !== mine) return;
  drawSongs();
  if (mine.error && $('songs').open) tellBox($('songs'), mine.error);
}
export function drawSongs(at = 0) {
  const {g, artist, list, error} = group, x = list?.[at], total = x?.tracks.reduce((n, t) => n + (t[3] || 0), 0), discs = x?.tracks.at(-1)[0] > 1;
  const edition = o => [[o.media, o.year].filter(Boolean).join(', '), plural(o.tracks.length, 'song'), plural(o.releases, 'release')].join(' · ');
  const body = !list ? html`<p class="muted" role="status">Asking MusicBrainz…</p><div class="ghosts" aria-hidden="true">${Array(8).fill(html`<span class="line"></span>`)}</div>` : !x ? html`<p class="muted">MusicBrainz has no list of songs for it.</p>`
    : html`<table class="songs plain">${columns('Number', 'Title', 'Length')}<tbody>${x.tracks.map(([disc, number, title, seconds]) => html`<tr><td>${`${discs ? `${disc}-` : ''}${number}`}</td><td>${title}</td><td>${clock(seconds)}</td></tr>`)}</tbody></table>`;
  const editions = list?.length > 1 ? html`<div class="field"><label for="edition">Edition</label><select id="edition">${list.map((o, i) => html`<option value="${i}" ?selected=${i === at}>${edition(o)}</option>`)}</select></div>` : nothing;
  drawBox($('songs'), html`<header><h2 id="songs-title">${g.title}</h2><p class="muted" id="songs-about">${[artist, g.date.slice(0, 4), x ? `${plural(x.tracks.length, 'song')}${total ? `, ${runsFor(total)}` : ''}` : ''].filter(Boolean).join(' · ')}</p></header>`, error ? nothing : html`${editions}${body}`,
    html`<div class="own-line">${button('Copy the search words', 'outline', {'data-copy': `${artist} ${g.title}`, 'data-said': 'Search words copied'})}${link('Open in MusicBrainz', x ? `https://musicbrainz.org/release/${encodeURIComponent(x.release)}` : `https://musicbrainz.org/release-group/${encodeURIComponent(g.id)}`)}</div>${shut()}
    ${hasKey() && g.mark !== 'have' && !onItsWay(g.id) ? button(disco.chosen.has(g.id) ? 'Do not select' : 'Select', 'primary', {'data-choose': g.id}) : nothing}`);
}
