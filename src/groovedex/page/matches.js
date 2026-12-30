// The choice of a release, for a folder of the Inbox or for an album of the library.
import {html, live, nothing} from './lit.js';
import {arrived, busy, by, country, cover, form, hurt, list, match, plural, state, upper} from './state.js';
import {art, back, button, columns, empty, field, head, hearFolderOf, icon, item, kept, keyed, labelled, link, waitNote, waiting} from './parts.js';
import {chosenImport} from './boxes.js';

// An address of something that is not there any more.
const goneFrom = (href, title, name, about) => html`${back(href, title)}${head('Which release is this?')}${empty(href.slice(1), name, about, link(`Open ${title}`, href))}`;
// The folders that need a choice, beginning after this one.
export function othersToChoose(folder) {
  const all = arrived().filter(w => w.skipped && !hurt(w)), at = all.findIndex(w => w.folders[0] === folder);
  return at < 0 ? [] : [...all.slice(at + 1), ...all.slice(0, at)];
}
export function matchPage(folder) {
  const w = state.waiting.find(w => w.folders?.[0] === folder), left = othersToChoose(folder).length, set = chosenImport();
  if (!w) return goneFrom('#inbox', 'Inbox', 'This folder is not in the Inbox any more', 'It was imported or removed, or it has another name now.');
  return releases({of: folder, from: ['#inbox', 'Inbox'], title: 'Which release is this?', about: `${by(w.album || w.name, w.artist)} · ${plural(w.tracks, 'song')} in the folder${hurt(w) ? `, ${w.damaged.length} damaged` : ''}${left ? ` · ${left} more ${left === 1 ? 'needs' : 'need'} your choice` : ''}`,
    intro: html`<p class="muted path">${w.folders.join(', ')}</p>${set.length ? html`<p>${`Import options: ${list(set)}`} ${button('Change', 'ghost', {'data-options': true}, {name: 'Import options'})}</p>` : nothing}`, hear: hearFolderOf(w, 'outline', by(w.album || w.name, w.artist)),
    take: (x, variant, name) => button('Import as this', variant, {'data-release': x.release}, {name}), extra: 'not on it, so not imported',
    aside: html`<b>Import it as it is</b><p class="muted">Keeps the tags of the files, without MusicBrainz.</p>${button('Import as it is', 'outline', {'data-asis': true})}`});
}

export function rematchPage(id) {
  const a = state.albums.find(a => String(a.id) === id), x = a?.edition, own = match?.folder === a?.folder && match?.list.find(x => x.release === a?.release);
  if (!a) return goneFrom('#library', 'Library', 'This album is not in your library', 'It was removed, or it got a new address when groovedex replaced it.');
  return releases({of: a.folder, from: [`#album/${a.id}`, a.album], title: 'Which release is this album?', about: `${by(a.album, a.artist)} · ${plural(a.tracks, 'song')} in your library`, current: a.release, own,
    intro: html`<p class="muted">The songs get the names, tags and folder of the release you choose. Songs that are not on it stay in the old album.</p>`,
    first: item({src: cover(a), title: a.album, status: ['In use now', own ? `${Math.round(own.score)}% match` : '', a.year || '', [x.media, x.country && country(x.country)].filter(Boolean).join(', '), plural(a.tracks, 'song')].filter(Boolean).join(' · '),
      actions: name => [a.release ? link('MusicBrainz', `https://musicbrainz.org/release/${encodeURIComponent(a.release)}`, 'outline', name) : '']}),
    take: (x, variant, name) => button('Use this release', variant, {'data-rematch': x.release}, {off: busy(), name}), extra: 'not on it, so they stay in the old album'});
}

// What cost a release or a song points: the names in `distance_weights` of beets.
const REASONS = {data_source: 'source of the tags', artist: 'artist', album: 'album name', media: 'kind of medium', mediums: 'number of discs', year: 'year', country: 'country', label: 'label', catalognum: 'catalogue number', albumdisambig: 'edition',
  album_id: 'release that the tags name', tracks: 'songs', missing_tracks: 'missing songs', unmatched_tracks: 'songs that are not on it', track_title: 'title', track_artist: 'artist of the song', track_index: 'number of the song', track_length: 'length',
  track_id: 'recording that the tags name', medium: 'number of the disc'};
