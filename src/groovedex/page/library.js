// The section Library: the albums, and the tabs beside them. The page of an album is in album.js.
import {guard, html, live, nothing} from './lit.js';
import {KINDS, answered, answers, arrived, asTyped, busy, by, clock, closeTo, country, cover, coversAt, downloads, few, fieldSearch, fitting, form, hasKey, inWords, job, kindsOf, lacks, list, lost, low, missing, nameOf, pictures, player, plural, progress, runsFor, size, songAt, songName, songsIn, state, suspectSong, suspects, ticks, titles, under, unfolded, upper, why} from './state.js';
import {art, ask, back, begin, betterOf, button, choice, closeOnes, columns, copyOf, empty, field, files, findMissing, finder, firstOf, head, hear, icon, isAlbumList, item, kept, keyed, lastOf, link, menu, noKey, note, nothingFits, ofLibrary, rare, rest, result, searchFor, section, songsOf, spectrum, tabs, toLists, tool, waitNote, waiting, warning} from './parts.js';
import {hearFrom} from './album.js';

const MAINTENANCE = ['library/maintenance', 'Maintenance'];

// The albums that this draw laid out and the songs after them, or null. They have a place of their own on the page: see `draw`.
let laidOut = null;
export function takeAlbums() { const now = laidOut; laidOut = null; return now; }
export function libraryPage(tab = '') {
  if (tab === 'duplicates') return duplicates();
  if (tab === 'checked') return checkedLibrary();
  if (tab === 'compared') return compared();
  if (tab === 'numbers') return numbers();
  // Title and tabs are at the same place on each tab. What stays in view while one scrolls is in `bar`.
  const page = (content, bar = nothing, side = nothing) => html`${head('Library', '', side, 'library')}${noLibrary()}${libraryTabs(tab)}${bar === nothing ? nothing : html`<div class="bar stays">${bar}</div>`}${content}`, arrivals = arrived().length;
  if (tab === 'maintenance') return page(html`${waitNote()}${maintenance()}`);
  if (!state.albums.length && tab !== 'left') return html`${head('Library')}${empty('library', 'Your library is empty', `Import the albums you have downloaded and they show up here.${arrivals ? ` ${arrivals} ${arrivals === 1 ? 'is' : 'are'} waiting in the Inbox.` : ''}`,
    [link('Open Inbox', '#inbox', 'primary'), link('Open Settings', '#settings'), link('Restore a backup', '#library/maintenance')])}`;
  if (tab === 'attention') return page(attention(), html`${finder('find', 'Search albums and songs')}${(form.find || '').trim() ? nothing : toLists([['Suspect', suspects().length], ['Missing', missing().length], ['Hidden', state.suspects.filter(s => s.ok).length]])}`);
  if (tab === 'better') return page(better(), finder('find', 'Search albums'));
  if (tab === 'left' && state.left) return page(left());
  return albums(tab, page);
}

const noLibrary = () => state.found || !state.albums.length ? nothing : note('The library folder is not there', `${state.library}. Connect the disk, or change the folder in Settings.`, name => link('Open Settings', '#settings', 'outline', name));
const libraryTabs = now => tabs('Which albums', [
  ['', '#library', 'All', state.albums.length], ['attention', '#library/attention', 'Needs attention', suspects().length + missing().length], ['better', '#library/better', 'Could be better', low().length],
  ['24-bit', '#library/24-bit', '24-bit', state.albums.filter(a => !under(a)).length], ['vinyl', '#library/vinyl', 'Vinyl rips', state.albums.filter(a => a.vinyl).length],
  ...(state.left ? [['left', '#library/left', 'Left to rebuild', state.oldKnown ? state.left.filter(a => !a.done).length : undefined]] : []), ['maintenance', '#library/maintenance', 'Maintenance']], now);

// ---- The albums
const GROUPS = {
  artist: ['Group by artist', a => a.artist || 'Unknown artist'], decade: ['Group by decade', a => a.year ? `${Math.floor(a.year / 10)}0s` : 'Unknown year'],
  genre: ['Group by genre', a => upper(a.genres[0] || 'No genre')], broad: ['Group by broad genre', a => a.broad || 'No genre'], quality: ['Group by quality', a => a.quality], country: ['Group by country', a => a.country ? country(a.country) : 'Unknown country'], stars: ['Most stars first', () => ''], plays: ['Most played first', () => ''], newest: ['Newest first', () => ''], none: ['Not grouped', () => '']};
