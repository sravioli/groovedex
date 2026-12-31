// What groovedex said, what the person does with it, and questions about both that the sections share. It draws nothing.
// Another module reads a value here, but only `set` changes it.
import uFuzzy from './ufuzzy.js';

export let state = null;
export let job = {waiting: [], lines: []};
export let downloads = {};
export let recent = null; // Artists. `null`: not read yet.
export let disco = null;  // The search in Discover, or the artist that is open there.
export let music = null;  // What Discover shows before a search.
export let asking = '';   // Which list of it is asked for.
export let player = null;
export let match = null;  // The releases to choose from.
export const set = {
  state: now => state = now,
  job: now => job = now,
  downloads: now => downloads = now,
  recent: now => recent = now,
  disco: now => disco = now,
  music: now => music = now,
  asking: now => asking = now,
  player: now => player = now,
  match: now => match = now,
  starting: now => starting = now,
  sending: now => sending = now,
  coversAt: now => coversAt = now,
  done: now => done = now,
  checked: now => checked = now,
};
export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
export const clock = s => s ? `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}` : '';
export const runsFor = s => { const all = Math.round(s / 60), rest = all % 60; return all < 60 ? `${all} min` : `${Math.floor(all / 60)} h${rest ? ` ${rest} min` : ''}`; };
export const upper = s => s.charAt(0).toUpperCase() + s.slice(1);
export const list = words => new Intl.ListFormat('en').format(words);
export const day = seconds => new Date(seconds * 1000).toLocaleDateString('en-GB', {day: 'numeric', month: 'long', year: 'numeric'});
export const size = n => n > 1e9 ? `${(n / 1e9).toFixed(1)} GB` : `${Math.ceil(n / 1e6)} MB`;
export const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const key = (artist, album) => `${artist}\n${album}`.toLowerCase();
export const form = {};           // What the person typed, by input id: a redraw puts it back.
export const edited = new Set();  // The settings that the person changed and has not saved.
export const mistakes = {};       // What is wrong with a setting, by input id, until its value is changed.
export const lost = new Set();    // Pictures that do not exist.
export const unfolded = new Set(); // What the person opened: "More options" of a tool, the songs of an album.
export const ticks = new Map();   // Duplicate albums ticked or unticked by hand, by folder.
export let starting = false;      // A task was asked for, and groovedex has not answered yet.
export let sending = [];          // The same for downloads.
// The repair that groovedex starts by itself gives way to what the person asks for.
export const busy = () => job.running && job.title !== 'Repair' || starting;
// Two requests for the same thing: their title and picture do not count.
const core = ({title, art, error, ...body}) => body;
export const like = (a, b) => !!a && !!b && same(core(a), core(b));
// The downloads that wait, with those just asked for: the page shows them at once.
export const queued = () => [...job.waiting, ...sending.filter(s => !like(s, job.request) && !job.waiting.some(w => like(w, s)))];
// What a download gets, by the IDs that groovedex answers with in `job.asked`. "Download all" names no song.
export const wants = r => r.albums || (r.songs?.length ? r.songs : [r.folder || (r.suspects ? 'suspects' : 'missing')]);
export const requested = id => ({searching: 'Searching…', queued: 'Queued'})[job.asked?.[id]] || (sending.some(r => !isImport(r) && wants(r).includes(id)) ? 'Queued' : '');
// The tasks of the last queue that failed, if one box cannot tell of them: several, or one before the task that was stopped.
export const failures = () => !job.running && (job.failures?.length > 1 || job.stopping) ? job.failures || [] : [];
export const stuck = () => job.stuck || []; // Requests of an earlier start that cannot start now, with the reason.
export const songName = s => `${s.title}, ${s.album}`; // The same song may be on two albums.
export const by = (album, artist) => artist ? `${album} by ${artist}` : album;
export let coversAt = 0;  // The browser keeps a picture for minutes: a new cover needs a new address.
export const cover = album => `/cover?id=${album.id}${coversAt ? `&at=${coversAt}` : ''}`;

