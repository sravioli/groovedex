// The section Inbox: what arrives, and what an import left behind.
import {html, nothing} from './lit.js';
import {ago, albumOf, arrived, awaited, broken, busy, by, cover, day, done, downloads, few, form, front, hurt, importing, importsWaiting, isImport, job, list, moment, names, nowOn, oldSong, options, player, plural, progress, queued, retryOf, rowName, shownDownload, size, songAt, state, stuck, suspects, turn, unfolded} from './state.js';
import {art, ask, button, dots, empty, entry, field, finder, head, hear, icon, item, kept, keyed, labelled, link, menu, note, nothingFits, searchFor, section, tabs, waitNote, waiting} from './parts.js';

export const STEPS = {'': 'Waiting for its turn', lookup: 'Looking for the match', matched: 'Match found', gain: 'Measuring the loudness', cover: 'Getting the cover', files: 'Writing the files', done: 'Imported'};
const SIGNS = {'': 'queued', done: 'done', found: 'done', skip: 'question', unchanged: 'done', failed: 'failed'};
export const ENDS = {done: 'Imported', found: 'Match found', skip: 'Needs your choice after this import', unchanged: 'Nothing new or better to import', failed: 'Not imported, the log says why'};
export const AFTER = {lyrics: 'Getting lyrics for the new songs', check: 'Checking the new songs'};
const coverOf = folder => `/cover?folder=${encodeURIComponent(folder)}`;
const bar = (label, percent, text) => html`<div class="progress" role="progressbar" aria-label="${label}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}" aria-valuetext="${text ?? nothing}"><span style="width:${percent}%"></span></div>`;
const unqueue = request => name => [button('Remove from queue', 'outline', {'data-stop': JSON.stringify(request)}, {name})];

export const importRows = () => [...importing().map(({folder, step}) => {
  const [title, into] = names[folder] || [folder.split('/').pop()], what = (into ? `Goes into ${into} · ` : '') + (ENDS[step] || STEPS[step]), keys = Object.keys(STEPS), percent = step in ENDS ? 100 : Math.round(100 * keys.indexOf(step) / (keys.length - 1));
  return item({key: folder, src: coverOf(folder), title, status: html`${step in SIGNS ? icon(SIGNS[step]) : nothing}${what}`, tone: ['skip', 'failed'].includes(step) ? 'warn' : 'muted',
    actions: () => [step in ENDS && !['done', 'found'].includes(step) ? '' : bar(title, percent, ENDS[step] || STEPS[step])]});
}), ...importsWaiting().map(r => item({src: r.art || '', title: r.title, status: html`${icon('queued')}In the queue`, actions: unqueue(r)}))];

// The searches that run and wait, then the downloads, then the folders that still grow.
export function onTheWay() {
  const now = job.request && !isImport(job.request) ? job.request : null, asked = (request, status, actions) => item({src: request.art || '', title: request.title || 'Download', status, actions});
  return [...(downloads.error ? [] : Object.entries(downloads)).filter(([, d]) => ['active', 'checking'].includes(d.state)).map(([id, d]) => {
    const {title, art} = shownDownload(id, d);
    return item({key: id, src: art, title, status: progress(d), actions: () => [d.state === 'active' ? bar(title, d.percent) : '']});
  }), ...(now ? [asked(now, html`${icon('running')}${`Searching Soulseek${now.tool === 'better' ? ' for a better copy' : ''}`}`, name => [button(job.stopping ? 'Stop at once' : 'Stop', 'outline', {'data-stop': JSON.stringify(now)}, {name})])] : []),
  ...queued().filter(request => !isImport(request)).map(request => asked(request, html`${icon('queued')}In the queue`, unqueue(request))),
  ...state.waiting.filter(w => w.downloading).map(w => item({key: w.path, title: w.name, status: html`Still downloading<br>${w.path}`}))];
}

// What nobody shared. One that slskd has by now is under "On the way" or "Did not arrive".
const lookingRows = fits => state.looking.filter(l => !downloads[l.id] && fits(l.title, l.artist, l.album)).map(l => {
  const of = l.album && albumOf(l.artist, l.album);
  return item({key: l.id, src: l.album ? of ? cover(of) : '' : front(l.id), title: by(l.title, l.artist), status: `${l.album ? `Song of ${l.album} · ` : ''}Last search ${ago(l.last)}`, actions: name => [button('Stop looking', 'ghost', {'data-hide': l.id}, {name}), searchFor(l.search, name),
    ask({tool: l.album ? 'download' : 'repair', [l.album ? 'songs' : 'albums']: [l.id], title: by(l.title, l.artist), art: l.album ? '' : front(l.id)}, 'Look now', 'outline', name)]});
});