const EXAMPLES = [['year:1990..1999', 'Of the nineties'], ['bitdepth:24', '24-bit songs'], ['genres:metal', 'A genre'], ['composers:bach', 'A composer'], ['rating:4..', 'Four stars or more'], ['plays:10.. plays-', 'Songs that you play often'], ['added:-30d..', 'New in the last 30 days'], ['live -artist:muse', 'A word, but not this artist'], ['format:MP3 year-', 'MP3 songs, the newest first']];
const helpToSearch = () => menu(html`${icon('question')}<span class="sr-only">How to search by field</span>`, EXAMPLES.map(([words, about]) => html`<button type="button" data-search="${words}"><b>${words}</b> <br><span class="muted">${about}</span></button>`), {side: 'end-side', arrow: false});
const meantBy = (words, {wrong, meant}) => meant ? words.replace(new RegExp(`(^|[\\s,^-])${wrong.replace(/[^\w]/g, '\\$&')}(?=[:+-])`, 'g'), `$1${meant}`) : '';
// The search as a smart playlist.
const saveRule = () => html`<details class="more" data-fold="rule" ?open=${live(unfolded.has('rule'))}><summary>Save as playlist</summary>${tool('rule', 'A playlist that follows this search', 'New songs that fit join it by themselves, on the phone too. To end that, delete its file from the library folder.', [], 'Save', field('rule-name', 'Name', '', {required: true}))}</details>`;
const starsOf = a => { const all = a.songs.filter(s => s.rating); return all.length ? all.reduce((n, s) => n + s.rating, 0) / all.length : 0; };
// On a cover, for the pointer: the keyboard has "Play" on the album, and half as many stops here.
const hearCover = (a, on = player?.key === `album ${a.id}`) => html`<button type="button" class="btn play" data-size="icon" data-playalbum="${a.id}" tabindex="-1" ?data-on=${on} aria-label="${`${on ? 'Stop' : 'Play'}: ${by(a.album, a.artist)}`}">${icon(on ? 'stop' : 'play')}</button>`;

// What the search looks through, a line for each: made once for an album, as a key press asks for all of them.
const texts = new WeakMap();
const textOf = a => { if (!texts.has(a)) texts.set(a, asTyped([`${a.artist} ${a.album}`, ...a.genres, ...a.songs.flatMap(s => [s.title, s.artist])].join(' \n'))); return texts.get(a); };
// What the search and the filters leave: the albums, and what groovedex answered to a search with a field. Until it answers, `fit` is the answer before.
export function found(tab = '') {
  const words = asTyped(form.find).trim(), fields = fieldSearch(), now = fields && answered('search', fields), last = fields && !now && answers.search?.last, fit = now || (last?.songs?.length ? last : null), fitting = new Set(fit?.albums);
  const all = state.albums.filter(a => (tab !== '24-bit' || !under(a)) && (tab !== 'vinyl' || a.vinyl) && (!form.kind || a.types.includes(form.kind)));
  let shown = fields ? all.filter(a => fitting.has(a.id)) : words ? all.filter(a => textOf(a).includes(words)) : all, near = false;
  if (words && !fields && !shown.length) { const close = closeTo(words, all.map(textOf)); shown = all.filter((_, at) => close.has(at)); near = shown.length > 0; }
  return {words, fields, now, fit, shown, near};
}

