// The section Playlists.
import {html, live, nothing} from './lit.js';
import {awaited, busy, by, checked, cover, downloads, failed, hasKey, job, player, plural, progress, requested, songsIn, state, unfolded} from './state.js';
import {ask, back, begin, button, empty, field, files, firstOf, head, hear, item, lastOf, noKey, note, ofLibrary, rest, result, searchFor, section, tabs, ticksOf, toLists, tool, waitNote, waiting, warning} from './parts.js';

const FROM = ['playlists', 'Playlists'];
const MADE_BY = {smart: 'Smart playlist', mix: 'Mix', listenbrainz: 'From ListenBrainz'};
export const foundOf = ({found, missing}) => `${found.length} of ${plural(found.length + missing.length, 'song')} ${found.length === 1 ? 'is' : 'are'} in your library`;

export function playlistsPage(tab = '') {
  if (tab === 'checked') return playlist();
  if (tab === 'concert') return fromConcert();
  if (tab.startsWith('listenbrainz')) return recommended(Number(tab.split('/')[1]) || 0);
  return html`${head('Playlists', 'From the songs in your library')}${waitNote()}${yours()}${playlistTools()}`;
}

// All playlists of the library folder. The tools are below: only ten rows come first.
function yours() {
  const id = 'your playlists', all = state.playlists;
  const row = ({name, kind, rule, songs}) => item({key: name, src: kind === 'rule' || kind === 'smart' ? '#smart' : '#playlists', title: name, status: [rule || MADE_BY[kind], plural(songs, 'song')].filter(Boolean).join(' · '), actions: of => [
    rule ? button('Show songs', 'outline', {'data-search': rule}, {name: of}) : '',
    songs ? button(player?.key === `playlist ${name}` ? 'Stop' : 'Play', 'outline', {'data-hearplaylist': name, 'aria-busy': awaited(`playlist ${name}`) && 'true'}, {name: of}) : '']});
  return section('Your playlists', `${plural(all.length, 'playlist')}. Files in your library folder: delete one there to end it. A search in Library can become a playlist too`, [...firstOf(id, all, 10).map(row), ...(all.length > 10 ? [rest(id, all, 10)] : [])]);
}

function playlistTools() {
  const values = state.settings.values, named = values.listenbrainz_user ? '' : '#settings/services';
  return html`${section('New playlists', '', [
    tool('playlist', 'Check a playlist from Spotify', html`Shows which of its songs are in your library, to hear them, download the others or make the playlist. Export it at <a target="_blank" rel="noreferrer" href="https://exportify.net">exportify.net</a>, then choose the CSV file here.<a class="inline last" href="#playlists/checked">See the last one</a>`, [], 'Choose file'),
    tool('listenbrainz', 'Playlists from ListenBrainz', html`${values.listenbrainz_user ? 'Makes the playlists that ListenBrainz has for you now, from the songs in your library. The lists of the songs that you lack are in “Files made here”.' : 'Makes the playlists that ListenBrainz has for you now. Enter your ListenBrainz name in Settings first.'}${lastOf('listenbrainz')}`, values.listenbrainz_user ? [['yes', 'Also replace a playlist of mine that has the same name']] : [], 'Make', '', named),
    tool('concert', 'From a concert', html`Makes a playlist of the songs that were played, from those in your library.${values.setlist_key ? '' : ' Add your setlist.fm key in Settings first.'}${lastOf('concert')}`, [], 'Make', values.setlist_key ? html`${field('concert-link', 'Link of the concert', '', {placeholder: 'https://www.setlist.fm/setlist/…', autocomplete: 'off', required: true})}${ticksOf('concert', [['yes', 'Also replace the playlist if it is there already']])}` : '', values.setlist_key ? '' : '#settings/services'),
    tool('listens', 'Update plays', values.listenbrainz_user ? 'Reads from ListenBrainz how often you played each song. The first time takes some minutes. After that, the automatic import does so once a day.' : 'Reads from ListenBrainz how often you played each song. Enter your ListenBrainz name in Settings first.', [], 'Update', '', named),
    tool('mix', 'A mix', 'Songs in random order, with the same chance for each artist. A new mix of the same name takes the place of the old one.', [], 'Make', html`<div class="pair">${field('mix-minutes', 'Minutes', '', {inputmode: 'numeric', pattern: '[1-9][0-9]{0,3}', placeholder: '60', required: true})}${field('mix-rule', 'Only songs that fit', 'A search, as in Library.', {placeholder: 'year:1990..1999'})}${field('mix-name', 'Name', '', {placeholder: 'Mix of 60 minutes'})}</div>`),
    tool('smart', 'Smart playlists', 'Songs of the last 30 days, 24-bit songs and one list for each genre and broad genre. With your plays, also what you play most, never, and not for a year. They stay up to date after each import, until you delete them from the library folder.', [], 'Make')])}
  ${files(file => !ofLibrary(file), 'Playlists, and lists of the songs that you lack')}`;
}

