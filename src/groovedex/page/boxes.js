// The dialogs.
import {html, nothing, render} from './lit.js';
import {answered, busy, by, clock, disco, form, hasKey, job, onItsWay, options, plural, ready, runsFor, spoken, state, stops, upper} from './state.js';
import {$, button, columns, copyOf, field, link, searchFor} from './parts.js';
import {call} from './page.js';
const shut = (variant = 'ghost', label = 'Close') => button(label, variant, {'data-close': true});
// Without what an earlier opening left: what was typed, chosen or could not be loaded.
const cleared = box => { render(nothing, box); return box; };
const ghosts = words => html`<p class="muted" role="status">${words}</p><div class="choices" aria-hidden="true">${Array(3).fill(html`<div><span class="ghosted"></span><span class="line"></span></div>`)}</div>`;

// ---- What went wrong in the last task
// By the names of records.py. The two about loudness go together.
const PROBLEMS = {
  'no track gain': ['No loudness value', 'They play, but may sound louder or quieter than the rest.'], 'no album gain': ['No loudness value', 'They play, but may sound louder or quieter than the rest.'],
  'no cover': ['No cover', 'They play, but your player shows no picture.'], 'decode errors': ['Damaged sound', 'The file is damaged. Get another copy.'], unreadable: ['Not readable', 'The file is damaged, or not a music file. Get another copy.'],
  'a video, not a song': ['A video, not a song', 'It plays, but holds a film. Get the song instead.'],
  'missing tags': ['Missing details', 'The file lacks its title, artist, album or number.'], 'PMEDIA tags left': ['Leftover tags', 'The file still has advertising from where it was downloaded.'],
  'not in the beets database': ['Not known to groovedex', 'The file is in the library folder, but was not imported.'], 'in the beets database but the file is gone': ['File is gone', 'groovedex knows the song, but the file is not there.'],
  'never copied to the library, import the album again': ['Not in the library folder', 'An import was cut off before it copied the song. Import the album again.'],
  'not imported': ['Not imported', 'The files are still where they were. Import them again once the reason is gone.'], 'not removed': ['Not removed', 'It is still where it was. The log says why.'],
  'not downloaded': ['Not found on Soulseek', 'groovedex looks again every day.'], service: ['No answer from a service', 'Try again in a few minutes.'],
  'not on the phone': ['Not in the copy for the phone', 'The other songs are. The log says why.'],
  rule: ['A playlist does not follow its search', 'Its search is no longer right, so it stays as it is. Delete its file, then save the search again.'], playlist: ['A playlist could not be brought up to date', 'The task itself was done.'], server: ['The music server does not answer', 'The task itself was done. The server finds the changes at its next scan.'],
  'step failed': ['A step did not work', 'The rest was done. The log says more.']};
const problemGroups = () => {
  const groups = {};
  for (const [key, files] of Object.entries(job.problems || {})) { const [title, about] = PROBLEMS[key] || [upper(key), '']; (groups[title] ||= {about, files: new Map()}); files.forEach(({path, text}) => groups[title].files.set(path || text, text)); }
  return Object.entries(groups);
};
export const troubled = () => new Set(problemGroups().flatMap(([, g]) => [...g.files.keys()])).size;
export function openProblems() {
  const line = ([file, text]) => { // A file, a folder, "Artist / Album / Title", or only a text: a downloaded album has an ID.
    if (file === text || /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/.test(file)) return html`<li>${text || file}</li>`;
    const parts = file.split('/').map(part => part.trim()).filter(Boolean), name = parts.pop() || file;
    return html`<li><b>${name.replace(/\.\w{2,4}$/, '').replace(/^[\d-]+ - /, '')}</b> <span class="muted">${[parts.slice(-2).join(' · '), text].filter(Boolean).join(': ')}</span></li>`; };
  render(html`<header><h2 id="problems-title">${plural(troubled(), 'problem')}</h2><p class="muted" id="problems-about">What did not go well in the last task.</p></header>
    ${problemGroups().map(([title, g]) => html`<section><h3>${title} <small class="muted">${g.files.size}</small></h3><p class="muted">${g.about}</p><ul>${[...g.files].map(line)}</ul></section>`)}
    <footer>${shut('outline')}</footer>`, cleared($('problems')));
  $('problems').showModal();
}

