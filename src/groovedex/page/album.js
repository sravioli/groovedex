// The page of an album.
import {html, nothing} from './lit.js';
import {answered, by, clock, country, cover, dated, day, downloads, fieldQuery, hasKey, inWords, kindsOf, lacks, list, missing, player, plays, plural, progress, runsFor, songsIn, state, stops, suspectSong, suspects, titles, under, unfolded, upper, why} from './state.js';
import {art, ask, back, betterOf, button, columns, copyOf, dots, empty, entry, findMissing, head, hear, icon, item, kept, keyed, labelled, link, menu, note, searchFor, songsOf, waitNote} from './parts.js';
import {LESS} from './matches.js';

// beets writes the short name of a source.
const COVERS = {filesystem: 'A file beside the songs', coverart: 'Cover Art Archive', itunes: 'iTunes', amazon: 'Amazon', albumart: 'AlbumArt.org', cover_art_url: 'The source of the tags', deezer: 'Deezer'};
// The number of a song in a table: over it, a button that plays the album from there.
export const hearFrom = (a, song, at, number) => html`<button type="button" class="number" data-playalbum="${a.id}" data-at="${at}" ?data-plays=${plays(song)} aria-label="${`${plays(song) ? 'Stop' : 'Play'}${number ? ` ${number}` : ''}: ${song.title}`}"><span>${plays(song) ? html`<span class="bars"><i></i><i></i><i></i></span>` : number}</span>${icon(plays(song) ? 'stop' : 'play')}</button>`;
// Stars and the heart of a song or an album: one menu, so a row stays narrow.
const marksOf = (x, what, name) => menu(html`${x.rating || !x.favorite ? icon('star', x.rating) : nothing}${x.rating ? html`<span aria-hidden="true">${x.rating}</span>` : nothing}${x.favorite ? icon('heart', true) : nothing}<span class="sr-only">${`${x.rating ? plural(x.rating, 'star') : 'No stars'}${x.favorite ? ', favorite' : ''}`}</span>`,
  [...[5, 4, 3, 2, 1, 0].filter(n => n !== x.rating).map(n => [n ? plural(n, 'star') : 'No stars', {rating: n}]), [x.favorite ? 'Not a favorite' : 'Favorite', {favorite: !x.favorite}]]
    .map(([label, value]) => entry(label, {'data-mark': JSON.stringify({[what]: x.id, ...value})}, {alone: true, name})), {side: 'end-side marks', arrow: false, name});
// Who made the album. A name shows all songs of that person.
const roleOf = field => field === 'djmixers' ? 'DJ mixers' : upper(field);
const creditRows = (a, credits) => credits.map(({field, people}) => { const id = `credits ${a.id} ${field}`, first = unfolded.has(id) ? people : people.slice(0, 5); return html`<div><dt>${roleOf(field)}</dt>${first.map(({name, what, songs}) => html`<dd class="person"><button type="button" class="inline" data-search="${fieldQuery(field, name)}">${name}<span class="sr-only">${`: ${[roleOf(field), what].filter(Boolean).join(', ')}`}</span></button>${
  what || songs.length ? html`<span class="muted">${upper([what, songs.length ? `on ${list(songs)}` : ''].filter(Boolean).join(', '))}</span>` : nothing}</dd>`)}${first.length < people.length ? html`<dd>${button(`Show all ${people.length}`, 'outline', {'data-unfold': id}, {name: roleOf(field)})}</dd>` : nothing}</div>`; });

