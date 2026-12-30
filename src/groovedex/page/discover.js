// The section Discover.
import {html, live, nothing} from './lit.js';
import {NOUNS, about, albumOf, allInWords, artistOf, asTyped, asking, awaited, by, chosenGroups, dated, day, disco, downloads, failed, fitting, form, front, hasKey, job, lackingGroups, list, lost, moment, music, onItsWay, player, plural, progress, recent, requested, state, unfolded, upper} from './state.js';
import {LOADING, art, ask, back, button, empty, finder, firstOf, head, icon, item, kept, keyed, noKey, rest, section, tabs, toLists, tool, waitNote, waiting, warning} from './parts.js';

const seeker = () => html`<form id="artist">${finder('artist-name', 'Search for an artist')}</form>`;
const lately = () => recent?.length ? html`<div class="actions ways lately" role="group" aria-label="Recent artists"><span class="muted">Recent</span>${recent.slice(0, 8).map(a => button(html`<span>${a.name}</span>`, 'outline', {'data-artist': a.id, title: a.details.join(', ')}))}</div>` : nothing;
const problem = (d, title) => empty('alert', title, d.error, button('Try again', 'outline', {'data-artistagain': true}));
// `came`: the list that an artist was opened from.
export function discoverPage(at = '', came = '#discover') {
  const [who, ...kindPath] = at.split('/'), tab = kindPath.join('/'), all = who === 'lacking', d = disco || {};
  if (who && !all) return artistPage(d.artist?.id === who ? d : {artist: artistOf(who)}, tab, came);
  const page = content => html`${head('Discover', 'Find what an artist has made and get the albums you lack', seeker())}${lately()}${noKey()}${content}`;
  const parts = () => tabs('Discover', [['', '#discover', 'For you'], ['lacking', '#discover/lacking', 'Albums you lack']], all ? who : '');
  if (all) return page(html`${parts()}<h2 class="sr-only">Albums you lack</h2>${waitNote()}${lackingAlbums()}`);
  if (d.artist || !d.loading && !d.error && !d.artists) return page(html`${parts()}${forYou()}`);
  return page(d.loading ? LOADING : d.error ? problem(d, 'The search did not work') : whichArtist(d.artists));
}

// The name is there from the first moment, also while MusicBrainz is asked and when it does not answer.
function artistPage(d, tab, came) {
  const top = html`<div class="bar">${back(came, came.endsWith('lacking') ? 'Albums you lack' : 'Discover')}${seeker()}</div>${lately()}`;
  if (!d.artist) return html`${top}${recent && music ? html`${head('Discover')}${empty('person', 'groovedex does not know this artist yet', 'Search for the name. The albums then come here.')}` : LOADING}`;
  return html`${top}${noKey()}${d.groups ? discography(d, tab) : html`${artistHead(d)}${d.error ? problem(d, 'MusicBrainz did not give the albums') : LOADING}`}`;
}

function whichArtist(artists) {
  const alike = artists.filter(a => a.exact).length, own = a => state.albums.filter(album => album.artistId === a.id).length;
  if (!artists.length) return empty('search', 'MusicBrainz knows no such artist', 'Check the spelling, or try another name of the artist.');
  return section(alike > 1 ? `Which “${form['artist-name']}”?` : 'Which one?', alike > 1 ? `${alike} artists have this name` : 'No artist has exactly this name', artists.map(a => item({key: a.id, src: '#person', title: a.name,
    status: [about(a), own(a) ? `You have ${plural(own(a), 'album')}` : ''].filter(Boolean).join(' · '), actions: name => [button('Show albums', own(a) ? 'primary' : 'outline', {'data-artist': a.id}, {name})]})));
}

