// The player at the side, and the lyrics of the song that plays. <audio> stays in index.html: nothing here makes it again.
// One player, for songs of the library, replaced files and previews. It stays while the page is redrawn. The last press counts.
// `key`: what was started, for its button. `compare`: the two songs are an old file and the present one.
import {html, nothing, render} from './lit.js';
import {by, clock, cover, ownLanguage, player, set, songAt, songsIn, spoken, state} from './state.js';
import {$, art, button, kept, keyed} from './parts.js';
import {call, draw, fail, getJob, hold, say} from './page.js';
export function play(key, songs, at = 0, compare = false) { set.player({key, songs, at, compare}); playSong(); }
// `find` asks groovedex for the songs. Until it answers, the button says "Stop".
async function playLater(key, find, none) {
  closePlayer();
  const mine = set.player({key, songs: [], at: 0});
  draw();
  let problem = '';
  try { mine.songs = await find(); } catch (error) { problem = error.message; }
  if (player !== mine) return;
  if (mine.songs.length) return playSong();
  closePlayer();
  if (problem) fail(problem); else say(none);
}
export const listen = artist => playLater(`artist ${artist.id}`, async () =>
  (await call('/api/listen', {artist: artist.id})).songs.map(song => ({...song, artist: artist.name, quality: 'Preview'})), `There is no preview of ${artist.name}`);
export const hearFolder = w => playLater(`folder ${w.folders[0]}`, async () => (await call('/api/songs', {folders: w.folders})).songs.map(s =>
  songAt(s.title, s.artist, s.quality, `folder=${encodeURIComponent(s.folder)}&file=${encodeURIComponent(s.file)}`, {name: w.album || w.name, cover: `/cover?folder=${encodeURIComponent(s.folder)}`})), `There is no song to play in ${w.name}`);
