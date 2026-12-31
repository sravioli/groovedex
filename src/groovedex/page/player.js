// The player at the side, and the lyrics of the song that plays. <audio> stays in index.html: nothing here makes it again.
// One player, for songs of the library, replaced files and previews. It stays while the page is redrawn. The last press counts.
// `key`: what was started, for its button. `compare`: the two songs are an old file and the present one.
import {html, nothing, render} from './lit.js';
import {by, clock, cover, few, fieldQuery, ownLanguage, player, set, songAt, songsIn, spoken, state} from './state.js';
import {$, art, button, icon, kept, keyed} from './parts.js';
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
// The song before or after, without those that could not be played.
function near(step) {
  let at = player.at + step;
  while (player.bad?.has(at)) at += step;
  return player.songs[at] ? at : null;
}
function playSong() {
  const song = player.songs[player.at], name = by(song.title, song.artist), last = player.compare || near(1) === null;
  const about = [player.compare ? ['Old file', 'Present file'][player.at] : '', song.quality].filter(Boolean).join(' · '), leaves = last && document.activeElement === $('player-next');
  $('player').hidden = false;
  const {album} = song, goal = album?.id ? `#album/${album.id}` : '';
  const whole = goal && state.albums.find(a => a.id === album.id)?.artist === song.artist; // A guest has songs here, but no albums.
  $('player-song').textContent = song.title;
  $('player-song').title = '';
  render(goal ? html`<button type="button" data-search="${fieldQuery(whole ? 'albumartist' : 'artist', song.artist)}">${song.artist}<span class="sr-only">${`: all ${whole ? 'albums' : 'songs'}`}</span></button>` : html`<span>${song.artist}</span>`, $('player-artist'));
  $('player-album').textContent = album?.name || '';
  for (const id of ['player-song', 'player-album']) if (goal) $(id).href = goal; else $(id).removeAttribute('href');
  const picture = album?.cover || goal && cover(album);
  render(kept([keyed(picture, goal ? html`<a href="${goal}" tabindex="-1" aria-hidden="true">${art(picture)}</a>` : art(picture))]), $('player-art')); // Songs of one album share it.
  for (const id of ['player-about', 'player-which']) $(id).textContent = about; // One is shown: with little room the one below the artist.
  $('player').toggleAttribute('data-compare', !!player.compare);
  $('player-next').disabled = last;
  $('player-switch').hidden = !player.compare;
  $('player-lyrics').hidden = song.quality === 'Preview';
  if (leaves) $('player-toggle').focus();
  $('live').textContent = `Playing: ${name}, ${about}`;
  $('audio').src = song.url;
  if (!player.moving) $('audio').play().catch(() => {}); // The browser may want another press first.
  if (lyrics) song.quality === 'Preview' ? hideLyrics() : showLyrics();
  tellComputer(song, picture);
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
  const at = near(-1);
  if (player.compare || at === null || $('audio').currentTime > 3) $('audio').currentTime = 0; else { player.step = -1; player.at = at; playSong(); }
}
export function nextSong() {
  const at = player && near(1);
  if (at !== null) { player.step = 1; player.at = at; playSong(); }
}
// After the last song the player stays, at the start of that song.
function songEnded() {
  if (!player || player.compare) return;
  if (near(1) !== null) return nextSong();
  $('audio').pause(); $('audio').currentTime = 0;
}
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
  $('volume').hidePopover(); $('player').hidden = true;
  tellComputer();
  $('audio').pause(); $('audio').removeAttribute('src'); $('audio').load(); // Ends its connection too.
  draw();
}
// What plays, for the media keys and the computer's own controls.
function tellComputer(song, picture) {
  const session = globalThis.navigator?.mediaSession;
  if (!session) return;
  session.metadata = song ? new MediaMetadata({title: song.title, artist: song.artist, album: song.album?.name || '', artwork: picture ? [{src: picture}] : []}) : null;
  const keys = {play: () => $('audio').play().catch(() => {}), pause: () => $('audio').pause(), previoustrack: songBefore, nexttrack: $('player-next').disabled ? null : nextSong};
  for (const [name, does] of Object.entries(keys)) session.setActionHandler(name, song ? does : null);
  if (!song) session.setPositionState?.();
}
// The computer counts on by itself.
function tellPosition() {
  const {duration, currentTime} = $('audio');
  if (duration > 0 && duration < Infinity) globalThis.navigator?.mediaSession?.setPositionState?.({duration, position: Math.min(currentTime, duration)});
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
  $('player').querySelectorAll('.sound').forEach(use => use.setAttribute('href', silent ? '#i-mute' : '#i-sound'));
}
// The volume stays in this browser, as the grouping of the albums does.
export const keptVolume = value => { try { if (value === undefined) return localStorage.getItem('volume'); localStorage.setItem('volume', value); } catch { /* Until a reload. */ } };