const MARKS = {incomplete: 'Incomplete in library', waiting: 'In the Inbox'};
// What happens to a release now, or an empty text.
const underWay = id => downloads[id] && downloads[id].state !== 'done' ? progress(downloads[id]) : '';
const artistHead = (d, actions = nothing, chosen = false) => html`<header class="head artist ${chosen ? 'chosen' : ''}"><div class="who"><span class="art face">${icon('person')}${d.picture && !lost.has(d.picture) ? html`<img alt="" ?hidden=${live(false)} src="${d.picture}">` : nothing}</span><div><h1>${d.artist.name}</h1><p class="muted">${[about(d.artist), d.time ? `list of ${day(d.time)}` : ''].filter(Boolean).join(' · ')}${d.groups ? html`${about(d.artist) || d.time ? ' · ' : ''}<button type="button" class="inline" data-fresh aria-busy="${d.loading ? 'true' : nothing}">${d.loading ? 'Asking MusicBrainz…' : 'Check MusicBrainz again'}</button>` : nothing}</p></div>${listenTo(d.artist)}</div>
  ${actions === nothing ? nothing : html`<div class="actions ${chosen ? 'chosen' : ''}">${actions}</div>`}</header>`;
function discography(d, tab) {
  const kinds = [...new Set(d.groups.map(g => g.kind))], kind = kinds.includes(tab) ? tab : kinds[0], get = hasKey();
  const some = d.groups.filter(g => g.kind === kind).toReversed(), chosen = chosenGroups(), lacking = lackingGroups(kind), every = lacking.length && lacking.every(g => d.chosen.has(g.id));
  const word = new Set(chosen.map(g => g.kind)).size > 1 ? 'release' : NOUNS[chosen[0]?.kind || kind], picked = new Set(chosen.map(g => g.id));
  const songs = g => html`<button type="button" class="songs-link" data-group="${g.id}">See songs<span class="sr-only">: ${g.title}</span></button>`;
  const card = g => {
    const year = g.date.slice(0, 4), own = g.mark === 'have' && (state.albums.find(a => a.id === g.library) || albumOf(d.artist.name, g.title));
    if (g.mark === 'have') {
      const inside = html`${art(front(g.id))}<span><b>${g.title}</b><span class="muted">${[year, 'In library', g.quality && allInWords(g.quality)].filter(Boolean).join(' · ')}</span></span>`;
      return keyed(g.id, html`<div class="release-card">${own ? html`<a class="album" href="#album/${own.id}">${inside}</a>` : html`<div class="album">${inside}</div>`}${songs(g)}</div>`);
    }
    const can = get && !onItsWay(g.id), on = picked.has(g.id), now = requested(g.id) || underWay(g.id), bad = !requested(g.id) && failed(downloads[g.id]);
    const words = [year, on ? 'Selected' : now || MARKS[g.mark]].filter(Boolean).join(' · ');
    return keyed(g.id, html`<div class="release-card"><button type="button" class="album" data-choose="${g.id}" aria-pressed="${can ? String(on) : nothing}" ?disabled=${live(!can)}>${art(front(g.id))}<i class="tick">${icon('check')}</i><span><b>${g.title}</b>${!on && bad ? warning(words, 'failed') : html`<span class="muted">${words}</span>`}</span></button>${songs(g)}</div>`);
  };
  const shown = form.which === 'lacking' ? some.filter(g => g.mark !== 'have') : some;
  const actions = get && kind ? html`${lacking.length ? button(every ? 'Select none' : lacking.length === 1 ? 'Select the one you lack' : `Select all ${lacking.length} you lack`, 'outline', {'data-selectall': kind}) : nothing}${button(chosen.length ? `Download ${plural(chosen.length, word)}` : `Choose ${word}s to download`, 'primary', {'data-getmany': true}, {off: !chosen.length})}` : nothing;
  return html`${artistHead(d, actions, chosen.length > 0)}${d.error ? html`<p class="bad">${icon('alert')}${d.error}</p><div class="actions">${button('Try again', 'outline', {'data-fresh': true})}</div>` : nothing}
    ${kind ? html`<div class="bar">${tabs('Kinds of releases', kinds.map(name => [name, `#discover/${d.artist.id}/${name}`, name, d.groups.filter(g => g.kind === name).length]), kind)}<select class="select" id="which" aria-label="Which ones"><option value="all">All</option><option value="lacking">Not in library</option></select></div>
      ${shown.length ? html`<div class="covers">${kept(shown.map(card))}</div>` : html`<p class="muted">You have all of these.</p>`}` : html`<p class="muted">MusicBrainz lists no releases of this artist.</p>`}`;
}

