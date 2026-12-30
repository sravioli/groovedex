// The section Inbox: what arrives, and what an import left behind.
import {html, nothing} from './lit.js';
import {ago, albumOf, allInWords, arrived, asTyped, broken, busy, by, cover, day, done, downloads, few, fitting, form, fromSource, front, hurt, importing, importsWaiting, isImport, inWords, job, list, moment, names, nowOn, oldSong, options, player, plural, progress, queued, retryOf, rowName, shownDownload, size, songAt, state, stuck, suspects, turn, unfolded} from './state.js';
import {art, ask, begin, button, dots, empty, entry, field, finder, firstOf, head, hear, hearFolderOf, icon, item, kept, keyed, labelled, link, menu, note, nothingFits, rest, searchFor, section, tabs, toLists, waitNote, waiting} from './parts.js';

const STEPS = {'': 'Waiting for its turn', lookup: 'Looking for the match', matched: 'Match found', gain: 'Measuring the loudness', cover: 'Getting the cover', files: 'Writing the files', done: 'Imported'};
const SIGNS = {'': 'queued', done: 'done', found: 'done', skip: 'question', unchanged: 'done', failed: 'failed'};
export const ENDS = {done: 'Imported', found: 'Match found', skip: 'Needs your choice after this import', unchanged: 'Nothing new or better to import', failed: 'Not imported, the log says why'};
export const AFTER = {lyrics: 'Getting lyrics for the new songs', check: 'Checking the new songs'};
const coverOf = folder => `/cover?folder=${encodeURIComponent(folder)}`;
const bar = (label, percent, text) => html`<div class="progress" role="progressbar" aria-label="${label}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}" aria-valuetext="${text ?? nothing}"><span style="width:${percent}%"></span></div>`;
const pathEntry = (folders, name) => entry(html`${icon('copy')}<span>Copy the path<br><span class="muted">${folders.join(', ')}</span></span>`, {'data-copy': folders.join('\n'), 'data-said': 'Path copied'}, {name});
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
const lookingRows = fits => {
  const rows = state.looking.filter(l => !downloads[l.id] && fits(l.title, l.artist, l.album));
  return section('Not found yet', `${plural(rows.length, 'download')}. Nobody shared them. groovedex looks again every day`, begin('looking', rows, l => {
  const of = l.album && albumOf(l.artist, l.album);
  return item({key: l.id, src: l.album ? of ? cover(of) : '' : front(l.id), title: by(l.title, l.artist), status: `${l.album ? `Song of ${l.album} · ` : ''}Last search ${ago(l.last)}`, actions: name => [button('Stop looking', 'ghost', {'data-hide': l.id}, {name}), searchFor(l.search, name),
    ask({tool: l.album ? 'download' : 'repair', [l.album ? 'songs' : 'albums']: [l.id], title: by(l.title, l.artist), art: l.album ? '' : front(l.id)}, 'Look now', 'outline', name)]});
  }));
};