// ---- What the library lacks
export const hasKey = () => state.settings.values.slskd_key;
// By their names, made once for each answer of groovedex: long lists ask for each of their rows.
const byNames = new WeakMap();
export function albumOf(artist, album) {
  let all = byNames.get(state.albums);
  if (!all) byNames.set(state.albums, all = new Map(state.albums.toReversed().map(a => [key(a.artist, a.album), a]))); // Of two with the same names, the first.
  return all.get(key(artist, album));
}
const bits = song => parseInt(song.quality) || 0; // "24/96"; 0 for "MP3".
// "16/44.1" in words, where there is room: "16-bit, 44.1 kHz". "MP3" stays.
export const inWords = quality => quality.replace(/^(\d+)\/([\d.]+)$/, '$1-bit, $2 kHz');
export const allInWords = quality => quality.split(', ').map(inWords).join(' and '); // Of several songs.
// For a screen reader: MusicBrainz says `ita`, a page `it`. Empty is unknown, and not English as the page around it.
export const spoken = language => { try { return ['', 'mul', 'zxx'].includes(language ?? '') ? '' : Intl.getCanonicalLocales(language)[0]; } catch { return ''; } };
export const nameOf = a => `${a.artist} - ${a.album}`; // As in no-hires.txt.
export const under = a => a.songs.some(song => bits(song) < 24);
export const suspects = () => state.suspects.filter(s => !s.ok);
export const low = () => state.albums.filter(a => under(a) && !state.noHires.includes(nameOf(a)));
// Per album: the missing track numbers, and the titles as far as "Find missing songs" found them.
export function missing() {
  const rows = new Map();
  for (const a of state.albums) if (a.holes.length) rows.set(key(a.artist, a.album), {artist: a.artist, album: a.album, holes: a.holes, songs: [], search: a.search, of: a});
  for (const s of state.wanted) {
    const id = key(s.artist, s.album), of = albumOf(s.artist, s.album);
    if (!rows.has(id)) rows.set(id, {artist: s.artist, album: s.album, holes: [], songs: [], search: of?.search, of});
    rows.get(id).songs.push(s);
  }
  return [...rows.values()];
}
export const lacks = row => row.songs.length || row.holes.length;
export const stops = notes => notes.join(' ').match(/stops at ([\d.]+) kHz/)?.[1];
export const why = s => stops(s.notes) ? `the sound stops at ${stops(s.notes)} kHz` : s.notes.join('; ');
export const failed = d => ['held', 'partial', 'failed'].includes(d?.state);
const again = d => d.songs ? ` groovedex looks for another copy within ${d.again ? 'the hour' : 'a day'}.` : '';
export const progress = d => ({
  active: () => `Downloading · ${d.songs ? `${d.songs - d.left} of ${plural(d.songs, 'song')}` : `${d.percent}%`}${d.checking ? ` · ${d.checking} in the virus check` : ''}`,
  checking: () => `Downloaded, in the virus check${d.songs ? ` · ${d.songs - d.checking} of ${plural(d.songs, 'song')} through` : ''}`,
  held: () => (d.songs ? `${plural(d.left, 'song')} did not come out of the virus check.` : 'Did not come out of the virus check.') + again(d),
  partial: () => `${plural(d.left, 'song')} did not arrive.${again(d)}`,
  failed: () => `The download failed.${again(d)}`,
  done: () => 'Downloaded, look in the Inbox'})[d.state]();
export const titles = row => row.songs.length ? row.songs.map(s => s.title + (downloads[s.id] ? ` (${progress(downloads[s.id]).toLowerCase()})` : '')).join(', ')
  : `${row.holes.length === 1 ? 'Track' : 'Tracks'} ${row.holes.join(', ')}. A search finds the titles. It leaves out live songs, and those you have on another album.`;