const listenTo = (artist, name) => button(player?.key === `artist ${artist.id}` ? 'Stop' : 'Listen', 'outline', {'data-listen': artist.id, 'aria-busy': awaited(`artist ${artist.id}`) && 'true'}, {name});
const showAlbums = (id, name, variant = 'outline') => button('Show albums', variant, {'data-artist': id}, {name});
export const hiding = (kind, id, name) => JSON.stringify({kind, id, name});
// Before a search: what is new from the artists of the library, and who fits them.
function forYou() {
  if (!music) return LOADING;
  const count = (rows, noun, words) => [rows.length ? plural(rows.length, noun) : '', words].filter(Boolean).join('. '), opened = unfolded.has('hidden music');
  const part = (title, about, action, rows) => html`<section class="section"><div class="title"><h2>${title}</h2><span class="muted">${about}</span>${action}</div>${rows}</section>`;
  const news = music.releases.map(r => {
    const bad = !requested(r.id) && failed(downloads[r.id]), now = requested(r.id) || underWay(r.id), facts = [r.artist, upper(NOUNS[r.kind]), dated(r.date), r.announced ? 'Not out yet' : bad ? '' : now || (r.mark ? 'Incomplete in library' : '')];
    return item({key: r.id, src: front(r.id), title: r.title, status: html`${facts.filter(Boolean).join(' · ')}${bad ? html`<br>${warning(now, 'failed')}` : nothing}`, name: by(r.title, r.artist), actions: name => [button('Hide', 'ghost', {'data-hidemusic': hiding('release', r.id, by(r.title, r.artist))}, {name}), showAlbums(r.artist_id, name),
      hasKey() && !r.announced && (bad || !now) ? button(bad ? 'Try again' : 'Download', music.releases.length > 1 ? 'outline' : 'primary', {'data-getnew': r.id}, {name}) : '']});
  });
  const alike = music.artists.map(a => item({key: a.id, src: '#person', title: a.name, status: [`You have ${list(a.because)}`, a.about].filter(Boolean).join(' · '), actions: name => [button('Not for me', 'ghost', {'data-hidemusic': hiding('artist', a.id, a.name)}, {name}), button('Save for later', 'outline', {'data-hidemusic': hiding('saved', a.id, a.name)}, {name}),
    showAlbums(a.id, name), listenTo(a, name)]}));
  const look = (path, label, now, variant) => button(asking === path ? now : label, variant, {'data-askmusic': path});
  return html`${toLists([['New from your artists', news.length], ['Artists you may like', alike.length], ['Saved for later', music.saved.length], ['Hidden by you', music.hidden.length]])}
    ${part('New from your artists', count(news, 'release', music.looked ? `Checked: ${moment(music.looked)}` : 'Not checked yet'), look('new', 'Look now', 'Looking…', 'outline'),
      news.length ? kept(news) : html`<p class="muted">${music.looked ? 'They brought out nothing in the last 90 days that you lack. groovedex looks once a day.' : 'What they brought out in the last 90 days and you lack comes here.'}</p>`)}
    ${part('Artists you may like', count(alike, 'artist', music.asked ? 'What people hear together with your artists, from ListenBrainz' : ''), music.asked ? look('suggest', 'Ask again', 'Asking…', 'outline') : '',
      !music.asked ? html`<p class="muted">groovedex can ask ListenBrainz, a free service, what people hear together with your artists. It sends the MusicBrainz IDs of up to 50 of your artists, and nothing else about you or your music.</p><div class="actions">${look('suggest', 'Find artists', 'Asking…', 'primary')}</div>`
        : alike.length ? kept(alike) : html`<p class="muted">ListenBrainz knows no other artist that fits.</p>`)}
    ${section('Saved for later', count(music.saved, 'artist', 'Here until you remove them'), music.saved.map(a => item({key: a.id, src: '#person', title: a.name, actions: name => [button('Remove', 'ghost', {'data-showmusic': hiding('saved', a.id, a.name)}, {name}), showAlbums(a.id, name), listenTo(a, name)]})))}
    ${music.hidden.length ? part('Hidden by you', `${['release', 'artist'].map(kind => [music.hidden.filter(h => h.kind === kind).length, kind]).filter(([n]) => n).map(([n, kind]) => plural(n, kind)).join(', ')}. These stay off the lists`, button(opened ? 'Close the list' : `Show ${music.hidden.length === 1 ? 'it' : `all ${music.hidden.length}`}`, 'outline', {'data-unfold': 'hidden music', 'aria-expanded': String(opened)}, {name: 'Hidden by you'}),
      opened ? kept(music.hidden.map(h => item({key: h.id, src: null, title: h.name, status: h.kind === 'artist' ? 'Artist' : 'Release', actions: name => [button('Show again', 'outline', {'data-showmusic': hiding(h.kind, h.id, h.name)}, {name})]}))) : nothing) : nothing}`;
}