export function inboxPage(tab = '') {
  const all = arrived(), coming = onTheWay(), bad = broken(), now = importRows(), halted = stuck().map(r => item({src: r.art || '', title: r.title || 'Task', status: html`${icon('failed')}${r.error}`, actions: name => [...unqueue(r)(name), button('Try again', 'outline', {'data-startagain': JSON.stringify(r)}, {name})], tone: 'warn'}));
  const page = content => html`${head('Inbox', 'New music on its way into your library', tabs('Inbox', [['', '#inbox', 'Now', all.length + coming.length + bad.length + now.length + halted.length], ['replaced', '#inbox/replaced', 'Replaced files', state.replaced.length],
    ...(state.imports.length || tab === 'automatic' ? [['automatic', '#inbox/automatic', 'Past imports', state.imports.length]] : []), ['folders', '#inbox/folders', 'Other folders']], tab))}${content}`;
  if (tab === 'automatic') return page(imports());
  if (tab === 'folders') return page(otherFolders());
  if (tab === 'replaced') return page(html`${waitNote()}${replaced()}`);
  const gone = state.sources.filter(s => !s.found).map(s => s.path), settings = (href = '#settings') => name => link('Open Settings', href, 'outline', name);
  const problem = html`${gone.length ? note(gone.length === 1 ? 'A source folder is not there' : `${gone.length} source folders are not there`, `${gone.join(', ')}. Connect the disk, or change the folder in Settings.`, settings()) : nothing}
    ${downloads.error ? note('slskd does not answer', downloads.error, settings('#settings/services')) : nothing}
    ${state.automatic ? html`<p class="muted">${`Automatic import is on. ${state.automatic.last ? `Last look ${ago(state.automatic.last)}. ` : ''}`}<a class="inline" href="#settings">Change in Settings</a></p>` : nothing}`;
  const hidden = fits => { const folders = state.hidden.filter(h => fits(h.name)), taken = (state.hiddenDownloads || []).filter(h => fits(h.title, h.artist)); return [section('Hidden by you', `${plural(folders.length, 'folder')}. Not offered for import. The files are still there`, begin('hidden folders', folders, h => item({key: `hidden ${h.folder}`, src: coverOf(h.folder), title: h.name, status: h.folder.slice(0, -h.name.length - 1), actions: name => [button('Show again', 'outline', {'data-showfolder': h.folder}, {name})]}))),
    section('Downloads that you took off the list', `${plural(taken.length, 'download')}. groovedex does not look for these`, begin('hidden downloads', taken, h => item({key: `hidden ${h.id}`, src: null, title: by(h.title, h.artist), status: h.id.includes(' / ') ? 'Song' : 'Album', actions: name => [button('Show again', 'outline', {'data-showdownload': h.id}, {name})]})))]; };
  const refresh = variant => button('Look for new folders', variant, {'data-refresh': true});
  if (!all.length && !coming.length && !bad.length && !now.length && !halted.length && !state.looking.length) return page(html`${problem}${state.sources.length
    ? html`${empty('inbox', 'Everything is imported', 'New downloads and new folders in your source folders show up here.', [refresh('outline'), link('Find an artist', '#discover')])}${hidden(() => true)}`
    : empty('inbox', 'No source folder', 'Set the folders where your music arrives, and they show up here.', link('Open Settings', '#settings'))}`);
  const words = asTyped(form['find-inbox']).trim(), counts = [halted, now, bad].map(rows => rows.length), damaged = all.filter(hurt).length, choose = all.filter(w => w.skipped && !hurt(w)).length;
  const looking = state.looking.filter(l => !downloads[l.id]).length, some = (fits, rows) => rows.filter(row => fits(row.title));
  const lists = fitting(words, fits => { const mine = some(fits, halted), under = some(fits, now), way = some(fits, coming); return [
    section('Did not start', `${plural(mine.length, 'task')}. ${mine.length === 1 ? 'It was' : 'They were'} in the queue when groovedex stopped. The next start tries ${mine.length === 1 ? 'it' : 'them'} again`, mine), section('Importing', `${plural(under.length, 'album')}. ${AFTER[job.after] || 'You can close this page, the import goes on'}`, under),
    ...toImport(all, bad, fits), section('On the way', `${plural(way.length, 'download')}. You can close this page, they go on`, way), lookingRows(fits), ...hidden(fits)]; });
  const ways = words ? nothing : toLists([['Did not start', counts[0]], ['Importing', counts[1]], ['Did not arrive', counts[2]], ['Damaged', damaged], ['Needs your choice', choose], ['Ready to import', all.length - damaged - choose], ['On the way', coming.length], ['Not found yet', looking], ['Hidden by you', state.hidden.length]]);
  return page(html`<div class="bar inbox">${finder('find-inbox', 'Search the Inbox')}<div class="actions">${refresh('ghost')}${optionsButton('outline')}</div>${ways}</div>${problem}${lists.some(one => one !== nothing) ? lists : nothingFits(form['find-inbox'].trim(), 'find-inbox')}`);
}

const optionsButton = variant => { const set = Object.values(options('import')).filter(Boolean).length; return button(set ? `Import options (${set})` : 'Import options', variant, {'data-options': true}); };