// ---- Pictures of an album or a song
// `s`: a suspect song, or any song of an album. That one has no `path`.
export function openSpectrum(s) {
  if (!s) return;
  const known = parseFloat(s.quality.split('/')[1]), rate = known || 44.1, cut = stops(s.notes), box = $('spectrum'), own = !s.path;
  const about = !s.notes.length ? 'A straight edge with nothing above it means that the high sounds were cut off, as in a lossy file.' : !cut ? `${upper(s.notes.join('; '))}.` : `${cut < rate / 4 * 1.05 ? 'The top half is empty: the' : 'The'} sound stops at ${cut} kHz, but a ${rate} kHz file has room up to ${rate / 2} kHz. It was probably ${/lossy/.test(s.notes.join()) ? 'made from a lossy file' : 'converted from a smaller file'}, so it takes more space without sounding better.`;
  render(html`<header><h2 id="spectrum-title">${`Spectrum of “${s.title}”`}</h2><p class="muted" id="spectrum-about">Up to a minute of the song. Height is pitch, brightness is loudness.</p></header>
    <div class="plot"><div>${known || !own ? html`<span>${`${rate / 2} kHz`}</span><span>${`${rate / 4} kHz`}</span><span>0</span>` : html`<span>High</span><span>Low</span>`}</div><p class="muted" role="status">Drawing the spectrum…</p><img alt="" src="/spectrum?${own ? `id=${s.id}` : `path=${encodeURIComponent(s.path)}`}"></div><p>${about}</p>
    <footer>${shut(own ? 'outline' : 'ghost')}${own ? nothing : html`${s.ok ? nothing : button('It’s fine', 'outline', {'data-ok': s.path})}${searchFor(s.search)}${hasKey() ? copyOf(s) : nothing}`}</footer>`, cleared(box));
  box.showModal();
}
// What the file of a song has, without playing it.
const timesOf = lines => lines.some(({parts}) => parts.length > 1 && parts.some(([from]) => from !== null)) ? 'With a time for each word' : lines.some(({at}) => at !== null) ? 'With a time for each line' : 'Without times';
export async function openWords(song) {
  const box = $('words'), mine = box.dataset.of = String(song.id);
  const show = (about, content) => render(html`<header><h2 id="words-title">${`Lyrics of “${song.title}”`}</h2><p class="muted" id="words-about" role="status">${about}</p></header>${content}<footer>${shut('outline')}</footer>`, box);
  cleared(box); show('Reading the lyrics…', nothing); box.showModal();
  let found, problem = '';
  try { found = await call(`/api/lyrics?id=${song.id}`); } catch (error) { problem = error.message; }
  if (!box.open || box.dataset.of !== mine) return;
  if (problem) return show(`The lyrics cannot be read: ${problem}`, nothing);
  const {lines, language} = found, timed = lines.some(({at}) => at !== null);
  if (!lines.length) return show('This file has no lyrics.', html`<p>“Get lyrics” in <a class="inline" href="#library/maintenance" data-card="lyrics">Maintenance</a> looks for them.</p>`);
  show(timesOf(lines), html`<div class="words" lang="${spoken(language)}" tabindex="0" role="region" aria-label="Lyrics">${lines.map(({at, parts}) => html`<p>${timed ? html`<span class="muted">${at === null ? '' : clock(at) || '0:00'}</span>` : nothing}<span>${parts.map(([, text]) => text).join('').trim() || (at === null ? '\u00a0' : '♪')}</span></p>`)}</div>`);
}
// Asked for only by its button. The browser gets the pictures from the Cover Art Archive.
export async function openScans(id) {
  const a = state.albums.find(a => a.id === id), box = $('scans');
  if (!a) return;
  const show = content => render(html`<header><h2 id="scans-title">${`Back cover and booklet of “${a.album}”`}</h2><p class="muted" id="scans-about">From the Cover Art Archive</p></header>${content}<footer>${shut()}</footer>`, box);
  cleared(box); show(ghosts('Asking the Cover Art Archive…'));
  const mine = box.dataset.of = String(id);
  box.showModal();
  let content;
  try {
    const {scans} = await call('/api/scans', {album: id});
    content = scans.length ? html`<div class="choices">${scans.map(({what, note, small, large}, i) => html`<div><a target="_blank" rel="noreferrer" href="${large}"><img loading="lazy" alt="${`${what}, picture ${i + 1}`}" src="${small}"></a><span class="muted">${[what, note].filter(Boolean).join(' · ')}</span></div>`)}</div>` : html`<p role="status">It has no such pictures for this release.</p>`;
  } catch (error) { content = html`<p class="bad" role="alert">${error.message}</p>`; }
  if (box.open && box.dataset.of === mine) show(content);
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
export let editing = null;  // {id, song, before}: the album, the song or '', and what the fields showed first.
export function openEdit(id) { editing = {id, song: ''}; drawEdit(); $('edit').showModal(); }
export function drawEdit() {
  const a = state.albums.find(a => a.id === editing.id), s = a?.songs.find(s => String(s.id) === editing.song);
  if (!a) return $('edit').close();
  editing.before = s ? {title: s.title, artist: s.artist || a.artist, track: String(s.number || ''), disc: String(s.disc)} : {album: a.album, albumartist: a.artist, year: String(a.year || ''), genres: a.genres.join('; ')};
  const names = Object.keys(editing.before), byHand = names.filter(name => (s ? [s] : a.songs).some(s => s.edited.includes(name)));
  for (const name of names) form[`edit-${name}`] = editing.before[name];
  const more = name => ({value: editing.before[name], ...(['year', 'track', 'disc'].includes(name) ? {inputmode: 'numeric', pattern: '[0-9]+'} : {}), required: ['title', 'artist', 'album', 'albumartist'].includes(name)});
  render(html`<header><h2 id="edit-heading">${`Edit “${a.album}”`}</h2><p id="edit-about" class="muted">The files, the folder and the playlists follow. Your change stays when groovedex gets new tags or a better copy.</p></header>
    <form id="editor"><div class="field"><label for="edit-song">What to change</label><select id="edit-song"><option value="">The album</option>${a.songs.map(s => html`<option value="${s.id}" ?selected=${String(s.id) === editing.song}>${`${s.number || '?'}. ${s.title}`}</option>`)}</select></div>
    ${names.map(name => html`${field(`edit-${name}`, EDITS[name], name === 'genres' ? 'Separate them with a semicolon.' : byHand.includes(name) ? 'You changed this.' : '', more(name))}${byHand.includes(name) ? html`<div>${button('Take back', 'outline', {'data-takeback': name}, {off: busy(), name: EDITS[name]})}</div>` : nothing}`)}
    <footer>${shut('ghost', 'Cancel')}<button class="btn" ?disabled=${!!busy()}>${busy() ? 'groovedex is busy' : 'Save'}</button></footer></form>`, cleared($('edit')));
}

export let choosingCover = null;  // {id, list, error}
export async function openCovers(id) {
  const a = state.albums.find(a => a.id === id), mine = choosingCover = {id, list: null, error: ''};
  form['cover-from'] = '';
  cleared($('covers')); drawCovers(); $('covers').showModal(); $('covers').focus(); $('covers').scrollTop = 0; // Not "Your own", below all covers.
  try { mine.list = await call('/api/covers', {folder: a.folder}); } catch (error) { mine.error = error.message; }
  if (choosingCover === mine) drawCovers();
}
// What was typed stays when the covers come.
export function drawCovers() {
  const a = state.albums.find(a => a.id === choosingCover.id), {list: found, error} = choosingCover, at = Date.now();
  if (!a) return $('covers').close();
  render(html`<header><h2 id="covers-title">${`Cover of “${a.album}”`}</h2><p class="muted" id="covers-about">The new one goes into the songs too. The old one goes to Replaced files.</p></header>
    ${error ? html`<p class="bad">${error}</p>` : !found ? ghosts('Looking for covers…') : found.length ? html`<div class="choices">${found.map(c => html`<div><img alt="Cover ${c.number}, from ${c.source}" src="/cover?candidate=${c.number}&at=${at}"><span class="muted">${`${c.width} × ${c.height} · ${c.source}`}</span>${button('Use this', 'outline', {'data-take': c.number}, {off: busy(), name: `cover ${c.number}, from ${c.source}`})}</div>`)}</div>` : html`<p class="muted">No source has a cover for this album.</p>`}
    <form id="own-cover">${field('cover-from', 'Your own', 'A file on this computer, or a link that starts with https.', {placeholder: '/home/…/cover.jpg', value: form['cover-from'], required: true})}<footer>${shut()}<button class="btn" ?disabled=${!!busy()}>${busy() ? 'groovedex is busy' : 'Use this file'}</button></footer></form>`, $('covers'));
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
  render(html`<header><h2 id="options-title">Import options</h2><p class="muted" id="options-about">For the next import only</p></header><div class="checks">${IMPORT.map(([id, title, about]) => html`<label><input class="input" type="checkbox" id="import-${id}" ?checked=${!!before[id]}><b>${title}</b>${about ? html`<span class="muted">${about}</span>` : nothing}</label>`)}</div>${field('import-lyrics-jobs', 'Songs at the same time, for lyrics', 'The lyrics sites limit requests, so keep it low.', {inputmode: 'numeric', pattern: '[1-9][0-9]?', placeholder: '4', value: before['lyrics-jobs'] ?? ''})}
    <footer>${shut('ghost', 'Cancel')}${button('Keep for the next import', all.length ? 'outline' : 'primary', {'data-yes': true})}${all.length ? button(all.length === 1 ? 'Import 1 album' : `Import all ${all.length}`, 'primary', {'data-yes': true, 'data-import': JSON.stringify(all.flatMap(w => w.folders))}) : nothing}</footer>`, cleared(box));
  box.returnValue = '';
  box.showModal();
  return new Promise(resolve => box.addEventListener('close', () => { if (box.returnValue !== 'yes') setImport(before); resolve(); }, {once: true}));
}

// ---- What groovedex knows
let tagged = null; // The songs of the album in the box of all tags.
export function openTags(id, song) { tagged = answered('album', id)?.songs; if (!tagged?.length) return; cleared($('tags')); drawTags(Math.max(0, tagged.findIndex(s => String(s.id) === song))); $('tags').showModal(); }
export function drawTags(at = 0) {
  const {tags, versions} = tagged[at], cut = v => v.length > 300 ? `${v.slice(0, 300)}…` : v, unread = tags.some(t => t.file === null);
  const name = s => { const n = s.tags.filter(t => t.differs).length; return `${s.number || ''} ${s.title}${n ? ` (${plural(n, 'difference')})` : ''}`.trim(); };
  render(html`<header><h2 id="tags-title">All tags</h2><p class="muted" id="tags-about">What the file says, beside what groovedex knows. Each name can be searched for, such as year:1999.</p></header>
    <div class="field"><label for="tag-song">Song</label><select id="tag-song">${tagged.map((s, i) => html`<option value="${i}" ?selected=${i === at}>${name(s)}</option>`)}</select></div>
    ${versions.length ? html`<section><h3>Other versions in your library</h3><ul>${versions.map(v => html`<li><a class="inline" href="#album/${v.album_id}">${`${v.title}, ${by(v.album, v.artist)}`}</a></li>`)}</ul></section>` : nothing}
    ${unread ? html`<p class="warn">The file cannot be read.</p>` : nothing}<table><thead><tr><th scope="col">Tag</th><th scope="col">In the file</th><th scope="col">In groovedex</th></tr></thead>
    <tbody>${tags.map(t => html`<tr><th scope="row">${t.differs ? `${t.name} ` : t.name}${t.differs ? html`<span class="badge warn" data-variant="outline">Different</span>` : nothing}</th><td>${cut(t.file || '')}</td><td>${cut(t.database)}</td></tr>`)}</tbody></table>
    <footer>${shut('outline')}</footer>`, $('tags'));
}

let group = null; // The album of Discover in the box of its songs.
export async function openSongs(id) {
  const g = disco.groups.find(g => g.id === id), mine = group = {g, artist: disco.artist.name, list: null, error: ''};
  cleared($('songs')); drawSongs(); $('songs').showModal();
  try { mine.list = await call('/api/editions', {album: id}); } catch (error) { mine.error = error.message; }
  if (group === mine) drawSongs();
}
export function drawSongs(at = 0) {
  const {g, artist, list, error} = group, x = list?.[at], total = x?.tracks.reduce((n, t) => n + (t[3] || 0), 0), discs = x?.tracks.at(-1)[0] > 1;
  const edition = o => [[o.media, o.year].filter(Boolean).join(', '), plural(o.tracks.length, 'song'), plural(o.releases, 'release')].join(' · ');
  const body = error ? html`<p class="bad">${error}</p>` : !list ? html`<p class="muted" role="status">Asking MusicBrainz…</p><div class="ghosts" aria-hidden="true">${Array(8).fill(html`<span class="line"></span>`)}</div>` : !x ? html`<p class="muted">MusicBrainz has no list of songs for it.</p>`
    : html`<table class="songs plain">${columns('Number', 'Title', 'Length')}<tbody>${x.tracks.map(([disc, number, title, seconds]) => html`<tr><td>${`${discs ? `${disc}-` : ''}${number}`}</td><td>${title}</td><td>${clock(seconds)}</td></tr>`)}</tbody></table>`;
  const editions = list?.length > 1 ? html`<div class="field"><label for="edition">Edition</label><select id="edition">${list.map((o, i) => html`<option value="${i}" ?selected=${i === at}>${edition(o)}</option>`)}</select></div>` : nothing;
  render(html`<header><h2 id="songs-title">${g.title}</h2><p class="muted" id="songs-about">${[artist, g.date.slice(0, 4), x ? `${plural(x.tracks.length, 'song')}${total ? `, ${runsFor(total)}` : ''}` : ''].filter(Boolean).join(' · ')}</p></header>${editions}${body}
    <footer>${shut()}${button('Copy the search words', 'ghost', {'data-copy': `${artist} ${g.title}`, 'data-said': 'Search words copied'})}${link('Open in MusicBrainz', x ? `https://musicbrainz.org/release/${encodeURIComponent(x.release)}` : `https://musicbrainz.org/release-group/${encodeURIComponent(g.id)}`)}
    ${hasKey() && g.mark !== 'have' && !onItsWay(g.id) ? button(disco.chosen.has(g.id) ? 'Do not select' : 'Select', 'primary', {'data-choose': g.id}) : nothing}</footer>`, $('songs'));
}