// Why a release is before others with nearly the same score.
const HINTS = {barcode: 'the folder names its barcode', catalognum: 'the folder names its catalogue number', year: 'the folder names its year', country: 'the folder names its country', prefer_country: 'you prefer its country', prefer_original: 'you prefer the first edition'};
const reasonsOf = x => [x.reasons.length ? `Points lost: ${x.reasons.map(r => `${REASONS[r.name] || r.name} ${r.share}`).join(', ')}` : '', x.hint.length ? `Higher in the list because ${x.hint.map(h => HINTS[h] || h).join(', ')}` : ''].filter(Boolean);
// Bandcamp and Discogs get the artist and the album only after a press.
const SOURCES = ['Bandcamp', 'Discogs'];
export const LESS = 'groovedex cannot find its missing songs, get its tags again or show its booklet, as MusicBrainz does not know it.';

const placeOf = x => x.details.map((v, i) => !i && v === x.country ? country(v) : v === 'Digital Media' ? 'Digital' : v); // The country is the first, if it is known.
const elsewhere = x => x.source && x.source !== 'MusicBrainz';
const pictureOf = x => elsewhere(x) ? '' : `https://coverartarchive.org/release/${encodeURIComponent(x.release)}/front-250`;
const edition = x => [x.album, x.year || '', ...placeOf(x), plural(x.total, 'song')].filter(Boolean).join(', '); // Several have the same title.
const comparing = x => ({'data-compare': x.release});

const FITS = html`${icon('check')}<span class="sr-only">Same title</span>`;
// A release with its songs beside those of the person.
function open(x, best, take, extra) {
  const differs = Object.fromEntries(x.song_reasons.map(s => [s.number, s.reasons.filter(r => !['track_title', 'track_length'].includes(r.name)).map(r => REASONS[r.name] || r.name).join(', ')])); // The row says those two already.
  // A tick where the song fits, so that the others are easy to find.
  const besides = t => { const same = t.file === t.title, long = Math.abs(t.seconds) > 5;
    return upper([same ? '' : `your file: ${t.file}`, long ? `${same ? 'your file' : 'it'} is ${Math.abs(t.seconds)} s ${t.seconds > 0 ? 'longer' : 'shorter'}` : '', differs[t.number] ? `differs in: ${differs[t.number]}` : ''].filter(Boolean).join(', ')) || FITS; };
  const songs = [...x.tracks.map(t => [t.number, t.title, besides(t), Math.abs(t.seconds) > 5]),
    ...x.missing.map(t => [...t.match(/^([\d-]+)\. (.*)$/s)?.slice(1) ?? ['', t], 'You don’t have it', true])].sort((a, b) => String(a[0]).localeCompare(String(b[0]), undefined, {numeric: true}));
  const flaws = [x.missing.length ? `${plural(x.missing.length, 'song')} missing` : '', x.extra.length ? `${x.extra.length} of your songs ${x.extra.length === 1 ? 'is' : 'are'} not on it` : ''].filter(Boolean), name = edition(x), warn = text => html`<span class="warn">${icon('alert')}${text}</span>`;
  return html`<article class="release"><div>${art(pictureOf(x))}<div class="text"><h2>${x.album}</h2><span class="muted">${[x.artist, x.year || '', ...placeOf(x), plural(x.total, 'song')].filter(Boolean).join(' · ')}</span>
    <div class="badges"><span class="badge" data-variant="secondary">${`${Math.round(x.score)}% match`}</span>${best ? html`<span class="badge" data-variant="outline">Best match</span>` : nothing}</div>${flaws.length ? warn(upper(flaws.join(', '))) : nothing}<span class="muted">${reasonsOf(x).map((line, at) => html`${at ? html`<br>` : nothing}${line}`)}</span>${elsewhere(x) ? warn(`From ${x.source}. ${LESS}`) : nothing}</div>
    <div class="actions">${best ? nothing : button('Close', 'ghost', comparing(x), {name})}${/^https:\/\//.test(x.url) ? link(x.source || 'MusicBrainz', x.url, 'ghost', name) : nothing}${take(x, best ? 'primary' : 'outline', name)}</div></div>
    <div class="fit"><table class="songs names beside">${columns('Number', 'Title', 'Your file')}<tbody>${[...songs, ...x.extra.map(t => ['', t, upper(extra), true])].map(([number, title, about, bad]) => html`<tr><td>${number}</td><td>${title}<div class="under ${bad ? 'warn' : about === FITS ? 'fits' : ''}">${about}</div></td><td class="${bad ? 'warn' : ''}">${about}</td></tr>`)}</tbody></table></div></article>`;
}