function albums(tab, page) {
  const {words, fields, now, fit, shown, near} = found(tab), group = form.group in GROUPS ? form.group : 'artist', kinds = Object.keys(KINDS).filter(kind => state.albums.some(a => a.types.includes(kind)));
  if (group === 'stars') shown.sort((a, b) => starsOf(b) - starsOf(a));
  if (group === 'plays') shown.sort((a, b) => (b.plays || 0) - (a.plays || 0));
  if (group === 'newest') shown.sort((a, b) => b.added - a.added);
  const side = html`<div class="actions brief">${button(player?.key === 'shuffle' ? 'Stop' : 'Shuffle', 'outline', {'data-shuffle': true})}${link('Numbers', '#library/numbers')}</div>`;
  const many = fields && !now ? 'Searching…' : words && !fit?.error ? `${shown.length} of ${plural(state.albums.length, 'album')}` : '';
  const bar = html`${finder('find', 'Search albums, songs or genres')}${helpToSearch()}<p class="muted">${many}</p>${kinds.length ? picker('kind', 'filter', 'Kind of album', html`<option value="">All kinds</option>${kinds.map(kind => html`<option value="${kind}">${KINDS[kind][1]}</option>`)}`, form.kind) : nothing}${picker('group', 'order', 'Group the albums', Object.entries(GROUPS).map(([id, [name]]) => html`<option value="${id}">${name}</option>`), group !== 'artist')}`;
  const meant = fit?.meant && meantBy(fields, fit);
  laidOut = fields && !fit || fit?.error ? {} : {shown, group, main: !tab && !form.kind && !words, key: JSON.stringify([tab, group, form.kind || '', words]), news: [state, player?.key, coversAt, lost.size, Object.keys(pictures).length], songs: fields ? songsThatFit(fit.songs, shown) : nothing};
  return page(html`${fields && !fit ? waiting('Searching…') : fit?.error ? html`<p class="bad" role="status">${icon('alert')}${fit.error}</p>${meant ? html`<div class="actions">${button(`Search for ${meant}`, 'outline', {'data-search': meant})}</div>` : nothing}`
      : html`${near ? html`<p class="muted">${closeOnes(form.find.trim())}</p>` : nothing}${fields && fit.songs.length ? html`${saveRule()}${waitNote()}` : nothing}${words && !fields && shown.length ? songsNamed(words, shown, near) : nothing}${shown.length ? nothing : fields ? empty('search', `Nothing fits “${fields}”`, '', button('Clear the search', 'outline', {'data-clear': 'find'})) : words ? nothingFits(form.find.trim(), 'find') : noneHere(tab)}`}`, bar, side);
}
// A list to choose from. In a narrow window only its icon shows, with a mark if it is `set`.
const picker = (id, sign, label, choices, set) => html`<div class="picker" ?data-set=${!!set}>${icon(sign)}<select class="select" id="${id}" aria-label="${label}">${choices}</select></div>`;
// A tab or a kind without albums: why, and the way on.
function noneHere(tab) {
  if (form.kind) return empty('library', `No ${KINDS[form.kind][1].toLowerCase()} here`, 'This list shows only one kind of album.', button('Show all kinds', 'outline', {'data-clear': 'kind'}));
  const all = link('Show all albums', '#library');
  return tab === 'vinyl' ? empty('library', 'No vinyl rips', 'groovedex knows a rip by the word “vinyl” in the name of its folder or in its tags, when it imports it.', all)
    : empty('library', 'No album in 24-bit', 'Here are the albums with all their songs in 24-bit.', [link('See what could be better', '#library/better'), all]);
}

const byName = new Intl.Collator(undefined, {numeric: true});
export const sorted = ({shown, group}) => Object.entries(Object.groupBy(shown, GROUPS[group][1])).sort(([a], [b]) => byName.compare(a, b));
// The groups of a list of albums. `there`: the albums of each group that are drawn already, see grid.js. A group without news is skipped.
export function cards({groups, group, news}, there = new Map(groups)) {
  let holes; // Worked out only if a group is drawn.
  const missingOf = a => (holes ??= new Map(missing().map(row => [row.of, lacks(row)]))).get(a);
  const faces = group === 'artist' && state.settings.values.artist_pictures === 'yes';
  const card = a => keyed(a.id, html`<div class="tile" data-moves="#album/${a.id}"><a class="album" href="#album/${a.id}">${art(cover(a))}<span><b>${a.album}</b><span class="muted">${[group === 'artist' ? '' : a.artist, a.year || '', (a.quality.split(', ').length > 2 ? 'Mixed quality' : a.quality) + (a.vinyl ? ' vinyl rip' : ''), ...kindsOf(a)].filter(Boolean).join(' · ')}</span>
    ${a.fakes ? html`<span class="warn">${icon('alert')}${plural(a.fakes, 'suspect song')}</span>` : nothing}${missingOf(a) ? html`<span class="warn">${icon('missing')}${plural(missingOf(a), 'missing song')}</span>` : nothing}</span></a>${a.songs.length ? hearCover(a) : nothing}</div>`);
  return kept(groups.filter(([name]) => there.has(name)).map(([name, all]) => keyed(name, guard([groups, there.get(name).length, ...news], () => { const face = faces && pictures[all[0].artistId]; return html`<section class="group ${all.length > 100 ? 'long' : ''}">${name ? html`<div class="title" data-moves="${name}">${faces ? art(face, 'person') : nothing}<h2>${name}</h2><span class="muted">${plural(all.length, 'album')}</span></div>` : nothing}<div class="covers">${
    kept(there.get(name).map(card))}</div></section>`; }))));
}

