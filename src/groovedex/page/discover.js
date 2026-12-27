// The section Discover.
import {html, live, nothing} from './lit.js';
import {NOUNS, about, albumOf, asking, awaited, by, chosenGroups, dated, day, disco, downloads, form, front, hasKey, job, lackingGroups, list, lost, moment, music, player, plural, progress, recent, requested, state, upper} from './state.js';
import {LOADING, art, ask, back, button, empty, finder, firstOf, head, icon, item, kept, keyed, noKey, rest, section, tabs, tool, waitNote, waiting} from './parts.js';

export function discoverPage(at = '') {
  const [who, ...kindPath] = at.split('/'), tab = kindPath.join('/'), all = who === 'lacking';
  const d = disco || {}, searches = !d.artist && (d.loading || d.error || d.artists);
  const page = content => html`${who && !all ? back('#discover', 'Discover') : nothing}${head('Discover', 'Find what an artist has made and get the albums you lack', html`<form id="artist">${finder('artist-name', 'Search for an artist')}</form>`)}
    ${recent.length ? html`<div class="actions"><span class="muted">Recent</span>${recent.slice(0, 8).map(a => button(html`<span>${a.name}</span>`, 'outline', {'data-artist': a.id, title: a.details.join(', ')}))}</div>` : nothing}${noKey()}${content}`;
  const parts = () => tabs('Discover', [['', '#discover', 'For you'], ['lacking', '#discover/lacking', 'Albums you lack']], all ? who : '');
  if (all) return page(html`${parts()}<h2 class="sr-only">Albums you lack</h2>${waitNote()}${lackingAlbums()}`);
  if (who ? d.artist?.id !== who && !d.loading : !searches) return page(html`${parts()}${forYou()}`);
  if (d.loading) return page(LOADING);
  if (d.error) return page(html`<p class="bad">${d.error}</p>`);
  return page(d.artists && !d.groups ? whichArtist(d.artists) : discography(d, tab));
}

function whichArtist(artists) {
  const alike = artists.filter(a => a.exact).length, own = a => state.albums.filter(album => album.artistId === a.id).length;
  if (!artists.length) return empty('search', 'MusicBrainz knows no such artist', 'Check the spelling, or try another name of the artist.');
  return section(alike > 1 ? `Which “${form['artist-name']}”?` : 'Which one?', alike > 1 ? `${alike} artists have this name` : 'No artist has exactly this name', artists.map(a => item({key: a.id, src: '#person', title: a.name,
    status: [about(a), own(a) ? `You have ${plural(own(a), 'album')}` : ''].filter(Boolean).join(' · '), actions: name => [button('Show albums', own(a) ? 'primary' : 'outline', {'data-artist': a.id}, {name})]})));
}

const MARKS = {have: 'In library', incomplete: 'Incomplete in library', waiting: 'In the Inbox'};
// What happens to a release now, or an empty text.
const underWay = id => downloads[id] && downloads[id].state !== 'done' ? progress(downloads[id]) : '';
function discography(d, tab) {
  const kinds = [...new Set(d.groups.map(g => g.kind))], kind = kinds.includes(tab) ? tab : kinds[0], get = hasKey();
  const some = d.groups.filter(g => g.kind === kind).toReversed(), chosen = chosenGroups(), lacking = lackingGroups(kind), every = lacking.length && lacking.every(g => d.chosen.has(g.id));
  const word = new Set(chosen.map(g => g.kind)).size > 1 ? 'release' : NOUNS[chosen[0]?.kind || kind];
  const card = g => {
    const now = g.mark === 'have' ? '' : requested(g.id) || underWay(g.id), on = d.chosen.has(g.id) && g.mark !== 'have', can = get && g.mark !== 'have' && !requested(g.id);
    return keyed(g.id, html`<div class="release-card"><button type="button" class="album" data-choose="${g.id}" aria-pressed="${can ? String(on) : nothing}" ?disabled=${live(!can)}>${art(front(g.id))}<i class="tick">${icon('check')}</i><span><b>${g.title}</b><span class="${!on && !now && g.mark === 'incomplete' ? 'warn' : 'muted'}">${[g.date.slice(0, 4), on ? 'Selected' : now || MARKS[g.mark]].filter(Boolean).join(' · ')}</span></span></button>
      <button type="button" class="songs-link" data-group="${g.id}">See songs<span class="sr-only">: ${g.title}</span></button></div>`);
  };
  const shown = form.which === 'lacking' ? some.filter(g => g.mark !== 'have') : some;
  return html`<div class="head artist ${chosen.length ? 'chosen' : ''}"><span class="art face">${icon('person')}${d.picture && !lost.has(d.picture) ? html`<img alt="" ?hidden=${live(false)} src="${d.picture}">` : nothing}</span><div><h2>${d.artist.name}</h2><p class="muted">${`${[about(d.artist), d.time ? `list of ${day(d.time)}` : ''].filter(Boolean).join(' · ')} · `}<button type="button" class="inline" data-fresh>Check MusicBrainz again</button></p></div>
      ${listenTo(d.artist)}${get && lacking.length ? button(every ? 'Select none' : lacking.length === 1 ? 'Select the one you lack' : `Select all ${lacking.length} you lack`, 'outline', {'data-selectall': kind}) : nothing}${get && kind ? button(chosen.length ? `Download ${plural(chosen.length, word)}` : `Choose ${word}s to download`, 'primary', {'data-getmany': true}, {off: !chosen.length}) : nothing}</div>
    ${kind ? html`<div class="bar">${tabs('Kinds of releases', kinds.map(name => [name, `#discover/${d.artist.id}/${name}`, name, d.groups.filter(g => g.kind === name).length]), kind)}<select class="select" id="which" aria-label="Which ones"><option value="all">All</option><option value="lacking">Not in library</option></select></div>
      ${shown.length ? html`<div class="covers">${kept(shown.map(card))}</div>` : html`<p class="muted">You have all of these.</p>`}` : html`<p class="muted">MusicBrainz lists no releases of this artist.</p>`}`;
}

