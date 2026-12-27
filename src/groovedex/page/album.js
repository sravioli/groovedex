// The page of an album. Without the album: null.
import {html, nothing} from './lit.js';
import {answered, by, clock, country, cover, dated, day, downloads, fieldQuery, hasKey, inWords, kindsOf, lacks, list, missing, player, plays, plural, progress, songsIn, state, stops, suspectSong, suspects, titles, upper, why} from './state.js';
import {art, back, betterOf, button, columns, copyOf, entry, findMissing, hear, icon, kept, keyed, labelled, link, menu, note, searchFor, songsOf, waitNote} from './parts.js';
import {LESS} from './matches.js';

// beets writes the short name of a source.
const COVERS = {filesystem: 'A file beside the songs', coverart: 'Cover Art Archive', itunes: 'iTunes', amazon: 'Amazon', albumart: 'AlbumArt.org', cover_art_url: 'The source of the tags', deezer: 'Deezer'};
// The number of a song in a table: over it, a button that plays the album from there.
export const hearFrom = (a, song, at, number) => html`<button type="button" class="number" data-playalbum="${a.id}" data-at="${at}" ?data-plays=${plays(song)} aria-label="${`${plays(song) ? 'Stop' : 'Play'}: ${song.title}`}"><span>${plays(song) ? html`<span class="bars"><i></i><i></i><i></i></span>` : number}</span>${icon(plays(song) ? 'stop' : 'play')}</button>`;
// Stars and the heart of a song or an album: one menu, so a row stays narrow.
const marksOf = (x, what, name) => menu(html`${x.rating || !x.favorite ? icon('star', x.rating) : nothing}<span aria-hidden="true">${x.rating || ''}</span>${x.favorite ? icon('heart', true) : nothing}<span class="sr-only">${`${x.rating ? plural(x.rating, 'star') : 'No stars'}${x.favorite ? ', favorite' : ''}`}</span>`,
  [...[5, 4, 3, 2, 1, 0].filter(n => n !== x.rating).map(n => [n ? plural(n, 'star') : 'No stars', {rating: n}]), [x.favorite ? 'Not a favorite' : 'Favorite', {favorite: !x.favorite}]]
    .map(([label, value]) => entry(label, {'data-mark': JSON.stringify({[what]: x.id, ...value})}, {alone: true, name})), {side: 'end-side marks', arrow: false, name});
// Who made the album. A name shows all songs of that person.
const roleOf = field => field === 'djmixers' ? 'DJ mixers' : upper(field);
const creditRows = credits => credits.map(({field, people}) => html`<div><dt>${roleOf(field)}</dt>${people.map(({name, what, songs}) => html`<dd><button type="button" class="inline" data-search="${fieldQuery(field, name)}">${name}<span class="sr-only">${`: ${[roleOf(field), what].filter(Boolean).join(', ')}`}</span></button>${
  what || songs.length ? html` <span class="muted">${[what, songs.length ? `on ${list(songs)}` : ''].filter(Boolean).join(', ')}</span>` : nothing}</dd>`)}</div>`);