// The songs with these words in their title, before the albums that they are on: the first few, as the albums matter more.
function songsNamed(words, shown, near) {
  const FEW = 3, id = `songs named ${words}`, all = [];
  if (words.length < 2) return nothing;
  for (const a of shown) { const lines = textOf(a).split('\n'), first = 1 + a.genres.length; a.songs.forEach((s, i) => { const title = lines[first + 2 * i]; if (near || title.includes(words)) all.push({a, s, i, title}); }); }
  const close = near && closeTo(words, all.map(one => one.title)), rows = near ? all.filter((_, at) => close.has(at)) : all;
  return rows.length ? songTable(id, rows.map(({a, s, i}) => ({a, s, i, song: songsIn(a)[i]})), FEW) : nothing;
}
function songsThatFit(ids, albums) {
  const places = new Map(albums.flatMap(a => { const songs = songsIn(a); return a.songs.map((s, i) => [s.id, {a, s, i, song: songs[i]}]); })), rows = ids.filter(id => places.has(id)).map(id => places.get(id));
  return rows.length ? songTable('songs that fit', rows) : nothing;
}
function songTable(id, rows, first) {
  return html`<section class="section"><div class="title"><h2>Songs</h2><span class="muted">${plural(rows.length, 'song')}</span></div><div class="fit"><table class="songs heard">${columns('Play', 'Title', 'Album', 'Quality', 'Length')}<tbody>${kept(firstOf(id, rows, first).map(({a, s, i, song}) => keyed(s.id,
    html`<tr><td>${hearFrom(a, {...song, title: songName({title: s.title, album: a.album})}, i, s.number || '')}</td><td>${s.title} <span class="muted">${s.artist || a.artist}</span><span class="under"><a class="inline" href="#album/${a.id}">${a.album}</a>${s.quality}</span></td><td><a class="inline" href="#album/${a.id}">${a.album}</a></td><td>${s.quality}</td><td>${clock(s.seconds)}</td></tr>`)))}</tbody></table></div>${rest(id, rows, first)}</section>`;
}

// ---- What needs a look
const pageOf = id => id ? `#album/${id}` : '';
const hiddenByYou = (rows, noun) => section('Hidden by you', `${plural(rows.length, noun)}. groovedex no longer reports these`, rows);
function attention() {
  const words = asTyped(form.find).trim(), get = hasKey();
  const [fakes, rows] = fitting(words, fits => [suspects().filter(s => fits(s.title, s.artist, s.album)), missing().filter(row => fits(row.artist, row.album, ...row.songs.map(s => s.title)))]);
  const main = all => all.length > 1 ? 'outline' : 'primary', wanted = rows.flatMap(row => row.songs), some = fakes.length || rows.length;
  const hidden = () => hiddenByYou(state.suspects.filter(s => s.ok).map(s => item({key: s.path, src: `/cover?id=${s.album_id}`, title: by(s.title, s.artist), status: 'You said that the sound is fine', name: songName(s), actions: name => [hear(suspectSong(s), name), spectrum(s, name), button('Show again', 'outline', {'data-notok': s.path}, {name})]})), 'song');
  const look = () => state.looked ? nothing : note('Nobody has looked for missing songs yet', 'Until then, only gaps in the track numbers show that a song is missing.', findMissing);
  if (words && !some) return nothingFits(form.find.trim(), 'find');
  if (!some) return html`${look()}${empty('check', 'Nothing needs attention', 'No song is missing or suspect, as far as groovedex can tell.', button('Check the library again', 'outline', {'data-check': true}, {off: busy()}))}${waitNote()}${hidden()}`;
  return html`${noKey()}${look()}
    ${section('Suspect songs', `${plural(fakes.length, 'song')}. The sound does not match the quality of the file`, begin('suspect songs', fakes, s => item({key: s.id, src: `/cover?id=${s.album_id}`, title: s.title, name: songName(s), href: pageOf(s.album_id),
      status: downloads[s.id] ? progress(downloads[s.id]) : html`${`${by(s.album, s.artist)} · ${s.quality}`} <span class="warn">${icon('alert')}${upper(why(s))}</span>`,
      actions: name => [button('It’s fine', 'ghost', {'data-ok': s.path}, {name}), hear(suspectSong(s), name), spectrum(s, name), searchFor(s.search, name), get ? copyOf(s, main(fakes), name) : '']})), get && !words && fakes.length > 1 ? ask({tool: 'download', suspects: true, title: 'Copies of all suspect songs', art: ''}, `Get copies of all ${fakes.length}`, 'primary', '', fakes.length) : '')}
    ${section('Missing songs', `${plural(rows.length, 'album')}. On the release, but not in your library`, begin('missing songs', rows, row => item({key: by(row.album, row.artist), src: row.of ? cover(row.of) : '', title: by(row.album, row.artist), status: titles(row), href: pageOf(row.of?.id), actions: name => [searchFor(row.search, name), get && row.songs.length ? songsOf(row, main(wanted), name) : '']})),
      [get && !words && wanted.length > 1 ? ask({tool: 'download', songs: [], title: 'All missing songs', art: ''}, `Download all ${wanted.length} songs`, 'primary', '', wanted.length) : '', state.looked && rows.some(row => !row.songs.length) ? findMissing() : ''])}${hidden()}`;
}
// Albums under 24-bit are no fault: a CD has no more. So they have a list of their own.
function better() {
  const words = asTyped(form.find).trim(), [poor] = fitting(words, fits => [low().filter(a => fits(a.artist, a.album))]);
  const mixed = a => { const kinds = a.quality.split(', '), worse = kinds.filter(q => (parseInt(q) || 0) < 24), rest = kinds.filter(q => !worse.includes(q)); return rest.length ? `Some songs are ${list(worse.map(inWords))}, the others ${list(rest.map(inWords))}` : kinds.map(inWords).join(' and '); };
  const hidden = () => hiddenByYou(state.albums.filter(a => under(a) && state.noHires.includes(nameOf(a))).map(a => item({key: `hidden ${a.id}`, src: cover(a), title: by(a.album, a.artist), status: 'You said that it does not exist in 24-bit, here or with “groovedex hi-res” in the terminal', actions: name => [button('Show again', 'outline', {'data-hires': nameOf(a)}, {name})]})), 'album');
  if (words && !poor.length) return nothingFits(form.find.trim(), 'find');
  if (!poor.length) return html`${empty('check', 'Nothing could be better', 'Every album is in 24-bit, or you said that it does not exist so.', link('Show all albums', '#library'))}${hidden()}`;
  return html`${noKey()}${section('Under 24-bit', `${plural(poor.length, 'album')}. This is the quality of a CD or less. A better version may exist`, begin('under 24-bit', poor, a => item({key: a.id, src: cover(a), title: by(a.album, a.artist), status: mixed(a), href: pageOf(a.id), actions: name => [button('No better version exists', 'outline', {'data-nohires': nameOf(a)}, {name}), searchFor(a.search, name, 'Buy in 24-bit'), hasKey() ? betterOf(a, 'outline', name) : '']})))}${hidden()}`;
}