export const hearPlaylist = name => playLater(`playlist ${name}`, async () => {
  const here = new Map(state.albums.flatMap(a => { const all = songsIn(a); return a.songs.map((s, i) => [s.id, all[i]]); }));
  return (await call('/api/playlist-songs', {name})).songs.map(id => here.get(id)).filter(Boolean);
}, `No song of “${name}” is in your library`);
function playSong() {
  const song = player.songs[player.at], name = by(song.title, song.artist), last = player.compare || player.at + 1 >= player.songs.length;
  const about = [player.compare ? ['Old file', 'Present file'][player.at] : '', song.quality].filter(Boolean).join(' · '), leaves = last && document.activeElement === $('player-next');
  $('player').hidden = false;
  const {album} = song, goal = album?.id ? `#album/${album.id}` : '';
  $('player-song').textContent = song.title;
  $('player-artist').textContent = song.artist;
  $('player-album').textContent = album?.name || '';
  for (const id of ['player-song', 'player-album']) if (goal) $(id).href = goal; else $(id).removeAttribute('href');
  const picture = album?.cover || goal && cover(album);
  render(kept([keyed(picture, art(picture))]), $('player-art')); // Songs of one album share it.
  $('player-about').textContent = about;
  $('player-next').disabled = last;
  $('player-switch').hidden = !player.compare;
  $('player-lyrics').hidden = song.quality === 'Preview';
  if (leaves) $('player-toggle').focus();
  $('live').textContent = `Playing: ${name}, ${about}`;
  $('audio').src = song.url;
  if (!player.moving) $('audio').play().catch(() => {}); // The browser may want another press first.
  if (lyrics) song.quality === 'Preview' ? hideLyrics() : showLyrics();
  draw();
}
export const togglePlay = () => { if ($('audio').paused) $('audio').play().catch(() => {}); else $('audio').pause(); };
// The space bar plays and pauses, whatever has the focus: Enter presses a button. Not where a space is written or ticks a box.
function spaceKey(event) {
  const {tagName, type, value} = event.target;
  if (!player || event.key !== ' ' || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
  if (tagName === 'SELECT' || ['checkbox', 'radio'].includes(type) || (tagName === 'TEXTAREA' || tagName === 'INPUT' && type !== 'range') && value) return;
  event.preventDefault(); // Also on `keyup`, or Firefox presses the button.
  if (event.type === 'keydown' && !event.repeat) togglePlay();
}
// As players do: first back to the start of the song, then to the one before.
export function songBefore() {
  if (!player) return;
  if (player.compare || !player.at || $('audio').currentTime > 3) $('audio').currentTime = 0; else { player.at--; playSong(); }
}
export function nextSong() { if (player && ++player.at < player.songs.length) playSong(); else closePlayer(); }
// The other file from the same position. Until that is loaded, the audio element knows no position.
export function switchFile() {
  const audio = $('audio');
  if (!player.moving) player.moving = {to: audio.currentTime, paused: audio.paused && !audio.ended};
  player.at = 1 - player.at;
  playSong();
}
function goOn() {
  if (!player?.moving) return;
  const audio = $('audio'), {to, paused} = player.moving;
  player.moving = null;
  if (to < audio.duration) audio.currentTime = to;
  if (!paused) audio.play().catch(() => {});
}
export function closePlayer() {
  if (!player) return;
  set.player(null);
  hideLyrics();
  if ($('player').contains(document.activeElement)) $('view').focus({preventScroll: true});
  $('player').hidden = true;
  $('audio').pause(); $('audio').removeAttribute('src'); $('audio').load(); // Ends its connection too.
  draw();
}
const slide = (input, part) => input.style.setProperty('--slider-value', `${part * 100}%`);
function showTime() {
  const audio = $('audio'), at = $('player-at'), long = Number.isFinite(audio.duration) ? audio.duration : 0, now = clock(audio.currentTime) || '0:00', all = clock(long) || '0:00';
  at.max = Math.ceil(long);
  at.value = audio.currentTime;
  slide(at, long && audio.currentTime / long);
  at.setAttribute('aria-valuetext', `${now} of ${all}`);
  $('player-now').textContent = now;
  $('player-long').textContent = all;
}
function showPlaying() {
  const paused = $('audio').paused;
  $('player-toggle').setAttribute('aria-label', paused ? 'Play' : 'Pause');
  document.body.toggleAttribute('data-playing', !paused); // The icon of the button, and the bars of the song.
}
function showVolume() {
  const {muted, volume} = $('audio'), silent = muted || !volume;
  $('player-volume').value = muted ? 0 : volume * 100;
  slide($('player-volume'), muted ? 0 : volume);
  $('player-mute').setAttribute('aria-pressed', muted);
  $('player-sound').setAttribute('href', silent ? '#i-mute' : '#i-sound');
}

// The lyrics of the song that plays, in place of the page. `lyrics`: null while they are closed; `at`: the line that is sung; `shown`: the line that was scrolled to. `reading`: when the person last moved in them.
export let lyrics = null;
let frame = 0, reading = 0;
const lyricsOf = (lines, translated = []) => !lines.length ? html`<p class="muted">This file has no lyrics. “Get lyrics” in <a href="#library/maintenance">Maintenance</a> looks for them.</p>` : lines.map(({at, parts}, i) => {
  const words = [...parts.map(([from, text]) => html`<span data-from="${from ?? nothing}">${text}</span>`), ...(translated[i] ? [html`<small lang="${state.settings.values.translate_to || ownLanguage()}">${translated[i]}</small>`] : [])];
  return at === null ? html`<p>${words.length ? words : '\u00a0'}</p>` : html`<button type="button" data-line="${at}" aria-label="${words.length ? nothing : 'No words'}">${words.length ? words : html`<span>♪</span>`}</button>`;
});
const lineAt = (lines, now) => lines.findLastIndex(({at}) => at !== null && at <= now);
export async function showLyrics() {
  const song = player.songs[player.at], mine = lyrics = {lines: null, at: -1}, panel = $('lyrics');
  const words = () => state.settings.values.translator_key && mine.lines?.some(line => line.parts.length) ? button(mine.translated ? 'Hide the translation' : 'Translate', 'outline', {'data-translate': true}) : nothing;
  const show = content => render(html`<h1 class="sr-only">${`Lyrics of ${by(song.title, song.artist)}`}</h1>${words()}<div lang="${mine.language ?? nothing}" class="${mine.lines?.some(line => line.at !== null) ? 'timed' : ''}">${content}</div>`, panel);
  panel.hidden = false; $('view').inert = true; reading = 0;
  $('player-lyrics').setAttribute('aria-pressed', true);
  show(html`<p class="muted">Reading the lyrics…</p>`);
  let lines = [], language = '', problem = '';
  try { ({lines, language} = await call(song.url.replace('/audio', '/api/lyrics'))); } catch (error) { problem = error.message; }
  if (lyrics !== mine) return;
  mine.lines = lines; if (lines.length) mine.language = spoken(language); mine.url = song.url;
  mine.redraw = () => { show(lyricsOf(lines, mine.translated)); mine.shown = -1; followLyrics(); };
  show(problem ? html`<p class="muted">${`The lyrics cannot be read: ${problem}`}</p>` : lyricsOf(lines));
  if (problem || !lines.length) $('live').textContent = panel.querySelector('div').textContent;
  panel.scrollTo({top: 0, behavior: 'instant'}); // Not past the lines of the song before.
  followLyrics();
}
// Only after a press: the service gets the words, and counts them.
export async function translateLyrics() {
  const mine = lyrics, b = $('lyrics').querySelector('[data-translate]');
  if (!mine?.redraw) return;
  if (mine.translated) delete mine.translated;
  else {
    let wrong = '';
    await hold(b, async () => { try { mine.translated = (await call('/api/translate', {...Object.fromEntries(new URL(mine.url, 'http://127.0.0.1').searchParams), ...(state.settings.values.translate_to ? {} : {to: ownLanguage()})})).lines; } catch (error) { wrong = error.message; } });
    if (wrong) return fail(wrong);
    if (lyrics !== mine) return;
  }
  mine.redraw();
  $('lyrics').querySelector('[data-translate]')?.focus({preventScroll: true});
}
// From a line that was pressed.
export function singFrom(at) { reading = 0; $('audio').currentTime = at; }
export function hideLyrics() {
  if (!lyrics) return;
  lyrics = null;
  cancelAnimationFrame(frame);
  if ($('lyrics').contains(document.activeElement)) $('player-lyrics').focus();
  $('lyrics').hidden = true; $('view').inert = false;
  $('player-lyrics').setAttribute('aria-pressed', false);
}
// Lights the line and its words, and keeps the line in sight, unless the person reads elsewhere.
function followLyrics() {
  cancelAnimationFrame(frame);
  if (!lyrics?.lines) return;
  const audio = $('audio'), panel = $('lyrics'), now = audio.currentTime + .05, at = lineAt(lyrics.lines, now), rows = panel.querySelector('.timed')?.children;
  if (!rows) return;
  if (at !== lyrics.at) {
    rows[lyrics.at]?.removeAttribute('aria-current');
    lyrics.at = at;
    rows[at]?.setAttribute('aria-current', true);
  }
  if (rows[at] && at !== lyrics.shown && Date.now() - reading > 4000) {
    lyrics.shown = at;
    panel.scrollTo({top: rows[at].offsetTop - panel.clientHeight * .35});
  }
  if (rows[at]) for (const word of rows[at].children) word.classList.toggle('later', Number(word.dataset.from || 0) > now);
  if (!audio.paused) frame = requestAnimationFrame(followLyrics);
}
async function cannotPlay() {
  if (!player?.songs.length) return;
  const song = player.songs[player.at];
  closePlayer();
  try { await getJob(); } catch {} // Is it groovedex that is gone? Then the page says that.
  fail(song.quality === 'Preview' ? `The preview of “${song.title}” cannot be played. Try again.` : `“${song.title}” cannot be played: this browser does not know the format, or the file is gone.`);
}

$('audio').addEventListener('ended', () => { if (!player?.compare) nextSong(); });
$('audio').addEventListener('error', cannotPlay);
$('audio').addEventListener('loadedmetadata', goOn);
for (const name of ['timeupdate', 'durationchange', 'emptied', 'seeking']) $('audio').addEventListener(name, showTime);
for (const name of ['play', 'pause', 'emptied']) $('audio').addEventListener(name, showPlaying);
for (const name of ['playing', 'seeked']) $('audio').addEventListener(name, followLyrics);
$('audio').addEventListener('volumechange', showVolume);
for (const name of ['keydown', 'keyup']) document.addEventListener(name, spaceKey);
for (const name of ['wheel', 'touchmove', 'pointerdown', 'keydown', 'focusin']) $('lyrics').addEventListener(name, () => { reading = Date.now(); }, {passive: true});