// The folders that arrived, and the downloads that did not.
function toImport(all, bad, fits) {
  const rows = all.filter(w => fits(w.artist, w.album, w.name, by(w.album, w.artist), ...w.extra)), damaged = rows.filter(hurt), choose = rows.filter(w => w.skipped && !hurt(w)), sure = rows.filter(w => !w.skipped && !hurt(w));
  const itself = sure.length > 0 && sure.every(w => w.auto), many = n => n === 2 ? 'both' : `all ${n}`;
  const status = w => {
    const [artist, ...album] = w.joins.split(' – '), into = album.join(' – '), fake = w.joins && suspects().some(s => s.artist === artist && s.album === into && w.extra.some(t => t.toLowerCase() === s.title.toLowerCase()));
    return [fake ? `Replaces the suspect song in ${into}, if this copy is better` : w.joins ? `Adds ${list(w.extra)} to ${into}` : [w.skipped || hurt(w) ? '' : 'New album', w.zip ? 'Zip' : '', plural(w.tracks, 'song'), w.albums > 1 ? `of ${w.albums} albums` : ''].filter(Boolean).join(' · '), w.quality ? allInWords(w.quality) : '',
      !w.joins && w.extra.length ? `includes ${list(w.extra)} from another folder` : '', w.holes.length ? `track ${w.holes.join(', ')} missing` : '', hurt(w) ? '' : turn(w)].filter(Boolean).join(' · ');
  };
  const more = (w, name) => { const folders = JSON.stringify(w.folders); return menu(dots, [pathEntry(w.folders, name), html`<hr>`, w.albums > 1 ? entry('Import by the album tags', {'data-bytags': folders}, {name}) : nothing, entry('Remove from the list', {'data-hidefolders': folders}, {name}), html`<hr>`, entry('Delete the files', {'data-trash': folders, 'data-tone': 'danger'}, {name})], {side: 'end-side', name}); };
  const row = (w, actions) => item({key: w.folders[0], src: coverOf(w.folders[0]), title: rowName(w), status: html`${hurt(w) ? html`<span class="warn">${icon('alert')}${`Damaged: ${plural(w.damaged.length, 'song')} (${few(w.damaged)})`}</span><br>` : nothing}${status(w)}<br>${w.folders.map(fromSource).join(', ')}`, actions: name => [hearFolderOf(w, name), ...actions(name), more(w, name)]});
  const pick = (w, variant, name) => link('Choose a match', `#match/${encodeURIComponent(w.folders[0])}`, variant, name);
  const take = (some, label, variant, {name, full} = {}) => button(label, variant, {'aria-label': full, 'data-import': JSON.stringify(some.flatMap(w => w.folders))}, {name});
  // Those with one album come first, in one list: a title above each would only say the name again.
  const artists = Object.entries(Object.groupBy(sure, w => w.artist || 'Unknown artist')).sort(([a], [b]) => a.localeCompare(b)), single = artists.filter(([, some]) => some.length === 1).flatMap(([, some]) => some), several = artists.filter(([, some]) => some.length > 1);
  const first = new Set(firstOf('ready', [...single, ...several.flatMap(([, some]) => some)])), of = some => kept(some.filter(w => first.has(w)).map(w => row(w, name => [pick(w, 'outline', name), take([w], w.auto ? 'Import now' : 'Import', w.auto || sure.length > 1 ? 'outline' : 'primary', {name})])));
  const byArtist = several.length > 1 || single.length > 0, ready = [...(single.length ? [keyed('', of(single))] : []), ...several.filter(([, some]) => some.some(w => first.has(w))).map(([artist, some]) => keyed(artist, html`${byArtist ? html`<div class="sub"><h3>${artist}</h3>${take(some, `Import ${many(some.length)}`, 'ghost', {full: `Import ${many(some.length)} by ${artist}`})}</div>` : nothing}${of(some)}`))];
  const broke = bad.map(([id, d]) => [id, d, shownDownload(id, d)]).filter(([, , shown]) => fits(shown.title));
  return [
    section('Did not arrive', `${plural(broke.length, 'download')}. The other person went offline or kept you waiting for a day, or the virus check stopped the file`, begin('did not arrive', broke, ([id, d, {title, words, art}]) => item({key: id, src: art, title, status: html`${icon('failed')}${progress(d)}`, tone: 'warn', actions: name => [ask(retryOf([id, d]), 'Try another copy', 'outline', name),
      menu(dots, [entry('Copy the search words', {'data-copy': words, 'data-said': 'Search words copied'}, {name}), entry('Remove from the list', {'data-hide': id}, {name})], {side: 'end-side', name})]})),
    broke.length > 1 ? button(`Try ${many(broke.length)} again`, 'outline', {'data-retryall': true}) : ''),
    section('Damaged', `${plural(damaged.length, 'album')}. Some songs do not play as they should. Listen first, or import them as they are`, begin('damaged', damaged, w => row(w, name => [pick(w, 'outline', name), take([w], 'Import anyway', 'outline', {name})]))),
    section('Needs your choice', `${plural(choose.length, 'album')}. No match was sure enough`, begin('needs your choice', choose, w => row(w, name => [pick(w, choose.length > 1 ? 'outline' : 'primary', name)]))),
    section('Ready to import', `${plural(sure.length, 'album')}. ${itself ? 'These import by themselves' : 'In your source folders'}`, sure.length ? [...ready, rest('ready', sure)] : [],
    sure.length > 1 ? take(sure, `Import ${many(sure.length)}${itself ? ' now' : ''}`, itself ? 'outline' : 'primary') : '')];
}