export function inboxPage(tab = '') {
  const all = arrived(), coming = onTheWay(), bad = broken(), now = importRows(), halted = stuck().map(r => item({src: r.art || '', title: r.title || 'Task', status: html`${icon('failed')}${r.error}`, actions: unqueue(r), tone: 'warn'}));
  const page = content => html`${head('Inbox', 'New music on its way into your library', tabs('Inbox', [['', '#inbox', 'Now', all.length + coming.length + bad.length + now.length + halted.length], ['replaced', '#inbox/replaced', 'Replaced files', state.replaced.length],
    ...(state.imports.length ? [['automatic', '#inbox/automatic', 'Past imports', state.imports.length]] : []), ['folders', '#inbox/folders', 'Other folders']], tab))}${content}`;
  if (tab === 'automatic') return page(imports());
  if (tab === 'folders') return page(otherFolders());
  if (tab === 'replaced') return page(html`${waitNote()}${replaced()}`);
  const gone = state.sources.filter(s => !s.found).map(s => s.path), settings = (href = '#settings') => name => link('Open Settings', href, 'outline', name);
  const problem = html`${gone.length ? note(gone.length === 1 ? 'A source folder is not there' : `${gone.length} source folders are not there`, `${gone.join(', ')}. Connect the disk, or change the folder in Settings.`, settings()) : nothing}
    ${downloads.error ? note('slskd does not answer', downloads.error, settings('#settings/services')) : nothing}
    ${state.automatic ? html`<p class="muted">${`Automatic import is on. ${state.automatic.last ? `Last look ${ago(state.automatic.last)}. ` : ''}`}<a class="inline" href="#settings">Change in Settings</a></p>` : nothing}`;
  const hidden = [section('Hidden by you', 'Not offered for import. The files are still there.', state.hidden.map(h => item({key: h.folder, src: coverOf(h.folder), title: h.name, status: h.folder.slice(0, -h.name.length - 1), actions: name => [button('Show again', 'outline', {'data-showfolder': h.folder}, {name})]}))),
    section('Downloads that you took off the list', 'groovedex does not look for these', (state.hiddenDownloads || []).map(h => item({key: h.id, src: null, title: by(h.title, h.artist), status: h.id.includes(' / ') ? 'Song' : 'Album', actions: name => [button('Show again', 'outline', {'data-showdownload': h.id}, {name})]})))];
  const refresh = variant => button('Look for new folders', variant, {'data-refresh': true});
  if (!all.length && !coming.length && !bad.length && !now.length && !halted.length && !state.looking.length) return page(html`${problem}${state.sources.length
    ? html`${empty('inbox', 'Everything is imported', 'New downloads and new folders in your source folders show up here.', [refresh('outline'), link('Find an artist', '#discover')])}${hidden}`
    : empty('inbox', 'No source folder', 'Set the folders where your music arrives, and they show up here.', link('Open Settings', '#settings'))}`);
  const words = (form.inbox || '').trim().toLowerCase(), fits = (...values) => values.some(v => (v || '').toLowerCase().includes(words));
  const lists = [...(words ? [] : [section('Did not start', 'They were in the queue when groovedex stopped. It tries them again at its next start', halted), section('Importing', AFTER[job.after] || 'You can close this page, the import goes on', now)]),
    ...toImport(all, bad, fits),
    ...(words ? [] : [section('On the way', 'You can close this page, downloads go on', coming), section('Not found yet', 'Nobody shared these. groovedex looks again every day.', lookingRows(fits)), ...hidden])];
  return page(html`<div class="bar">${finder('inbox', 'Search the Inbox')}<div class="actions">${refresh('ghost')}${optionsButton('outline')}</div></div>${problem}${lists.some(one => one !== nothing) ? lists : nothingFits(form.inbox.trim(), 'inbox')}`);
}

const optionsButton = variant => { const set = Object.values(options('import')).filter(Boolean).length; return button(set ? `Import options (${set})` : 'Import options', variant, {'data-options': true}); };