// The lyrics of the song that plays, in place of the page. `lyrics`: null while they are closed; `at`: the line that is sung; `shown`: the line that was scrolled to. `reading`: the person scrolled, so the lyrics stay where they are.
export let lyrics = null;
let frame = 0, timer = 0, reading = false;
const lyricsOf = (lines, translated = []) => !lines.length ? html`<p class="muted">This file has no lyrics. “Get lyrics” in <a href="#library/maintenance" data-card="lyrics">Maintenance</a> looks for them.</p>` : lines.map(({at, parts}, i) => {
  const words = [...parts.map(([from, text]) => html`<span data-from="${from ?? nothing}">${text}</span>`), ...(translated[i] ? [html`<small lang="${state.settings.values.translate_to || ownLanguage()}">${translated[i]}</small>`] : [])];
  return at === null ? html`<p>${words.length ? words : '\u00a0'}</p>` : html`<button type="button" data-line="${at}" aria-label="${words.length ? nothing : 'No words'}">${words.length ? words : html`<span>♪</span>`}</button>`;
});
const lineAt = (lines, now) => lines.findLastIndex(({at}) => at !== null && at <= now);
// `again`: from "Try again".
export async function showLyrics(again = false) {
  const song = player.songs[player.at], mine = lyrics = {lines: null, at: -1}, panel = $('lyrics'), had = panel.contains(document.activeElement);
  const words = () => state.settings.values.translator_key && mine.lines?.some(line => line.parts.length) ? button(mine.translated ? 'Hide the translation' : 'Translate', 'outline', {'data-translate': true}) : nothing;
  const timed = () => mine.lines?.some(line => line.at !== null);
  const show = content => render(html`<h1 class="sr-only">${`Lyrics of ${by(song.title, song.artist)}`}</h1><div class="verses"><div class="above">${words()}${timed() ? button('Back to the line', 'outline', {'data-backtoline': true, hidden: true}) : nothing}${button('Close the lyrics', 'outline', {'data-lyrics': true})}</div><div lang="${mine.language ?? nothing}" class="${timed() ? 'timed' : ''}">${content}</div></div>`, panel);
  panel.hidden = false; $('view').inert = true; reading = false;
  $('player-lyrics').setAttribute('aria-pressed', true);
  show(html`<p class="muted">Reading the lyrics…</p>`);
  if (had && !panel.contains(document.activeElement)) panel.focus({preventScroll: true}); // What had it is gone.
  let lines = [], language = '', problem = '';
  try { ({lines, language} = await call(song.url.replace('/audio', '/api/lyrics'))); } catch (error) { problem = error.message; }
  if (lyrics !== mine) return;
  mine.lines = lines; if (lines.length) mine.language = spoken(language); mine.url = song.url;
  mine.redraw = () => { show(lyricsOf(lines, mine.translated)); mine.shown = -1; followLyrics(); };
  show(problem ? html`<p class="bad">${icon('alert')}${`The lyrics cannot be read: ${problem}`}</p>${button('Try again', 'outline', {'data-lyricsagain': true})}` : lyricsOf(lines));
  if (problem || !lines.length) $('live').textContent = panel.querySelector('p').textContent;
  if (again && document.activeElement === panel) panel.querySelector('[data-lyricsagain]')?.focus({preventScroll: true});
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
export function singFrom(at) { reading = false; lyrics.shown = -1; $('audio').currentTime = at; }
export function backToLine() {
  $('lyrics').querySelector('[aria-current]')?.focus({preventScroll: true}); // The button goes.
  reading = false; lyrics.shown = -1;
  followLyrics();
}
export function hideLyrics() {
  if (!lyrics) return;
  lyrics = null;
  cancelAnimationFrame(frame); clearTimeout(timer);
  if ($('lyrics').contains(document.activeElement)) $('player-lyrics').focus();
  $('lyrics').hidden = true; $('view').inert = false;
  $('player-lyrics').setAttribute('aria-pressed', false);
}
// Lights the line and its words, and keeps the line in sight, unless the person scrolled away.
function followLyrics() {
  cancelAnimationFrame(frame); clearTimeout(timer);
  if (!lyrics?.lines) return;
  const audio = $('audio'), panel = $('lyrics'), now = audio.currentTime + .05, at = lineAt(lyrics.lines, now), rows = panel.querySelector('.timed')?.children;
  if (!rows) return;
  if (at !== lyrics.at) {
    rows[lyrics.at]?.removeAttribute('aria-current');
    lyrics.at = at;
    rows[at]?.setAttribute('aria-current', true);
  }
  if (rows[at] && at !== lyrics.shown && !reading) {
    lyrics.shown = at;
    panel.scrollTo({top: rows[at].offsetTop - panel.clientHeight * .35});
  }
  showBack(rows[at]);
  if (rows[at]) for (const word of rows[at].children) word.classList.toggle('later', Number(word.dataset.from || 0) > now);
  if (audio.paused) return;
  // Again at the next line or word, not in each frame: that makes the browser work on the whole page 60 times a second. After a second at the latest, as the sound may stand still while it loads.
  const next = [...lyrics.lines.map(line => line.at), ...[...rows[at]?.children || []].map(word => Number(word.dataset.from))].filter(from => from > now);
  timer = setTimeout(() => { frame = requestAnimationFrame(followLyrics); }, 1000 * (Math.min(now + 1, ...next) - now));
}
// "Back to the line", while the person has the line out of view.
function showBack(line) {
  const panel = $('lyrics'), b = panel.querySelector('[data-backtoline]'), middle = reading && line ? line.offsetTop + line.offsetHeight / 2 - panel.scrollTop : null;
  const off = middle === null || middle > panel.querySelector('.above').offsetHeight && middle < panel.clientHeight;
  if (off === b.hidden) return;
  if (off && document.activeElement === b) (line || panel).focus({preventScroll: true});
  b.hidden = off;
}
const MOST_FAILS = 5; // So many songs in a row, and the rest will not play either.
const unplayable = songs => {
  const names = few(songs.map(song => `“${song.title}”`)), one = songs.length === 1;
  return songs[0].quality === 'Preview' ? `The preview${one ? '' : 's'} of ${names} cannot be played. Try again.` : `${names} cannot be played: this browser does not know the format, or the ${one ? 'file is' : 'files are'} gone.`;
};
// The next song plays then, but not while two files are compared. What failed is told once one plays, or none does.
async function cannotPlay() {
  const mine = player, at = mine?.at, song = mine?.songs[at];
  if (!song) return;
  let there = true;
  try { await getJob(); } catch { there = false; } // Is it groovedex that is gone? Then the page says that.
  if (player !== mine || mine.at !== at) return; // The person went on.
  (mine.bad ??= new Set()).add(at);
  (mine.failed ??= []).push(song);
  const to = there && !mine.compare && mine.failed.length < MOST_FAILS ? near(mine.step || 1) ?? near(1) : null;
  if (to === null) { closePlayer(); return fail(unplayable(mine.failed)); }
  mine.at = to;
  playSong();
}
function canPlay() {
  if (!player) return;
  player.step = 1;
  if (player.failed?.length) fail(unplayable(player.failed.splice(0)));
}

$('audio').addEventListener('ended', songEnded);
$('audio').addEventListener('error', cannotPlay);
$('audio').addEventListener('canplay', canPlay);
$('audio').addEventListener('loadedmetadata', goOn);
for (const name of ['timeupdate', 'durationchange', 'emptied', 'seeking']) $('audio').addEventListener(name, showTime);
for (const name of ['play', 'pause', 'emptied']) $('audio').addEventListener(name, showPlaying);
for (const name of ['playing', 'seeked']) $('audio').addEventListener(name, followLyrics);
for (const name of ['durationchange', 'seeked', 'playing', 'pause']) $('audio').addEventListener(name, tellPosition);
$('audio').addEventListener('volumechange', showVolume);
{ const loud = keptVolume(); if (loud?.trim() && loud >= 0 && loud <= 1) $('audio').volume = loud; }
for (const name of ['keydown', 'keyup']) document.addEventListener(name, spaceKey);
$('player-song').addEventListener('pointerenter', ({target: a}) => { a.title = a.scrollWidth > a.clientWidth || a.scrollHeight > a.clientHeight ? a.textContent : ''; });
addEventListener('resize', () => $('volume').hidePopover()); // With more room it is no longer over its button.
new ResizeObserver(() => { if (lyrics) { lyrics.shown = -1; followLyrics(); } }).observe($('lyrics')); // A phone was turned: the line may be out of view.

// What the person does to scroll, and not the scrolling itself: the page does that too.
const reads = () => { reading = true; };
for (const name of ['wheel', 'touchmove']) $('lyrics').addEventListener(name, reads, {passive: true});
$('lyrics').addEventListener('keydown', ({key}) => { if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'].includes(key)) reads(); });
$('lyrics').addEventListener('focusin', ({target, relatedTarget}) => { if (relatedTarget && target.dataset.line) reads(); }); // Tab, from line to line. Not when the window gets the focus back.
// The scrollbar gives no sign of its own. A press beside the lines that moved nothing was no scrolling.
let grip = null;
$('lyrics').addEventListener('pointerdown', ({target}) => { if (!target.closest('button,a')) { grip = {was: reading, top: $('lyrics').scrollTop}; reads(); } });
for (const name of ['pointerup', 'pointercancel']) document.addEventListener(name, () => { if (grip && $('lyrics').scrollTop === grip.top) reading = grip.was; grip = null; });
$('lyrics').addEventListener('scroll', () => { if (reading) followLyrics(); }, {passive: true});