const lengthOf = songs => runsFor(songs.reduce((n, s) => n + s.seconds, 0));
// Nothing in it asks for a better copy.
const fineAsIs = a => !a.fakes && !under(a);
// `from`: the page of the library that the person was on.
export function albumPage(id, from) {
  const a = state.albums.find(a => String(a.id) === id);
  if (!a) return html`${back(from, 'Library')}${head('Album')}${empty('library', 'This album is not in your library', 'It was removed, or it got a new address when groovedex replaced it.', link('Open Library', '#library'))}`;
  const known = answered('album', id), shop = a.elsewhere?.includes('discogs.com') ? 'Discogs' : 'Bandcamp';
  return html`${back(from, 'Library')}<header class="top">${art(cover(a))}<div><h1 class="${a.album.length > 60 ? 'long' : ''}">${a.album}</h1><p class="artist"><button type="button" class="inline" data-search="${fieldQuery('albumartist', a.artist)}">${a.artist}<span class="sr-only">: all albums</span></button></p>
      <p class="muted">${[a.year || '', plural(a.tracks, 'song'), lengthOf(a.songs)].filter(Boolean).join(' · ')}</p>
      <div class="badges">${[...a.quality.split(', ').map(inWords), a.vinyl ? 'Vinyl rip' : '', ...kindsOf(a), a.edition.media, upper(a.genres[0] || '')].filter(Boolean).map(v => html`<span class="badge" data-variant="secondary">${v}</span>`)}</div>
      <div class="actions">${a.songs.length ? button(player?.key === `album ${a.id}` ? 'Stop' : 'Play', 'primary', {'data-playalbum': a.id}) : nothing}${hasKey() && !fineAsIs(a) ? betterOf(a, 'outline') : nothing}${a.release ? link('Open in MusicBrainz', `https://musicbrainz.org/release/${encodeURIComponent(a.release)}`) : a.elsewhere ? link(`Open in ${shop}`, a.elsewhere) : nothing}${marksOf(a, 'album', a.album)}${moreOf(a, known)}</div></div></header>
    ${a.elsewhere ? html`<p class="muted">${`From ${shop}. ${LESS}`}</p>` : nothing}${noticesOf(a)}
    <div class="columns">${songsOfAlbum(a, known)}${aboutOf(a, known)}</div>`;
}

// First what changes the album, then what only shows something.
const moreOf = (a, known) => { const what = by(a.album, a.artist); return menu('More', [
  hasKey() && fineAsIs(a) ? betterOf(a, '') : nothing, entry('Edit', {'data-edit': a.id}), entry('Change cover', {'data-covers': a.id}), html`<a href="#rematch/${a.id}">${labelled('Wrong match?')}</a>`, a.release ? entry('Get tags again', {'data-tags': a.folder, 'data-what': what}, {alone: true}) : nothing,
  html`<hr>`, entry('Show all tags', {'data-alltags': a.id}, {off: !known?.songs}), a.release ? entry('Show back cover and booklet', {'data-scans': a.id}) : nothing, entry('Open in player', {'data-open': a.id}), entry('Copy the folder path', {'data-copy': a.folder, 'data-said': 'Folder path copied'}),
  html`<hr>`, entry(html`${icon('trash')}Remove album`, {'data-remove': a.folder, 'data-what': what, 'data-tone': 'danger'}, {alone: true})], {side: 'end-side'}); };

// What is wrong with it. Several suspect songs are one box, so that the songs of the album stay near.
const actionsOf = (s, name) => [button('It’s fine', 'ghost', {'data-ok': s.path}, {name}), hear(suspectSong(s), name), button('See spectrum', 'outline', {'data-spectrum': s.path}, {name}), searchFor(s.search, name), hasKey() ? copyOf(s, 'outline', name) : ''];
function suspectBox(a, fakes) {
  const id = `suspects ${a.id}`, open = unfolded.has(id), n = fakes.length;
  return html`${note(`${n} suspect songs`, 'The sound does not match the quality of the file', () => [button(open ? 'Hide the songs' : 'Show the songs', 'ghost', {'data-unfold': id, 'aria-expanded': String(open)}),
    hasKey() ? ask({tool: 'download', songs: fakes.map(s => s.id), title: `${n} songs of ${by(a.album, a.artist)}`, art: cover(a)}, `Get copies of all ${n}`, 'outline', '', n) : ''])}
    ${open ? html`<div class="section">${kept(fakes.map(s => item({key: s.id, src: null, title: s.title, status: downloads[s.id] ? progress(downloads[s.id]) : html`${s.quality} <span class="warn">${icon('alert')}${upper(why(s))}</span>`, actions: name => actionsOf(s, name)})))}</div>` : nothing}`;
}
function noticesOf(a) {
  const row = missing().find(row => row.of === a), fakes = suspects().filter(s => s.album_id === a.id);
  return html`${fakes.length > 1 ? suspectBox(a, fakes) : kept(fakes.map(s => keyed(s.id, note(`“${s.title}” is probably not real ${s.quality}`, downloads[s.id] ? progress(downloads[s.id]) : stops(s.notes) ? `The sound stops at ${stops(s.notes)} kHz, so it was likely made from a lower-quality file.` : `${upper(why(s))}.`,
    name => actionsOf(s, name)))))}
    ${row ? html`${note(lacks(row) === 1 ? '1 song is missing' : `${lacks(row)} songs are missing`, titles(row), name => [searchFor(row.search, name), !row.songs.length ? findMissing(name) : hasKey() ? songsOf(row, 'outline', name) : ''])}${row.songs.length ? nothing : waitNote()}` : nothing}`;
}

// The lyrics, the spectrum and the tags of one song, also if it does not play.
const songMenu = (a, s, known) => menu(dots, [entry('See lyrics', {'data-words': s.id}, {name: s.title}), entry('See spectrum', {'data-seesong': s.id}, {name: s.title}), entry('Show all tags', {'data-alltags': a.id, 'data-song': s.id}, {off: !known?.songs, name: s.title})], {side: 'end-side marks', name: s.title});
function songsOfAlbum(a, known) {
  const songs = songsIn(a), row = missing().find(row => row.of === a), names = known?.album?.discs || [];
  const suspect = s => html`<span class="badge warn" data-variant="outline" title="${s.notes.join('; ')}">${icon('alert')}Suspect</span>`, lost = html`<span class="badge warn" data-variant="outline">${icon('missing')}Missing</span>`;
  // The missing songs in their places. Their titles only if there is one for each gap.
  const gaps = a.holes.map((hole, i) => ({at: hole.includes('-') ? hole.split('-').map(Number) : [1, Number(hole)], title: row?.songs.length === a.holes.length ? row.songs[i].title : 'Missing song'}));
  const lines = [...a.songs.map((s, i) => ({at: [s.disc, s.number], row: html`<tr><td>${hearFrom(a, songs[i], i, s.number || '')}</td><td>${s.title}${s.artist ? html` <span class="muted">${s.artist}</span>` : nothing}<span class="under">${s.notes.length ? suspect(s) : nothing}<span>${s.quality}</span><span>${clock(s.seconds)}</span></span></td><td>${s.notes.length ? suspect(s) : nothing}</td><td>${s.quality}</td><td>${clock(s.seconds)}</td><td class="muted">${s.plays === null ? nothing : html`<span class="sr-only">Played </span>${`${s.plays}×`}`}</td><td>${marksOf(s, 'song', s.title)}${songMenu(a, s, known)}</td></tr>`})),
    ...gaps.map(({at, title}) => ({at, row: html`<tr><td>${at[1]}</td><td class="lost">${title}<span class="under">${lost}</span></td><td>${lost}</td><td></td><td></td><td></td><td></td></tr>`}))].sort((p, q) => p.at[0] - q.at[0] || p.at[1] - q.at[1]);
  const discs = [...new Set(lines.map(({at}) => at[0]))], rowsOf = disc => kept(lines.filter(({at}) => at[0] === disc).map(({at, row}) => keyed(at.join('-'), row)));
  const headOf = disc => { const here = a.songs.filter(s => s.disc === disc), title = names.find(one => one.disc === disc)?.title; return html`<tr class="disc"><th colspan="7" scope="rowgroup"><h3>${`Disc ${disc}${title ? `: ${title}` : ''}`}</h3><span class="muted">${here.length ? `${plural(here.length, 'song')} · ${lengthOf(here)}` : ''}</span></th></tr>`; };
  return html`<div class="fit"><h2 class="sr-only">Songs</h2><table class="songs heard whole">${columns('Number', 'Title', 'Note', 'Quality', 'Length', 'Plays', 'Stars and more')}${kept(discs.map(disc => keyed(disc, html`<tbody>${discs.length > 1 ? headOf(disc) : nothing}${rowsOf(disc)}</tbody>`)))}</table></div>`;
}

function aboutOf(a, known) {
  const x = a.edition, more = known?.album || {}, links = more.links || [], several = new Set(a.songs.map(s => s.disc)).size > 1;
  const part = (title, facts, last = nothing) => { const some = facts.filter(([, v]) => v); return some.length || last !== nothing ? html`<h2>${title}</h2><dl>${kept(some.map(([name, v]) => keyed(name, html`<div><dt>${name}</dt><dd>${v}</dd></div>`)))}${last}</dl>` : nothing; };
  return html`<aside class="panel">${part('About this edition', [['Format', [x.media, x.country && country(x.country), x.note].filter(Boolean).join(', ')], ['Label', x.label], ['Catalogue number', x.number], ['Barcode', more.barcode], ['First released', more.original?.length > 4 ? dated(more.original) : ''],
    ['Discs', several ? '' : more.discs?.map(({disc, title}) => `${disc}: ${title}`).join(', ')], ['Genres', a.genres.length ? upper(a.genres.join(', ')) : ''], ['Country of the artist', a.country && country(a.country)]],
  links.length ? html`<div><dt>Links</dt>${links.map(({name, url}) => html`<dd><a class="inline" target="_blank" rel="noreferrer" href="${url}">${name}</a></dd>`)}</div>` : nothing)}
    ${part('Your copy', [['Added', a.added ? day(a.added) : ''], ['Played', a.plays === null ? '' : a.plays ? plural(a.plays, 'time') : 'Never'], ['Folder', a.folder.startsWith(`${state.library}/`) ? a.folder.slice(state.library.length + 1) : a.folder], ['Imported from', more.sources?.join(', ')],
    ['Cover from', COVERS[more.art_source] || more.art_source], ['Files that came along', more.extras?.join(', ')]])}
    ${more.credits?.length ? html`<h2>Credits</h2><dl>${creditRows(a, more.credits)}</dl>` : nothing}${known?.error ? html`<p class="bad">${icon('alert')}${known.error}</p>` : nothing}</aside>`;
}