// `take(release, variant, name)` is the button that chooses it. `current`: the one in use, for an album, and `own` is how it fits.
function releases({of, from, title, about, intro, hear = '', take, extra, aside, first = nothing, current, own}) {
  const m = match?.folder === of ? match : {loading: true, list: [], open: new Set()}, asked = SOURCES.filter(name => (form.also || []).includes(name.toLowerCase())), found = m.list.filter(x => x.release !== current);
  const more = current !== undefined ? [] : SOURCES.filter(name => !asked.includes(name) && (name !== 'Discogs' || state.settings.values.discogs_token)).map(name => button(`Ask ${name} too`, 'outline', {'data-asktoo': name.toLowerCase()}, {off: m.loading}));
  const isBest = (x, at) => at === 0 && !(own?.score >= x.score); // Not if the one in use fits as well.
  const row = (x, at) => keyed(x.release, isBest(x, at) || m.open.has(x.release) ? open(x, isBest(x, at), take, extra) : item({src: pictureOf(x), title: x.album, name: edition(x), actions: name => [button('Compare songs', 'outline', comparing(x), {name}), take(x, 'outline', name)],
    status: html`${[x.year || '', placeOf(x).join(', '), plural(x.total, 'song'), `${Math.round(x.score)}% match`, elsewhere(x) ? `from ${x.source}` : ''].filter(Boolean).join(' · ')}${reasonsOf(x).map(line => html`<br>${line}`)}`}));
  const search = `Searching ${list(['MusicBrainz', ...asked])}…`, wrong = m.error ? html`<p class="bad">${icon('alert')}${m.error}</p><div class="actions">${button('Try again', 'outline', {'data-matchagain': true})}</div>` : nothing;
  // The releases stay while groovedex asks for more.
  const results = found.length ? html`${wrong}${m.loading ? html`<p class="muted" role="status">${icon('running')}${` ${search}`}</p>` : nothing}${kept(found.map(row))}` : m.error ? wrong : m.loading ? waiting(search) : html`<p class="muted">${`No ${m.list.length ? 'other ' : ''}release found. Change the artist or album, or paste a MusicBrainz link.`}</p>`;
  return html`${back(...from)}${head(title, about)}<div class="intro">${intro}<div class="actions">${hear}<button type="button" class="btn to-panel" data-variant="${hear ? 'ghost' : 'outline'}" data-goto="Not in the list?">Not in the list?</button></div></div>${current === undefined ? nothing : waitNote()}
    <div class="columns match"><div class="section">${first}${results}${(m.unanswered || []).length ? html`<p class="warn">${icon('alert')}${` ${list(m.unanswered)} did not answer.`}</p>` : nothing}${more.length ? html`<div class="actions">${more}</div>` : nothing}</div><form class="panel" id="research"><h2>Not in the list?</h2>
    ${field('match-artist', 'Artist')}${field('match-album', 'Album')}${field('match-release', current === undefined ? 'Or a link' : 'Or a MusicBrainz link', current === undefined ? 'Of a release at MusicBrainz, Bandcamp or Discogs' : '', {placeholder: 'https://musicbrainz.org/…'})}
    <button class="btn" data-variant="outline" ?disabled=${live(!!m.loading)}>${labelled('Search again')}</button>${m.songs ? html`<hr><b>MusicBrainz lacks it?</b><p class="muted">Anyone with an account can add a release. Paste the song list into the track parser there, one disc at a time.</p>${button('Copy the song list', 'outline', {'data-copy': m.songs, 'data-said': 'The song list is copied'})}${link('Add it to MusicBrainz', 'https://musicbrainz.org/release/add')}` : nothing}${aside ? html`<hr>${aside}` : nothing}</form></div>`;
}