const listenTo = (artist, name) => button(player?.key === `artist ${artist.id}` ? 'Stop' : 'Listen', 'outline', {'data-listen': artist.id, 'aria-busy': awaited(`artist ${artist.id}`) && 'true'}, {name});
const showAlbums = (id, name, variant = 'outline') => button('Show albums', variant, {'data-artist': id}, {name});
const hiding = (kind, id, name) => JSON.stringify({kind, id, name});
// Before a search: what is new from the artists of the library, and who fits them.
function forYou() {
  if (!music) return LOADING;
  const part = (title, about, action, rows) => html`<section class="section"><div class="title"><h2>${title}</h2><span class="muted">${about}</span>${action}</div>${rows}</section>`;
  const news = music.releases.map(r => {
    const now = requested(r.id) || underWay(r.id), facts = [r.artist, upper(NOUNS[r.kind]), dated(r.date), r.announced ? 'Not out yet' : now || (r.mark ? 'Incomplete in library' : '')];
    return item({key: r.id, src: front(r.id), title: r.title, status: facts.filter(Boolean).join(' · '), name: by(r.title, r.artist), actions: name => [hasKey() && !r.announced && !now ? button('Download', music.releases.length > 1 ? 'outline' : 'primary', {'data-getnew': r.id}, {name}) : '',
      showAlbums(r.artist_id, name), button('Hide', 'ghost', {'data-hidemusic': hiding('release', r.id, by(r.title, r.artist))}, {name})]});
  });
  const fitting = music.artists.map(a => item({key: a.id, src: '#person', title: a.name, status: [`You have ${list(a.because)}`, a.about].filter(Boolean).join(' · '), actions: name => [listenTo(a, name), showAlbums(a.id, name),
    button('Save for later', 'outline', {'data-hidemusic': hiding('saved', a.id, a.name)}, {name}), button('Not for me', 'ghost', {'data-hidemusic': hiding('artist', a.id, a.name)}, {name})]}));
  const look = (path, label, now, variant) => button(asking === path ? now : label, variant, {'data-askmusic': path});
  return html`${part('New from your artists', music.looked ? `Checked: ${moment(music.looked)}` : 'Not checked yet', look('new', 'Look now', 'Looking…', 'outline'),
      news.length ? kept(news) : html`<p class="muted">${music.looked ? 'They brought out nothing in the last 90 days that you lack. groovedex looks once a day.' : 'What they brought out in the last 90 days and you lack comes here.'}</p>`)}
    ${part('Artists you may like', music.asked ? 'What people hear together with your artists, from ListenBrainz' : '', music.asked ? look('suggest', 'Ask again', 'Asking…', 'outline') : '',
      !music.asked ? html`<p class="muted">groovedex can ask ListenBrainz, a free service, what people hear together with your artists. It sends the MusicBrainz IDs of up to 50 of your artists, and nothing else about you or your music.</p><div class="actions">${look('suggest', 'Find artists', 'Asking…', 'primary')}</div>`
        : fitting.length ? kept(fitting) : html`<p class="muted">ListenBrainz knows no other artist that fits.</p>`)}
    ${section('Saved for later', 'Artists to come back to', music.saved.map(a => item({key: a.id, src: '#person', title: a.name, actions: name => [listenTo(a, name), showAlbums(a.id, name), button('Remove', 'ghost', {'data-showmusic': hiding('saved', a.id, a.name)}, {name})]})))}
    ${section('Hidden by you', 'These stay off the lists', music.hidden.map(h => item({key: h.id, src: null, title: h.name, status: h.kind === 'artist' ? 'Artist' : 'Release', actions: name => [button('Show again', 'ghost', {'data-showmusic': hiding(h.kind, h.id, h.name)}, {name})]})))}`;
}

// The albums that the library lacks, of all its artists. MusicBrainz takes one request a second, so only on request.
function lackingAlbums() {
  const r = state.results?.lacking, running = job.running && job.title === 'lacking', rows = (r?.albums || []).filter(g => !albumOf(g.artist, g.title));
  const row = g => item({key: g.id, src: front(g.id), title: g.title, status: [upper(NOUNS[g.kind]), g.date.slice(0, 4), underWay(g.id)].filter(Boolean).join(' · '), name: by(g.title, g.artist), actions: name => [
    hasKey() && !underWay(g.id) ? ask({tool: 'discography', artist: g.artist_id, albums: [g.id], title: by(g.title, g.artist), art: front(g.id)}, 'Download', 'outline', name) : '', showAlbums(g.artist_id, name, 'ghost')]});
  const found = () => html`<p class="muted">${`${moment(r.when)} · ${plural(rows.length, 'release')}`}</p>
    ${kept(Object.entries(Object.groupBy(firstOf('albums you lack', rows), g => g.artist)).map(([artist, groups]) => keyed(artist, section(artist, plural(groups.length, 'release'), groups.map(row)))))}${rest('albums you lack', rows)}`;
  return html`${tool('lacking', 'Look for them', 'Asks MusicBrainz for the albums of all artists in your library, about one artist a second at the first time. The answers are kept for 30 days.', [['eps', 'EPs too'], ['singles', 'Singles too']], 'Look')}
    ${running ? waiting('Asking MusicBrainz. You can close this page.') : !r ? nothing : rows.length ? found() : empty('check', 'You lack nothing', 'Your library has all albums of its artists that MusicBrainz knows.')}`;
}