function left() {
  if (!state.oldKnown) return empty('alert', 'Nothing is known about the old library', `groovedex has no records of ${state.old}. Only a library that groovedex made has them. Check the folder in Settings.`, link('Open Settings', '#settings'));
  const rows = state.left.filter(a => !a.done);
  return rows.length ? section('Left to rebuild', `${plural(rows.length, 'album')}. In your old library, but not in this one yet`, rows.map(a => item({title: by(a.album, a.artist), status: `${plural(a.tracks, 'song')} in the old library`, actions: name => [searchFor(a.search, name), button('Find in Discover', 'outline', {'data-find': a.artist}, {name})]})))
    : empty('check', 'Everything is rebuilt', 'This library has every album of the old one.');
}

export const ticked = row => ticks.get(row.folder) ?? !row.reasons.length;
function duplicates() {
  const rows = state.duplicates, chosen = (rows || []).filter(ticked), looking = job.running && job.title === 'dedupe', open = () => link('Open Maintenance', '#library/maintenance');
  const page = content => html`${back('#library/maintenance', 'Maintenance')}${head('Duplicate albums', 'All songs of these albums are also in a larger album', rows?.length && !looking ? button(chosen.length ? `Remove ${plural(chosen.length, 'album')}` : 'Choose albums to remove', 'primary', {'data-dedupe': true}, {off: !chosen.length || busy()}) : '')}${content}`;
  if (looking) return page(html`<p class="muted" role="status">Comparing the albums. This can take some minutes.</p>`);
  if (!rows) return page(empty('double', 'Not looked for yet', '“Find duplicate albums” in Maintenance fills this list.', open()));
  if (!rows.length) return page(empty('check', 'No duplicate albums', 'No album has all its songs in a larger album.', open()));
  return page(html`${waitNote()}<div class="section">${kept(rows.map(row => {
    const id = `dup ${row.folder}`, open = unfolded.has(id), name = by(row.album, row.artist);
    const line = [row.year || '', plural(row.tracks, 'song'), row.lost.length ? `in place of it: ${row.kept.album}, ${plural(row.kept.tracks, 'song')}` : `all are also in ${row.kept.album}, ${plural(row.kept.tracks, 'song')}`].filter(Boolean).join(' · ');
    return keyed(row.folder, html`<div class="pick"><label class="hit"><input class="input" type="checkbox" data-tick="${row.folder}" aria-label="Remove ${name}" .checked=${live(ticked(row))}></label><div class="item open">${art(cover(row))}<div class="text"><b>${name}</b><span class="muted">${line}</span>
      ${row.reasons.length ? warning(upper(row.reasons.join('; '))) : nothing}${row.lost.length ? warning(`You would lose: ${list(row.lost)}`) : nothing}</div><div class="actions">${button(open ? 'Hide songs' : 'Compare songs', 'outline', {'data-unfold': id, 'aria-expanded': String(open)}, {name})}</div>${open ? html`<div class="inner">${row.songs.map(s => html`<div><b>${s.title}</b><span class="${s.kept ? 'muted' : 'warn'}">${s.kept ? `${s.quality} here, ${s.kept} there` : `${s.quality}, only here`}</span></div>`)}</div>` : nothing}</div></div>`);
  }))}</div><p class="muted">Removed files go to the Inbox, under Replaced files. You can restore them from there.</p>`);
}