// The one that was checked last.
function playlist() {
  const {name, loading, error, missing, found, change} = checked || {name: '', loading: true};
  const choose = (variant, row) => button(missing ? 'Choose another file' : 'Choose file', variant, {'data-choosecsv': true}, {off: loading, name: row});
  const top = (title, about = '', actions = '') => html`${back('#playlists', 'Playlists')}${head(title, about, actions)}`;
  const rename = html`<form class="tool" data-tool="name"><div>${field('playlist-name', 'Name of the playlist', 'Empty: the name of the file.', {placeholder: name})}</div><button class="btn" data-variant="outline" ?disabled=${live(!!loading)}>Save name</button></form>`;
  if (error) return html`${top(name || 'Playlist')}${note('The playlist cannot be checked', error, row => choose('outline', row))}${checked.file || missing ? rename : nothing}`;
  if (loading && !missing) return html`${top(name || 'Playlist')}${waiting('Looking for the songs in your library…')}`;
  if (!missing) return html`${top('Playlist')}${empty('csv', 'No playlist checked yet', html`Export a playlist from Spotify at <a class="inline" target="_blank" rel="noreferrer" href="https://exportify.net">exportify.net</a>, then choose the CSV file here.`, choose('primary'))}`;
  return html`${top(name, foundOf(checked),
    html`<div class="actions">${choose('ghost')}${button('Check again', 'outline', {'data-checkagain': true, 'aria-busy': loading && 'true'})}${change === 'same' ? nothing : button(change === 'updated' ? 'Update playlist' : 'Make playlist', 'primary', {'data-makeplaylist': true}, {off: busy() || loading || !found.length})}</div>`)}
    <details class="more" data-fold="playlist-name" ?open=${live(unfolded.has('playlist-name'))}><summary>Change name</summary>${rename}</details>
    <div class="progress" aria-hidden="true"><span style="width:${100 * found.length / (found.length + missing.length || 1)}%"></span></div>${waitNote()}${change === 'same' ? html`<p class="muted">The playlist in your library folder is up to date.</p>` : nothing}${songLists(name, missing, found)}`;
}

// Which songs of a playlist the library has, lacks, or has under a similar title.
function songLists(name, missing, found) {
  const get = hasKey(), here = new Map(state.albums.flatMap(a => a.songs.map((s, i) => [s.id, [a, s, i]]))), once = songs => [...new Map(songs.map(s => [s.id, s])).values()];
  const lacks = once(missing), close = once(found.filter(s => s.how === 'close title')), sure = found.filter(s => s.how !== 'close title');
  const wantIt = (songs, title, label, row, many) => ask({tool: 'download', playlist: true, songs: songs.map(s => s.id), title, art: ''}, label, 'outline', row, many);
  const coming = s => downloads[s.id] && !failed(downloads[s.id]), left = lacks.filter(s => !coming(s) && !requested(s.id));
  const have = (s, about, more = () => '') => {
    const [a, song, i] = here.get(s.item) || [];
    return a ? item({key: s.id, href: `#album/${a.id}`, src: cover(a), title: song.title, status: about(a, song), actions: row => [hear(songsIn(a)[i], row), more(row)], name: by(song.title, song.artist || a.artist)}) : item({key: s.id, src: '#note', title: s.title, status: 'No longer in your library'});
  };
  return html`${toLists([['Not in your library', lacks.length], ['Similar title', close.length], ['In your library', sure.length]])}${lacks.length ? noKey() : nothing}
    ${section('Not in your library', plural(lacks.length, 'song'), begin(`lacks ${name}`, lacks, s => item({key: s.id, src: '#note', title: by(s.title, s.artist), status: !downloads[s.id] ? s.album : failed(downloads[s.id]) ? warning(progress(downloads[s.id]), 'failed') : progress(downloads[s.id]), actions: row => [searchFor(s.search, row), get && !coming(s) ? wantIt([s], by(s.title, s.artist), 'Download', row) : '']})),
      get && left.length > 1 ? wantIt(left, `${plural(left.length, 'song')} of ${name}`, `Download all ${left.length}`, '', left.length) : '')}
    ${section('Similar title', `${plural(close.length, 'song')}. Listen to check that it is the right one`, begin(`close ${name}`, close, s => have(s, a => `${by(a.album, a.artist)} · the playlist has “${s.title}” by ${s.artist}`, row => get && !coming(s) ? wantIt([s], by(s.title, s.artist), 'Download the right one', row) : '')))}
    ${section('In your library', plural(sure.length, 'song'), begin(`have ${name}`, sure, s => have(s, (a, song) => html`${`${by(a.album, a.artist)} · ${song.quality}${song.notes.length ? ' · ' : ''}`}${song.notes.length ? warning('Suspect') : nothing}`)))}`;
}

function fromConcert() {
  const name = r => (r.file || '').split('/').pop().replace(/\.m3u8$/, '');
  const last = state.results?.concert, title = last && !(job.running && job.title === 'concert') ? name(last) : 'From a concert';
  return result('concert', title, FROM, 'Asking setlist.fm what was played.', '“From a concert” makes one.', foundOf, r => html`${waitNote()}${songLists(name(r), r.missing, r.found)}`);
}

function recommended(at) {
  return result('listenbrainz', 'Playlists from ListenBrainz', FROM, 'Asking ListenBrainz for your playlists.', '“Playlists from ListenBrainz” makes them.', r => plural(r.playlists.length, 'playlist'), r => {
    const one = r.playlists[at] || r.playlists[0];
    if (!one) return empty('library', 'ListenBrainz has no playlists for you now', 'It makes them from time to time, once it knows some weeks of your listening.');
    return html`${tabs('Playlists', r.playlists.map((p, i) => [p.name, `#playlists/listenbrainz/${i}`, p.name, `${p.found.length}/${p.found.length + p.missing.length}`]), one.name)}${waitNote()}
      ${one.file ? nothing : html`<p class="muted">No playlist was made: none of its songs is in your library.</p>`}${songLists(one.name, one.missing, one.found)}`;
  });
}