const songBy = id => state.suspects.find(s => s.id === id) || state.wanted.find(s => s.id === id);
// The automatic import: when it takes a folder, as the lists say it.
const hour = seconds => new Date(seconds * 1000).toLocaleTimeString('en-GB', {hour: '2-digit', minute: '2-digit'});
export const moment = seconds => { const days = Math.round((new Date(seconds * 1000).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 864e5); return `${{'-1': 'Yesterday', 0: 'Today', 1: 'Tomorrow'}[days] || day(seconds)}, ${hour(seconds)}`; };
const within = seconds => moment(seconds).replace(/^[A-Z]/, c => c.toLowerCase()).replace(',', ' at'); // Inside a sentence. A month keeps its capital.
export function turn(w) {
  if (!w.auto) return '';
  const minutes = Math.ceil((w.auto.at - Date.now() / 1000) / 60), soon = minutes <= 0 ? 'at the next look' : w.auto.tried ? within(w.auto.at) : `in about ${plural(minutes, 'minute')}, if nothing new arrives`;
  return w.auto.tried ? `tried by itself, again ${soon}` : `${w.skipped ? 'tries again by itself ' : ''}${soon}`;
}
export const front = id => `https://coverartarchive.org/release-group/${encodeURIComponent(id)}/front-250`;
// A download as the lists show it: an album has the ID of its release group.
export function shownDownload(id, d) {
  const s = d.songs ? null : songBy(id), a = s && albumOf(s.artist, s.album), artist = d.songs ? d.artist : s?.artist || id.split(' / ')[0]; // A song of a playlist is in no list.
  return {title: by(d.title, artist), words: [artist, d.title].filter(Boolean).join(' '), art: d.songs ? /^[0-9a-f-]{36}$/.test(id) ? front(id) : '' : a ? cover(a) : ''};
}
export const broken = () => downloads.error ? [] : Object.entries(downloads).filter(([, d]) => failed(d));
export const retryOf = ([id, d]) => { const {title, art} = shownDownload(id, d); return {...(d.songs ? {tool: 'repair', albums: [id]} : {tool: 'download', songs: [id]}), title, art}; };
// The folders to import. groovedex says which ones are ready; those just asked for are not.
export const arrived = () => { const asked = new Set([job.running && job.request, ...queued()].flatMap(r => r?.folders || [])); return state.waiting.filter(w => w.ready && !w.folders.some(folder => asked.has(folder))); };
export const hurt = w => w.damaged?.length > 0; // It has damaged songs.
export const ready = () => arrived().filter(w => !w.skipped && !hurt(w));
// The import that runs: a bar for each album. The steps take turns, so the bar counts steps, not seconds.
export const isImport = request => request?.tool === 'import';
export const importsWaiting = () => queued().filter(isImport);
export const importing = () => job.running && job.albums || []; // An older groovedex does not send them.
export const names = {}; // By folder, with the album that its songs are for: an imported one is no longer in the state.
// The path of a folder without what all of them begin with. The name of the source folder says which one, if there are several.
export function fromSource(path) {
  const all = state.sources.map(s => s.path.replace(/\/$/, '')), of = all.filter(source => path.startsWith(`${source}/`)).sort((a, b) => b.length - a.length)[0];
  return of === undefined ? path : path.slice((all.length > 1 ? of.lastIndexOf('/') : of.length) + 1);
}
export const rowName = w => by(w.joins && w.extra.length === 1 ? w.extra[0] : w.album || w.name, w.artist);
// The pictures of the artists, by ID. Only with the setting: one after another, as the services take one request a second.
export const pictures = {};
// The kinds of MusicBrainz that are worth a mark: the mark, and the filter.
export const KINDS = {live: ['Live', 'Live albums'], ep: ['EP', 'EPs'], single: ['Single', 'Singles'], compilation: ['Compilation', 'Compilations'], soundtrack: ['Soundtrack', 'Soundtracks'], remix: ['Remixes', 'Remixes'], demo: ['Demo', 'Demos']};
export const kindsOf = a => a.types.filter(type => KINDS[type]).map(type => KINDS[type][0]);

// How a search compares: “Don’t” and “Jay‐Z” from MusicBrainz have marks that no keyboard has. `ALIKE` in query.py does the same.
const PLAIN = {'‘': "'", '’': "'", 'ʼ': "'", '′': "'", '“': '"', '”': '"', '„': '"', '″': '"', '‐': '-', '‑': '-', '–': '-', '—': '-', '−': '-'};
const LETTERS = {ø: 'o', ł: 'l', đ: 'd', æ: 'ae', œ: 'oe', ß: 'ss'};  // An accent comes off by itself, these do not.
export function asTyped(text) {
  const low = (text || '').toLowerCase();
  if (!/[^\0-\x7f]/.test(low)) return low; // Nothing below is in it, and a search asks for each song of the library.
  return low.replace(/[‘’ʼ′“”„″‐‑–—−]/g, mark => PLAIN[mark]).normalize('NFD').replace(/\p{M}/gu, '').replace(/[øłđæœß]/g, letter => LETTERS[letter]);
}
// Where nothing has the words as they were typed: one wrong letter in each word is forgiven, and any order. All alphabets.
const fuzzy = new uFuzzy({unicode: true, interSplit: "[^\\p{L}\\d']+", intraSplit: '\\p{Ll}\\p{Lu}', intraBound: '\\p{L}\\d|\\d\\p{L}|\\p{Ll}\\p{Lu}', intraChars: "[\\p{L}\\d']", intraContr: "'\\p{L}{1,2}\\b", intraMode: 1, intraIns: 1, intraSub: 1, intraTrn: 1, intraDel: 1});
// The places in `texts` of those that are close. Both `asTyped`.
export const closeTo = (words, texts) => new Set(fuzzy.search(texts, words, 3)[0] || []);
// For a few rows: asks whether one of the values has the words. `lists` gets the question and gives what fits: once more with close ones if that is nothing.
export function fitting(words, lists) {
  const exact = lists((...values) => values.some(v => asTyped(v).includes(words)));
  return !words || exact.some(one => typeof one === 'object' && one.length !== 0) ? exact : lists((...values) => closeTo(words, [asTyped(values.join(' '))]).size > 0);
}
// A search with a field, such as year:1999, is for groovedex. Plain words are looked for here.
export const fieldSearch = () => { const words = (form.find || '').trim(); return /(^|[\s,^-])\w+:\S/.test(words) ? words : ''; };
export const fieldQuery = (field, value) => `${field}:"${value.replace(/[\\"]/g, '\\$&')}"`;
export const PATHS = {album: id => `/api/album?id=${encodeURIComponent(id)}`, search: words => `/api/search?q=${encodeURIComponent(words)}`, stats: words => `/api/stats?q=${encodeURIComponent(words)}`};
export const answers = {}; // By the names in PATHS: what a page has asked for, {path, data, last, old}. `last`: the answer before, to show until the new one comes. `old`: the library may have changed.
export const answered = (name, value) => answers[name]?.path === PATHS[name](value) ? answers[name].data : null;

// What the player can play, and the buttons for it.
export const songAt = (title, artist, quality, at, album) => ({title, artist, quality, album, url: `/audio?${at}`}); // `album`: its name, and its number in the library or its cover.
export const awaited = key => player?.key === key && !player.songs.length; // groovedex still looks for the songs.
export const plays = song => !player?.compare && player?.songs[player.at]?.url === song.url;
export const songsIn = a => a.songs.map(s => songAt(s.title, s.artist || a.artist, s.quality, `id=${s.id}`, {id: a.id, name: a.album}));
export const suspectSong = s => songAt(s.title, s.artist, s.quality, `id=${s.item}`, {id: s.album_id, name: s.album});
export const nowOn = (f, r) => ({id: f.now_id && state.albums.find(a => a.songs.some(s => s.id === f.now_id))?.id, name: r.album}); // Where the file is that took its place.
export const oldSong = (f, r) => songAt(f.title, r.artist, f.quality, `replaced=${encodeURIComponent(f.path)}`, nowOn(f, r));
// Someone that a list of Discover names.
export const artistOf = id => {
  const lack = state.results?.lacking?.albums.find(g => g.artist_id === id), r = music?.releases.find(r => r.artist_id === id), a = music && [...music.artists, ...music.saved].find(a => a.id === id);
  return [...(disco?.artists || []), ...(recent || [])].find(a => a.id === id) || a && {id, name: a.name, details: a.about ? [a.about] : []}
    || r && {id, name: state.albums.find(a => a.artistId === id)?.artist || r.artist, details: []} || lack && {id, name: lack.artist, details: []};
};
export const dated = value => value.length > 7 ? day(new Date(`${value}T12:00`) / 1000) : new Date(`${value}-15T12:00`).toLocaleDateString('en-GB', {month: 'long', year: 'numeric'});

export const NOUNS = {Albums: 'album', EPs: 'EP', Singles: 'single', Live: 'live album', Compilations: 'compilation', Other: 'release'};
export const about = artist => artist.details.map(v => /^X?[A-Z]{2}$/.test(v) ? country(v) : v).join(', ');
export const onItsWay = id => !!requested(id) || ['active', 'checking'].includes(downloads[id]?.state);
export const chosenGroups = () => disco.groups.filter(g => disco.chosen.has(g.id) && g.mark !== 'have' && !onItsWay(g.id));
// Neither in the library, nor in the Inbox, nor on their way.
export const lackingGroups = kind => disco.groups.filter(g => g.kind === kind && !g.mark && !onItsWay(g.id));

// The source folders that were imported before, and any other folder.
export let done = null;

export const ago = seconds => { const minutes = Math.max(0, Math.round(Date.now() / 60000 - seconds / 60)); return minutes < 60 ? `${plural(minutes, 'minute')} ago` : within(seconds); };

// The playlist that was checked last. groovedex keeps it, so it can be checked again after an import.
export let checked = null;
export const few = names => names.length > 5 ? `${names.slice(0, 4).join(', ')} and ${names.length - 4} more` : list(names);

export function country(code) {
  if (code === 'XW') return 'Worldwide';
  if (code === 'XE') return 'Europe';
  try { return new Intl.DisplayNames('en', {type: 'region'}).of(code); } catch { return code; }
}
// The languages of Microsoft Translator that many people read. `config.toml` takes any code.
export const LANGUAGES = 'af ar bg bn bs ca cs cy da de el en es et fa fi fil fr ga gl he hi hr hu hy id is it ja ka ko lt lv mk ms mt nb nl pl pt pt-PT ro ru sk sl sq sr-Cyrl sr-Latn sv sw ta te th tr uk ur vi zh-Hans zh-Hant'.split(' ');
export function languageName(code) { try { return new Intl.DisplayNames('en', {type: 'language'}).of(code); } catch { return code; } }
// That of the browser, for a person who has not chosen one: zh-TW is zh-Hant.
export function ownLanguage() {
  const own = globalThis.navigator?.language || 'en', {language, script} = new Intl.Locale(own).maximize();
  return [own, `${language}-${script}`, language].find(code => LANGUAGES.includes(code)) || 'en';
}
export const isKey = name => typeof state.settings.values[name] === 'boolean'; // Of a secret, the page only knows whether it is set.
export const RESULTS = {dedupe: '#library/duplicates', check: '#library/checked', diff: '#library/compared', listenbrainz: '#playlists/listenbrainz', lacking: '#discover/lacking', concert: '#playlists/concert'};

export const options = prefix => Object.fromEntries(Object.entries(form).filter(([k]) => k.startsWith(prefix + '-')).map(([k, v]) => [k.slice(prefix.length + 1), v]));