// ---- The results of a task
// By the kinds of check.py. Those without a text are under "Needs attention".
const toolCard = (id, name) => html`<a class="inline" href="#library/maintenance" data-card="${id}">${name}</a>`;
const WARNINGS = {
  'no MusicBrainz match (imported as-is)': ['No match', 'Imported with the tags of the files. “Wrong match?” on the album finds its release.'],
  'cover under 1000 px': ['Small cover', html`The picture is less than 1000 pixels wide or high. ${toolCard('covers', 'Find covers')} looks for a larger one`], 'no synced lyrics': ['No lyrics that follow the song', html`${toolCard('lyrics', 'Get lyrics')} looks for them`],
  'probably upsampled, or made from a lossy file': null, 'albums missing tracks': null,
  'albums sharing tracks with another album of the same artist': ['Songs that are on two albums', html`${toolCard('dedupe', 'Find duplicate albums')} lists the albums that you can remove`],
  'albums holding the same track more than once': ['The same song more than once', 'In the same version, on one album'], 'albums with live tracks': ['Live songs', ''],
  'sound changed without groovedex': ['The sound has changed', 'Another program changed these files, or they are damaged. Listen to them'],
  'leftover files': ['Leftover files', html`They belong to no album. ${toolCard('clean', 'Clean up leftover files')} moves them to the trash`]};