// The folders that arrived, and the downloads that did not.
function toImport(all, bad, fits) {
  const rows = all.filter(w => fits(w.artist, w.album, w.name, by(w.album, w.artist), ...w.extra)), damaged = rows.filter(hurt), choose = rows.filter(w => w.skipped && !hurt(w)), sure = rows.filter(w => !w.skipped && !hurt(w));
  const itself = sure.length > 0 && sure.every(w => w.auto), many = n => n === 2 ? 'both' : `all ${n}`;
  const status = w => {
    const [artist, ...album] = w.joins.split(' – '), into = album.join(' – '), fake = w.joins && suspects().some(s => s.artist === artist && s.album === into && w.extra.some(t => t.toLowerCase() === s.title.toLowerCase()));
    return [hurt(w) ? `Damaged: ${plural(w.damaged.length, 'song')} (${few(w.damaged)})` : '', fake ? `Replaces the suspect song in ${into}, if this copy is better` : w.joins ? `Adds ${list(w.extra)} to ${into}` : [w.skipped || hurt(w) ? '' : 'New album', w.zip ? 'Zip' : '', plural(w.tracks, 'song'), w.albums > 1 ? `of ${w.albums} albums` : ''].filter(Boolean).join(' · '),
      !w.joins && w.extra.length ? `includes ${list(w.extra)} from another folder` : '', w.holes.length ? `track ${w.holes.join(', ')} missing` : '', hurt(w) ? '' : turn(w)].filter(Boolean).join(' · ');
  };
  const more = (w, name) => { const folders = JSON.stringify(w.folders); return menu(dots, [w.albums > 1 ? entry('Import by the album tags', {'data-bytags': folders}, {name}) : nothing, entry('Remove from the list', {'data-hidefolders': folders}, {name}), html`<hr>`, entry('Delete the files', {'data-trash': folders, 'data-tone': 'danger'}, {name})], {side: 'end-side', name}); };
  const heard = (w, name) => w.zip ? '' : button(player?.key === `folder ${w.folders[0]}` ? 'Stop' : 'Play', 'ghost', {'data-hearfolder': w.folders[0], 'aria-busy': awaited(`folder ${w.folders[0]}`) && 'true'}, {name});
  const row = (w, actions) => item({key: w.folders[0], src: coverOf(w.folders[0]), title: rowName(w), status: html`${status(w)}<br>${w.folders.join(', ')}`, actions: name => [heard(w, name), ...actions(name), more(w, name)]});
  const pick = (w, variant, name) => link('Choose a match', `#match/${encodeURIComponent(w.folders[0])}`, variant, name);
  const take = (some, label, variant, {name, full} = {}) => button(label, variant, {'aria-label': full, 'data-import': JSON.stringify(some.flatMap(w => w.folders))}, {name});
  const artists = Object.entries(Object.groupBy(sure, w => w.artist || 'Unknown artist')).sort(([a], [b]) => a.localeCompare(b));
  const broke = bad.map(([id, d]) => [id, d, shownDownload(id, d)]).filter(([, , shown]) => fits(shown.title));
  return [
    section('Did not arrive', 'The other person went offline or kept you waiting for a day, or the virus check stopped the file', broke.map(([id, d, {title, words, art}]) => item({key: id, src: art, title, status: html`${icon('failed')}${progress(d)}`, tone: 'warn', actions: name => [ask(retryOf([id, d]), 'Try another copy', 'outline', name),
      menu(dots, [entry('Copy the search words', {'data-copy': words, 'data-said': 'Search words copied'}, {name}), entry('Remove from the list', {'data-hide': id, 'data-tone': 'danger'}, {name})], {side: 'end-side', name})]})),
    broke.length > 1 ? button(`Try ${many(broke.length)} again`, 'outline', {'data-retryall': true}) : ''),
    section('Damaged', 'Some songs do not play as they should. Get another copy, or import them as they are', damaged.map(w => row(w, name => [pick(w, 'outline', name), take([w], 'Import anyway', 'outline', {name})]))),
    section('Needs your choice', 'No match was sure enough', choose.map(w => row(w, name => [pick(w, choose.length > 1 ? 'outline' : 'primary', name)]))),
    section('Ready to import', itself ? 'These import by themselves' : 'In your source folders', artists.map(([artist, some]) => keyed(artist, html`${artists.length > 1 ? html`<div class="sub"><b>${artist}</b>${some.length > 1 ? take(some, `Import ${many(some.length)}`, 'ghost', {full: `Import ${many(some.length)} by ${artist}`}) : nothing}</div>` : nothing}
      ${kept(some.map(w => row(w, name => [pick(w, 'outline', name), take([w], w.auto ? 'Import now' : 'Import', w.auto || sure.length > 1 ? 'outline' : 'primary', {name})])))}`)),
    sure.length > 1 ? take(sure, `Import ${many(sure.length)}${itself ? ' now' : ''}`, itself ? 'outline' : 'primary') : '')];
}

const hearOld = (f, r, name) => f.cover ? [] : [hear(oldSong(f, r), name), f.now_id ? button(player?.key === `compare ${f.path}` ? 'Stop comparing' : 'Compare', 'outline',
  {'data-both': JSON.stringify({key: `compare ${f.path}`, songs: [oldSong(f, r), songAt(f.title, r.artist, f.now, `id=${f.now_id}`, nowOn(f, r))]})}, {name}) : ''];