const hearOld = (f, r, name) => f.cover ? [] : [hear(oldSong(f, r), name), f.now_id ? button(player?.key === `compare ${f.path}` ? 'Stop comparing' : 'Compare', 'outline',
  {'data-both': JSON.stringify({key: `compare ${f.path}`, songs: [oldSong(f, r), songAt(f.title, r.artist, f.now, `id=${f.now_id}`, nowOn(f, r))]})}, {name}) : ''];
// What an old file is, and what the library has in its place: so one sees if it may go.
const against = f => [f.quality && inWords(f.quality), f.now ? `now ${inWords(f.now)}` : f.cover ? '' : 'not in your library now'].filter(Boolean).join(', ');
function replaced() {
  const all = state.replaced, count = all.reduce((n, r) => n + r.files.length, 0), words = asTyped(form['find-inbox']).trim();
  const paths = files => JSON.stringify(files.map(f => f.path)), restore = files => ({'data-restore': paths(files)}), giveBack = (files, name) => entry('Restore', restore(files), {alone: true, name});
  const more = (files, what, name, rows = []) => menu(dots, [...rows, entry('Delete for good', {'data-tone': 'danger', 'data-delete': paths(files), 'data-what': what}, {alone: true, name})], {side: 'end-side', name});
  if (!all.length) return empty('inbox', 'No replaced files', 'When a better copy replaces a song, or you remove an album, the old files show up here.');
  const [shown] = fitting(words, fits => [all.filter(r => fits(r.album, r.artist, ...r.files.map(f => f.title)))]);
  return html`<div class="bar">${finder('find-inbox', 'Search the replaced files')}</div>${!shown.length ? nothingFits(form['find-inbox'].trim(), 'find-inbox') : section('Replaced files', `${plural(shown.length, 'album')}, ${size(shown.reduce((n, r) => n + r.size, 0))}. Nothing is deleted until you say so`, begin('replaced', shown, r => {
    const open = unfolded.has(r.folder), of = albumOf(r.artist, r.album), several = r.files.length > 1, name = by(r.album, r.artist);
    return keyed(r.folder, html`<div class="item open">${art(of ? cover(of) : '')}<div class="text"><b>${name}</b><span class="muted">${[plural(r.files.length, 'old file'), several ? '' : against(r.files[0]), size(r.size), day(r.when)].filter(Boolean).join(' · ')}</span></div>
      <div class="actions">${several ? button(open ? 'Hide songs' : 'Show songs', 'outline', {'data-unfold': r.folder, 'aria-expanded': String(open)}, {name}) : hearOld(r.files[0], r, name)}${several ? button(`Restore all ${r.files.length}`, 'outline', restore(r.files), {off: busy(), name}) : nothing}${more(r.files, `${plural(r.files.length, 'old file')} of ${r.album}`, name, several ? [] : [giveBack(r.files, name), html`<hr>`])}</div>
      ${several && open ? html`<div class="inner">${kept(r.files.map(f => { const song = by(f.title, r.album); return keyed(f.path, html`<div><div class="text"><b>${f.title}</b><span class="muted">${[against(f), size(f.size)].filter(Boolean).join(' · ')}</span></div><div class="actions">${hearOld(f, r, song)}${more([f], `the old file of “${f.title}”`, song, [giveBack([f], song), html`<hr>`])}</div></div>`); }))}</div>` : nothing}</div>`);
  }), count > 1 && !words ? button('Delete all for good', 'ghost', {'data-tone': 'danger', 'data-deleteall': true}, {off: busy()}) : '')}`;
}