const counted = (n, noun, about) => about ? html`${`${plural(n, noun)}. `}${about}` : plural(n, noun);
function checkedLibrary() {
  return result('check', 'Check of the library', MAINTENANCE, 'Checking the library. This can take some minutes.', '“Check the library” in Maintenance fills this list.', r => `${plural(r.checked, 'song')} checked`, r => {
    const folders = new Map(state.albums.map(a => [a.folder, a])), names = new Map(state.albums.map(a => [`${a.artist} - ${a.album}`, a])), open = a => name => [a ? link('Open album', `#album/${a.id}`, 'outline', name) : ''];
    // A warning about an album is "NAME: what", one about a song has its file. Those become a row for each album.
    const ofAlbum = ({text}) => { const at = [...text.matchAll(/: /g)].map(m => m.index).find(at => names.has(text.slice(0, at))), a = names.get(text.slice(0, at)); return a ? item({key: text, src: cover(a), title: by(a.album, a.artist), status: upper(text.slice(at + 2).split(', `groovedex')[0]), actions: open(a)}) : item({title: text}); };
    const ofSongs = rows => Object.entries(Object.groupBy(rows, w => w.path.split('/').slice(0, -1).join('/'))).map(([folder, songs]) => {
      const a = folders.get(`${state.library}/${folder}`), title = path => rows[0].kind === 'leftover files' ? path.split('/').pop() : path.split('/').pop().replace(/\.\w{2,4}$/, '').replace(/^[\d-]+ - /, ''), sizes = [...new Set(songs.map(w => w.text).filter(Boolean))];
      return item({key: folder, src: a ? cover(a) : '', title: a ? by(a.album, a.artist) : folder || 'Library folder', status: [a && songs.length === a.songs.length && rows[0].kind !== 'leftover files' ? 'All songs' : few(songs.map(w => title(w.path))), few(sizes).replace(/(\d)x(\d)/g, '$1 × $2')].filter(Boolean).join(' · '), actions: open(a)}); });
    const ofChanged = rows => begin('changed songs', rows, ({path}) => { const [name, ...folder] = path.split('/').reverse(), a = folders.get(`${state.library}/${folder.reverse().join('/')}`), song = name.replace(/\.\w{2,4}$/, '').replace(/^[\d-]+ - /, '');
      return item({key: path, src: a ? cover(a) : '#note', title: song, status: a ? by(a.album, a.artist) : folder.join('/'), actions: row => [button('It’s fine', 'ghost', {'data-sound': path}, {name: row}), hear(songAt(song, a?.artist || '', '', `song=${encodeURIComponent(path)}`, {id: a?.id, name: a?.album || folder.join('/')}), row)], name: path, href: a ? `#album/${a.id}` : ''}); });
    const kinds = Object.entries(Object.groupBy(r.warnings, w => w.kind)).filter(([kind]) => WARNINGS[kind] !== null);
    const {word = 0, line = 0, plain = 0, none = 0} = r.lyrics, other = r.warnings.some(w => WARNINGS[w.kind] === null);
    return html`<p class="muted">${`Lyrics: ${word} word by word, ${line} line by line, ${plain} without times, ${none} without lyrics.${other ? ' Suspect and missing songs are under ' : ''}`}${other ? html`<a class="inline" href="#library/attention">Needs attention</a>.` : nothing}</p>
      ${kinds.length ? kept(kinds.map(([kind, rows]) => { const [title, about] = WARNINGS[kind] || [upper(kind), '']; const changed = kind === 'sound changed without groovedex', shown = rows[0].path === null ? rows.map(ofAlbum) : changed ? ofChanged(rows) : ofSongs(rows); return keyed(kind, section(title, counted(changed ? rows.length : shown.length, changed ? 'song' : kind === 'leftover files' ? 'folder' : 'album', about), shown)); }))
        : empty('check', 'Nothing to improve', 'Every song has its match, a large cover and lyrics that follow it.')}`;
  });
}
function compared() {
  return result('diff', 'Comparison', MAINTENANCE, 'Reading the tags of both folders. This can take some minutes.', '“Compare with another folder” in Maintenance fills this list.', r => `With ${r.other}`, r => {
    const row = (a, status) => item({src: null, title: a.name, status}), album = a => row(a, `${plural(a.tracks, 'song')} · ${a.quality}`), better = best => r.better.filter(a => a.best === best).map(a => row(a, `${a.first} here, ${a.second} there`));
    const lacks = (where, songs) => songs.length ? `Only ${where}: ${few(songs)}` : '';
    if (![r.only_second, r.only_first, r.missing, r.better].some(rows => rows.length)) return empty('check', 'No difference', 'Both have the same albums, with the same songs in the same quality.');
    return html`${section('Only in the other folder', plural(r.only_second.length, 'album'), r.only_second.map(album))}${section('Only in your library', plural(r.only_first.length, 'album'), r.only_first.map(album))}
      ${section('Not the same songs', `${plural(r.missing.length, 'album')}. Both have ${r.missing.length === 1 ? 'it' : 'them'}`, r.missing.map(a => row(a, [lacks('on the other side', a.first), lacks('in your library', a.second)].filter(Boolean).join(' · '))))}
      ${section('Better in the other folder', plural(better('second').length, 'album'), better('second'))}${section('Better in your library', plural(better('first').length, 'album'), better('first'))}`;
  });
}
function numbers() {
  const words = fieldSearch(), r = answered('stats', words);
  const page = content => html`${back('#library', 'Library')}${head('Numbers', words ? `Songs that fit “${words}”` : 'Your whole library', button('Save the list of albums', 'outline', {'data-savelist': true}, {off: busy()}))}${waitNote()}${content}`;
  if (!r) return page(waiting('Counting…'));
  if (r.error) return page(html`<p class="bad" role="status">${icon('alert')}${r.error}</p>`);
  const names = {decade: v => v || 'Unknown year', format: v => v || 'Unknown format', genre: v => upper(v || 'No genre'), 'broad genre': v => v || 'No genre', country: v => v ? country(v) : 'Unknown country'};
  return page(html`<div class="panel"><dl class="facts">${[['Songs', r.songs], ['Length', runsFor(r.seconds)], ['Size', size(r.bytes)]].map(([name, v]) => html`<div><dt>${name}</dt><dd>${v}</dd></div>`)}</dl></div>
    ${Object.entries(r.by).filter(([, counts]) => Object.keys(counts).length).map(([kind, counts]) => html`<section class="section"><h2>${`Albums by ${kind}`}</h2><table class="songs plain">${columns('Albums', upper(kind))}<tbody>${firstOf(`numbers ${kind}`, Object.entries(counts)).map(([name, n]) => html`<tr><td>${n}</td><td>${names[kind]?.(name) ?? name}</td></tr>`)}</tbody></table>${rest(`numbers ${kind}`, Object.entries(counts))}</section>`)}
    ${files(isAlbumList, 'The list of albums that you saved last')}`);
}