// The albums that the library lacks, of all its artists. MusicBrainz takes one request a second, so only on request.
function lackingAlbums() {
  const r = state.results?.lacking, running = job.running && job.title === 'lacking', rows = (r?.albums || []).filter(g => !albumOf(g.artist, g.title)), words = asTyped(form.lack).trim();
  const [some] = fitting(words, fits => [rows.filter(g => fits(g.artist, g.title))]);
  const row = g => { const bad = !requested(g.id) && failed(downloads[g.id]), now = requested(g.id) || underWay(g.id), facts = [upper(NOUNS[g.kind]), g.date.slice(0, 4), bad ? '' : now].filter(Boolean).join(' · ');
    return item({key: g.id, src: front(g.id), title: g.title, status: html`${facts}${bad ? html`<br>${warning(now, 'failed')}` : nothing}`, name: by(g.title, g.artist), actions: name => [
      hasKey() && (bad || !now) ? ask({tool: 'discography', artist: g.artist_id, albums: [g.id], title: by(g.title, g.artist), art: front(g.id)}, bad ? 'Try again' : 'Download', 'outline', name) : '']}); };
  const found = () => html`<div class="bar">${finder('lack', 'Search albums you lack')}<p class="muted">${`${moment(r.when)} · ${plural(rows.length, 'release')}`}</p></div>
    ${!some.length ? empty('search', `Nothing fits “${words}”`, 'Check the spelling, or search for the artist at the top.', button('Clear the search', 'outline', {'data-clear': 'lack'}))
      : html`${kept(Object.entries(Object.groupBy(firstOf('albums you lack', some), g => g.artist)).map(([artist, groups]) => keyed(artist, section(artist, plural(groups.length, 'release'), groups.map(row), showAlbums(groups[0].artist_id, artist, 'ghost')))))}${rest('albums you lack', some)}`}`;
  return html`${tool('lacking', 'Look for them', 'Asks MusicBrainz for the albums of all artists in your library, about one artist a second at the first time. The answers are kept for 30 days.', [['eps', 'EPs too'], ['singles', 'Singles too']], 'Look')}
    ${running ? waiting('Asking MusicBrainz. You can close this page.') : !r ? nothing : rows.length ? found() : empty('check', 'You lack nothing', 'Your library has all albums of its artists that MusicBrainz knows.')}`;
}