function otherFolders() {
  const [shown] = fitting(asTyped(form['find-inbox']).trim(), fits => [(done || []).filter(folder => fits(fromSource(folder)))]);
  const before = () => html`<div class="bar">${finder('find-inbox', 'Search the imported folders')}</div>${shown.length ? section('Imported before', `${plural(shown.length, 'folder')}. Still in your source folders`, begin('imported before', shown, folder => {
    const name = folder.split('/').pop();
    return item({src: coverOf(folder), title: name, status: fromSource(folder).slice(0, -name.length - 1), name: folder, actions: row => [button('Import again', 'outline', {'data-again': folder}, {name: row}), menu(dots, [pathEntry([folder], row), html`<hr>`, entry('Delete the files', {'data-trash': JSON.stringify([folder]), 'data-tone': 'danger'}, {name: row})], {side: 'end-side', name: row})]});
  })) : nothingFits(form['find-inbox'].trim(), 'find-inbox')}`;
  return html`${section('Import another folder', 'It does not need to be in your source folders', [keyed('folder', html`<form class="tool" data-tool="folder"><div><h3>Folder with music</h3><p class="muted">An album, an artist or more, or one zip or song. Sure matches are imported, the others wait in the Inbox for your choice.</p>${field('folder-path', 'Folder', '', {placeholder: '/home/…', required: true})}</div>
    <div class="actions">${optionsButton('ghost')}<button class="btn" data-variant="outline">${labelled('Import')}</button></div></form>`)])}
    ${!done ? waiting('Reading your source folders…') : done.length ? before() : html`<p class="muted">Folders that are imported show up here, as long as they are in your source folders.</p>`}`;
}

function imports() {
  if (!state.imports.length) return empty('inbox', 'No past imports', 'Each import shows up here with what it added.', link('Import another folder', '#inbox/folders'));
  return section('Past imports', `${plural(state.imports.length, 'import')}. Newest first. Those that you started here stay until groovedex stops`, state.imports.map(r => {
    const open = r.waiting.map(folder => state.waiting.find(w => w.folders?.includes(folder))).filter(Boolean), n = r.waiting.length;
    const about = [r.here ? '' : 'Automatic', r.added.length ? `${plural(r.added.length, 'album')} added: ${few(r.added)}` : 'Nothing added', n ? `${n} ${open.length ? n === 1 ? 'needs' : 'need' : 'needed'} your choice` : '', r.videos ? `${plural(r.videos, 'video')} left out` : ''].filter(Boolean).join(' · ');
    return item({key: r.when, src: r.failed ? '#alert' : n && open.length ? '#question' : '#done', title: moment(r.when), status: html`${r.failed ? html`<span class="warn">Finished with problems</span> · ` : nothing}${about}`, actions: name => [r.log ? button('Show log', 'outline', {'data-autolog': r.log}, {name}) : '',
      open.length ? link('Choose a match', open.length === 1 ? `#match/${encodeURIComponent(open[0].folders[0])}` : '#inbox', 'outline', name) : '']});
  }));
}