// ---- Maintenance
const VERSIONS = [['', 'As in Settings'], ['explicit', 'Explicit'], ['clean', 'Clean'], ['radio', 'Radio edit']];
const maintenance = () => html`${section('Look for problems', 'What is wrong, missing or double. You decide what happens then', [
  tool('check', 'Check the library', html`Tests every file and its tags, volume, cover, lyrics and audio quality. Changes nothing.${lastOf('check')}`, [...(state.unchecked ? [['unchecked', `Only the sound of ${plural(state.unchecked, 'song')} not checked yet`]] : []), ['fast', 'Skip the audio test (faster)']], 'Check'),
  tool('missing', 'Find missing songs', 'Lists the songs that your albums lack. Changes nothing in the library.', [['live', 'Also live songs'], ['no-fingerprint', 'Match by title and length only (faster)'], ['m3u', 'Make a playlist file']], 'Find', rare('missing', 'Find missing songs', choice('missing-keep', 'Version of a song, this time', VERSIONS, 'If you have this version, the others are left out.'))),
  tool('dedupe', 'Find duplicate albums', 'Lists the albums whose songs are all in a larger album. You choose which ones to remove.', [['no-fingerprint', 'Do not compare the sound']], 'Find', rare('dedupe', 'Find duplicate albums', choice('dedupe-keep', 'Version never to lose', VERSIONS, ''), choice('dedupe-prefer', 'Edition to keep', [['', 'As in Settings'], ['deluxe', 'The larger edition'], ['standard', 'The standard edition']], ''))),
  tool('changed', 'Tags changed elsewhere', 'Lists the tags that another program changed in your files. groovedex can take them over; otherwise its own come back when it writes the file again.', [['yes', 'Take them over']], 'Look')])}
  ${section('Repair and fetch', 'Changes your files, or gets what they lack', [
  tool('lyrics', 'Get lyrics', 'Looks for the lyrics of every song, with a time for each word if possible. Takes only lyrics that are sure to be right.', [['force', 'Also check songs that have them'], ['dry-run', 'Only say what would change']], 'Get lyrics', rare('lyrics', 'Get lyrics', field('lyrics-lyrics-jobs', 'Songs at the same time', 'The lyrics sites limit requests, so keep it low.', {inputmode: 'numeric', pattern: '[1-9][0-9]?', placeholder: '4'}))),
  tool('tags', 'Get tags', 'Takes the tags of every album from MusicBrainz again: names, dates, genres, and credits such as composers, producers and performers. What you changed with “Edit” stays, and so do lyrics, covers and folders.', [['dry-run', 'Only say what would change']], 'Get tags'),
  tool('covers', 'Find covers', 'Looks for a cover for each album without one, or with one under 1000 pixels. The old ones go to Replaced files.', [], 'Find'),
  tool('clean', 'Clean up leftover files', 'Moves the files in the library folder that belong to no album to the trash, such as old texts and pictures. Songs, covers and playlists stay. “Check the library” lists them.', [['dry-run', 'Only say what would go']], 'Clean up')])}
  ${section('Copies', 'Of the library, or to compare it with', [
  tool('backup', 'Back up', 'Saves the library database, the import history and your marks. Your music and settings are not in it.', [], 'Back up'),
  tool('unzip', 'Restore a backup from a file', 'For a backup that you keep elsewhere, such as on another disk. Those made here are below.', [], 'Restore', field('unzip-path', 'Backup', 'Only use backups that you made.', {placeholder: '/mnt/…/groovedex-backup.zip', required: true})),
  tool('phone', 'Copy for the phone', state.settings.values.phone ? `Brings the copy in ${state.settings.values.phone} up to date, with your playlists. Only new and changed songs are made.` : 'Keeps a smaller copy of the library. Choose its folder in Settings first.', [['push', 'Then send it to the phone by USB'], ['dry-run', 'Only say what would change']], 'Make', '', state.settings.values.phone ? '' : '#settings/devices'),
  ...(hasKey() ? [tool('clear', 'Clear imported downloads', 'Moves the Soulseek downloads whose songs are all in the library to the trash, and takes them off the list of slskd. Other files in your source folders, such as torrents, stay.', [['dry-run', 'Only say what would go']], 'Clear')] : []),
  tool('diff', 'Compare with another folder', html`Shows what differs between this library and another one. Changes nothing.${lastOf('diff')}`, [], 'Compare', field('diff-other', 'Other folder', '', {placeholder: '/home/…', required: true}))])}
  ${section('Share', 'Only when you press the button', [
  tool('share-acoustid', 'Fingerprints for AcoustID', `Sends the fingerprint, the length and the MusicBrainz ID of your songs, so that others can recognize theirs. Each song only once. Your files stay as they are.${state.settings.values.acoustid_key ? '' : ' Add your AcoustID key in Settings first.'}`, [], 'Send', '', state.settings.values.acoustid_key ? '' : '#settings/services'),
  tool('share-musicbrainz', 'Your collection at MusicBrainz', `Adds the albums of your library to your collection there. It takes none out.${state.settings.values.musicbrainz_user && state.settings.values.musicbrainz_token ? '' : ' Add your MusicBrainz name and token in Settings first.'}`, [], 'Send', '', state.settings.values.musicbrainz_user && state.settings.values.musicbrainz_token ? '' : '#settings/services')])}
  ${files(ofLibrary, 'Backups, and lists of albums and of missing songs')}`;