function replaced() {
  const all = state.replaced, count = all.reduce((n, r) => n + r.files.length, 0);
  const actions = (files, what, name, one = false) => { const paths = JSON.stringify(files.map(f => f.path)); return [button(one ? 'Delete' : 'Delete for good', 'ghost', {'data-tone': 'danger', 'data-delete': paths, 'data-what': what}, {off: busy(), name}),
    button(files.length > 1 ? `Restore all ${files.length}` : 'Restore', 'outline', {'data-restore': paths}, {off: busy(), name})]; };
  if (!all.length) return empty('inbox', 'No replaced files', 'When a better copy replaces a song, or you remove an album, the old files show up here.');
  return section('Replaced files', `${plural(all.length, 'album')}, ${size(all.reduce((n, r) => n + r.size, 0))}. Nothing is deleted until you say so.`, all.map(r => {
    const open = unfolded.has(r.folder), of = albumOf(r.artist, r.album), several = r.files.length > 1, name = by(r.album, r.artist);
    return keyed(r.folder, html`<div class="item open">${art(of ? cover(of) : '')}<div class="text"><b>${name}</b><span class="muted">${`${plural(r.files.length, 'old file')} · ${size(r.size)} · ${day(r.when)}`}</span></div>
      <div class="actions">${several ? button(open ? 'Hide songs' : 'Show songs', 'ghost', {'data-unfold': r.folder, 'aria-expanded': String(open)}, {name}) : hearOld(r.files[0], r, name)}${actions(r.files, `${plural(r.files.length, 'old file')} of ${r.album}`, name)}</div>
      ${several && open ? html`<div class="inner">${kept(r.files.map(f => keyed(f.path, html`<div><b>${f.title}</b><span class="muted">${[f.quality, size(f.size)].filter(Boolean).join(' · ')}</span>${hearOld(f, r, by(f.title, r.album))}${actions([f], `the old file of “${f.title}”`, by(f.title, r.album), true)}</div>`)))}</div>` : nothing}</div>`);
  }), count > 1 ? button('Delete all for good', 'ghost', {'data-tone': 'danger', 'data-deleteall': true}, {off: busy()}) : '');
}

function otherFolders() {
  const before = done && section('Imported before', 'Still in your source folders', done.map(folder => {
    const name = folder.split('/').pop();
    return item({src: coverOf(folder), title: name, status: folder.slice(0, -name.length - 1), name: folder, actions: row => [menu(dots, [entry('Delete the files', {'data-trash': JSON.stringify([folder]), 'data-tone': 'danger'}, {name: row})], {side: 'end-side', name: row}), button('Import again', 'outline', {'data-again': folder}, {name: row})]});
  }));
  return html`${section('Import another folder', 'It does not need to be in your source folders', [keyed('folder', html`<form class="tool" data-tool="folder"><div><h3>Folder with music</h3><p class="muted">An album, an artist or more, or one zip or song. Sure matches are imported, the others wait in the Inbox for your choice.</p>${field('folder-path', 'Folder', '', {placeholder: '/home/…', required: true})}</div>
    <div class="actions">${optionsButton('ghost')}<button class="btn" data-variant="outline">${labelled('Import')}</button></div></form>`)])}
    ${!done ? waiting('Reading your source folders…') : done.length ? before : html`<p class="muted">Folders that are imported show up here, as long as they are in your source folders.</p>`}`;
}

function imports() {
  return section('Past imports', 'Newest first. Those that you started here stay until groovedex stops.', state.imports.map(r => {
    const open = r.waiting.map(folder => state.waiting.find(w => w.folders?.includes(folder))).filter(Boolean), n = r.waiting.length;
    const about = [r.here ? '' : 'Automatic', r.failed ? 'Finished with problems' : '', r.added.length ? `${plural(r.added.length, 'album')} added: ${list(r.added)}` : 'Nothing added', n ? `${n} ${open.length ? n === 1 ? 'needs' : 'need' : 'needed'} your choice` : '', r.videos ? `${plural(r.videos, 'video')} left out` : ''].filter(Boolean).join(' · ');
    return item({key: r.when, src: r.failed ? '#alert' : n && open.length ? '#question' : '#done', title: moment(r.when), status: about, tone: r.failed ? 'warn' : 'muted', actions: name => [r.log ? button('Show log', r.failed ? 'outline' : 'ghost', {'data-autolog': r.log}, {name}) : '',
      open.length ? link('Choose a match', open.length === 1 ? `#match/${encodeURIComponent(open[0].folders[0])}` : '#inbox', 'outline', name) : '']});
  }));
}