// `from`: the page of the library that the person was on.
export function albumPage(id, from) {
  const a = state.albums.find(a => String(a.id) === id);
  if (!a) return null;
  const known = answered('album', id), shop = a.elsewhere?.includes('discogs.com') ? 'Discogs' : 'Bandcamp';
  return html`${back(from, 'Library')}<header class="top">${art(cover(a))}<div><h1>${a.album}</h1><p class="artist">${a.artist}</p>
      <p class="muted">${[a.year || '', plural(a.tracks, 'song'), `${Math.round(a.songs.reduce((n, s) => n + s.seconds, 0) / 60)} min`].filter(Boolean).join(' · ')}</p>
      <div class="badges">${[...a.quality.split(', ').map(inWords), a.vinyl ? 'Vinyl rip' : '', ...kindsOf(a), a.edition.media, upper(a.genres[0] || '')].filter(Boolean).map(v => html`<span class="badge" data-variant="secondary">${v}</span>`)}</div>
      <div class="actions">${a.songs.length ? button(player?.key === `album ${a.id}` ? 'Stop' : 'Play', 'primary', {'data-playalbum': a.id}) : nothing}${hasKey() ? betterOf(a, 'outline') : nothing}${a.release ? link('Open in MusicBrainz', `https://musicbrainz.org/release/${encodeURIComponent(a.release)}`) : a.elsewhere ? link(`Open in ${shop}`, a.elsewhere) : nothing}${marksOf(a, 'album', a.album)}${moreOf(a, known)}</div></div></header>
    ${a.elsewhere ? html`<p class="muted">${`From ${shop}. ${LESS}`}</p>` : nothing}${noticesOf(a)}
    <div class="columns">${songsOfAlbum(a)}${aboutOf(a, known)}</div>`;
}

const moreOf = (a, known) => { const what = by(a.album, a.artist); return menu('More', [
  entry('Edit', {'data-edit': a.id}), entry('Change cover', {'data-covers': a.id}), html`<a href="#rematch/${a.id}">${labelled('Wrong match?')}</a>`, a.release ? entry('Get tags again', {'data-tags': a.folder, 'data-what': what}, {alone: true}) : nothing,
  entry('Copy the folder path', {'data-copy': a.folder, 'data-said': 'Folder path copied'}), entry('Show all tags', {'data-alltags': a.id}, {off: !known?.songs}), entry('Open in player', {'data-open': a.id}), a.release ? entry('Show back cover and booklet', {'data-scans': a.id}) : nothing,
  html`<hr>`, entry(html`${icon('trash')}Remove album`, {'data-remove': a.folder, 'data-what': what, 'data-tone': 'danger'}, {alone: true})]); };

// What is wrong with it.
function noticesOf(a) {
  const row = missing().find(row => row.of === a);
  return html`${kept(suspects().filter(s => s.album_id === a.id).map(s => keyed(s.id, note(`“${s.title}” is probably not real ${s.quality}`, downloads[s.id] ? progress(downloads[s.id]) : stops(s.notes) ? `The sound stops at ${stops(s.notes)} kHz, so it was likely made from a lower-quality file.` : `${upper(why(s))}.`,
    name => [button('It’s fine', 'ghost', {'data-ok': s.path}, {name}), hear(suspectSong(s), name), button('See spectrum', 'outline', {'data-spectrum': s.path}, {name}), searchFor(s.search, name), hasKey() ? copyOf(s, 'primary', name) : '']))))}
    ${row ? html`${note(lacks(row) === 1 ? '1 song is missing' : `${lacks(row)} songs are missing`, titles(row), name => [searchFor(row.search, name), !row.songs.length ? findMissing(name) : hasKey() ? songsOf(row, 'primary', name) : ''])}${row.songs.length ? nothing : waitNote()}` : nothing}`;
}

function songsOfAlbum(a) {
  const several = a.songs.at(-1)?.disc > 1, place = (disc, number) => `${several ? `${disc}-` : ''}${number || ''}`, songs = songsIn(a), row = missing().find(row => row.of === a);
  const suspect = s => html`<span class="badge warn" data-variant="outline" title="${s.notes.join('; ')}">${icon('alert')}Suspect</span>`, lost = html`<span class="badge warn" data-variant="outline">${icon('missing')}Missing</span>`;
  // The missing songs in their places. Their titles only if there is one for each gap.
  const gaps = a.holes.map((hole, i) => ({at: hole.includes('-') ? hole.split('-').map(Number) : [1, Number(hole)], title: row?.songs.length === a.holes.length ? row.songs[i].title : 'Missing song'}));
  const lines = [...a.songs.map((s, i) => ({at: [s.disc, s.number], row: html`<tr><td>${hearFrom(a, songs[i], i, place(s.disc, s.number))}</td><td>${s.title}${s.artist ? html` <span class="muted">${s.artist}</span>` : nothing}<span class="under">${s.notes.length ? suspect(s) : nothing}${s.quality}</span></td><td>${s.notes.length ? suspect(s) : nothing}</td><td>${s.quality}</td><td>${clock(s.seconds)}</td><td class="muted">${s.plays === null ? nothing : html`<span class="sr-only">Played </span>${`${s.plays}×`}`}</td><td>${marksOf(s, 'song', s.title)}</td></tr>`})),
    ...gaps.map(({at, title}) => ({at, row: html`<tr><td>${place(...at)}</td><td class="lost">${title}<span class="under">${lost}</span></td><td>${lost}</td><td></td><td></td><td></td><td></td></tr>`}))].sort((p, q) => p.at[0] - q.at[0] || p.at[1] - q.at[1]);
  return html`<div class="fit"><table class="songs heard">${columns('Number', 'Title', 'Note', 'Quality', 'Length', 'Stars')}<tbody>${kept(lines.map(({at, row}) => keyed(at.join('-'), row)))}</tbody></table></div>`;
}

function aboutOf(a, known) {
  const x = a.edition, more = known?.album || {};
  const facts = [['Format', [x.media, x.country && country(x.country), x.note].filter(Boolean).join(', ')], ['Label', x.label], ['Catalogue number', x.number], ['Genres', a.genres.length ? upper(a.genres.join(', ')) : ''], ['Added', a.added ? day(a.added) : ''], ['Played', a.plays === null ? '' : a.plays ? plural(a.plays, 'time') : 'Never'],
    ['First released', more.original?.length > 4 ? dated(more.original) : ''], ['Barcode', more.barcode], ['Discs', more.discs?.map(({disc, title}) => `${disc}: ${title}`).join(', ')], ['Country of the artist', a.country && country(a.country)], ['Imported from', more.sources?.join(', ')], ['Cover from', COVERS[more.art_source] || more.art_source], ['Files that came along', more.extras?.join(', ')],
    ['Folder', a.folder.startsWith(`${state.library}/`) ? a.folder.slice(state.library.length + 1) : a.folder]].filter(([, v]) => v);
  return html`<aside class="panel"><h2>About this edition</h2><dl>${kept(facts.map(([name, v]) => keyed(name, html`<div><dt>${name}</dt><dd>${v}</dd></div>`)))}${more.links?.length ? html`<div><dt>Links</dt>${more.links.map(({name, url}) => html`<dd><a class="inline" target="_blank" rel="noreferrer" href="${url}">${name}</a></dd>`)}</div>` : nothing}</dl>
    ${more.credits?.length ? html`<h2>Credits</h2><dl>${creditRows(more.credits)}</dl>` : nothing}${known?.error ? html`<p class="bad">${known.error}</p>` : nothing}</aside>`;
}
