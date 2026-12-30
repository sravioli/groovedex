// The section Settings, and the setup while there is no library.
import {html, live, nothing} from './lit.js';
import {WAIT, back, button, head, icon, link, tabs} from './parts.js';
import {LANGUAGES, languageName, mistakes, unfolded, upper} from './state.js';

// Each secret: its name, and what is no longer done without it.
export const KEYS = {
  slskd_key: ['slskd key', 'Downloads from Soulseek stop working until you add a key.'],
  genius_token: ['Genius token', 'Genius is then no longer a source of lyrics.'],
  acoustid_key: ['AcoustID key', 'You can then no longer share fingerprints.'],
  setlist_key: ['setlist.fm key', 'You can then no longer make playlists of concerts.'],
  discogs_token: ['Discogs token', 'You can then no longer ask Discogs for a match.'],
  musicbrainz_token: ['MusicBrainz token', 'You can then no longer add your albums to your collection.'],
  translator_key: ['translator key', 'You can then no longer translate lyrics.'],
  server_key: ['key of the music server', 'The server may then refuse to look for new files.'],
};
// What the page calls each setting that is no secret. groovedex names it as in the settings file.
const NAMES = {library: 'Library folder', source: 'Source folders', old: 'Old library', keep: 'Version of a song', prefer: 'Edition of an album', prefer_country: 'Countries', prefer_original: 'First edition',
  slskd_url: 'Address', clear_downloads: 'Clear imported downloads', translate_to: 'Translate to', listenbrainz_user: 'ListenBrainz name', artist_pictures: 'Pictures of artists', musicbrainz_user: 'User name',
  phone: 'Phone folder', phone_quality: 'Quality', phone_rule: 'Only songs that fit', server: 'Kind', server_url: 'Address', server_user: 'Name'};
// The field that an error of groovedex is about, and the error with the names of the page. Nothing if it is about no field.
export function mistakeIn(error) {
  if (error === 'the library folder is needed') return ['library', 'Enter the library folder'];
  if (/^(The source and the library must|One source folder|automatic import needs)/.test(error)) return ['source', upper(error)];
  const [, name, rest] = error.match(/^(\w+)((?::| must| is) .+)/s) || [];
  if (!Object.hasOwn(NAMES, name ?? '')) return null;
  return [name, rest.startsWith(' must be one of') ? 'Choose one from the list' : NAMES[name] + rest.replace(' must be an address such as', ' must look like').replace(/`(\w+)`/g, (all, other) => NAMES[other] ? `“${NAMES[other]}”` : all)];
}
export const tabOf = name => /^(slskd|clear_|genius|trans|listenbrainz|setlist|discogs|artist_|acoustid|musicbrainz)/.test(name) ? 'services' : /^(phone|server)/.test(name) ? 'devices' : '';
const TABS = [['', '#settings', 'General'], ['services', '#settings/services', 'Services'], ['devices', '#settings/devices', 'Phone and server'], ['accessibility', '#settings/accessibility', 'Accessibility']];

const topic = (title, about, cards, action = nothing) => html`<section class="section"><div class="title"><h2>${title}</h2><span class="muted">${about}</span>${action}</div>${cards}</section>`;

// `form` holds what the person typed, by input ID, also on the other tabs. "Save" saves all of it.
export function settings({state, form, edited, busy}) {
  const saved = state.settings.values;
  const value = name => form[`set-${name}`] ?? (typeof saved[name] === 'boolean' ? '' : saved[name] ?? '');
  const wrong = name => mistakes[`set-${name}`], mistake = name => wrong(name) ? html`<p class="bad wrong" id="wrong-${name}">${icon('alert')}${wrong(name)}</p>` : nothing;
  const invalid = name => wrong(name) ? 'true' : nothing, about = (name, hint = '') => [wrong(name) && `wrong-${name}`, hint && `hint-${name}`].filter(Boolean).join(' ') || nothing;
  const site = address => html`<a href="https://${address}" target="_blank" rel="noreferrer">${address.replace('www.', '')}</a>`;
  const maintenance = (id, name) => html`<a href="#library/maintenance" data-card="${id}">${name}</a>`;
  // The card of a tool, for settings: `names` are those in it. With one alone, the title is its label. `control` stands beside the text, or below it.
  const card = (sign, title, words, names, {fields = nothing, action = nothing, control = nothing} = {}) => html`<div class="tool ${names.some(name => edited.has(`set-${name}`)) ? 'changed' : ''}">${icon(sign)}<div class="flow"><div>
    <h3>${names.length === 1 ? html`<label for="set-${names[0]}">${title}</label>` : title}${names.some(name => saved[name] === true) ? html` <span class="badge" data-variant="secondary">${icon('check')}Key saved</span>` : nothing}</h3>
    <p class="muted">${words}</p>${fields === nothing ? nothing : html`<div class="pair">${fields}</div>`}${action === nothing ? nothing : html`<div class="actions">${action}</div>`}</div>${control}</div></div>`;
  const input = (name, placeholder = 'Not set') => html`<input type="text" id="set-${name}" placeholder="${placeholder}" autocomplete="off" aria-invalid="${invalid(name)}" aria-describedby="${about(name)}" .value=${live(value(name))}>`;
  const secret = name => html`<input type="password" id="set-${name}" placeholder="${saved[name] ? '••••••••••••' : 'Not set'}" autocomplete="off" .value=${live(value(name))}>
    ${saved[name] ? html`<p class="muted">Type a new one to replace it.${state.setup ? nothing : html` <button type="button" class="inline" data-tone="danger" data-forget="${name}" ?disabled=${busy}>Delete the ${KEYS[name][0]}</button>`}</p>` : nothing}`;
  const field = (name, label, content, hint = '', fresh = false) => html`<div class="field ${fresh ? 'fresh' : ''}">${label ? html`<label for="set-${name}">${label}</label>` : nothing}${content}${mistake(name)}${hint ? html`<p class="muted" id="hint-${name}">${hint}</p>` : nothing}</div>`;
  const only = (name, content, hint) => field(name, '', content, hint); // The title of the card is its label.
  const select = (name, options) => html`<select class="select" id="set-${name}" aria-invalid="${invalid(name)}" aria-describedby="${about(name)}">${options.map(([id, text]) => html`<option value="${id}" .selected=${live(id === value(name))}>${text}</option>`)}</select>`;
  const choice = (sign, words, name, options) => card(sign, NAMES[name], words, [name], {control: html`${select(name, options)}${mistake(name)}`});

  const example = {library: state.setup ? 'The whole path, such as /home/you/Music' : '', source: state.setup ? 'Such as /home/you/Downloads' : ''};
  const folders = () => topic('Folders', 'Where your music is and where new music arrives', html`
    ${card('library', NAMES.library, `groovedex ties its records to this path, so do not rename the folder later.${state.setup ? ' If it is not there yet, the first import makes it.' : ''}`, ['library'],
      {fields: only('library', html`<input type="text" id="set-library" required autocomplete="off" aria-invalid="${invalid('library')}" aria-describedby="${about('library', example.library)}" .value=${live(value('library'))}>`, example.library)})}
    ${card('inbox', NAMES.source, 'Where the album folders to import are. One folder per line.', ['source'], {fields: only('source', html`<textarea class="textarea" id="set-source" rows="1" aria-invalid="${invalid('source')}" aria-describedby="${about('source', example.source)}" .value=${live(value('source'))}></textarea>`, example.source)})}
    ${byItself(state.setup ? state.setup.timer : true)}
    ${state.setup ? nothing : card('archive', NAMES.old, 'The library that this one replaces. Sets up the “Left to rebuild” filter in Library.', ['old'], {fields: only('old', input('old'))})}`);
  const byItself = timer => card('import', 'Import new folders by themselves', timer ? 'Every 5 minutes, sure matches only. Folders wait until nothing new arrived for half an hour.' : 'This needs systemd, which is not here.', ['auto'],
    {control: html`<label class="hit"><input class="input" type="checkbox" role="switch" id="set-auto" ?disabled=${!timer} .checked=${live(!!(form['set-auto'] ?? state.settings.auto))}></label>`});
  const versions = () => topic('What to keep', 'When a song or album exists in several versions', html`
    ${choice('note', 'For missing songs and duplicate albums.', 'keep', [['', 'No preference'], ['explicit', 'Explicit (album version)'], ['clean', 'Clean'], ['radio', 'Radio edit']])}
    ${choice('double', 'For duplicate albums.', 'prefer', [['', 'Default (the larger edition)'], ['deluxe', 'The larger edition'], ['standard', 'The standard edition']])}`);
  const editions = () => topic('Preferred editions', 'The order in “Choose a match” when releases fit nearly the same', html`
    ${card('globe', NAMES.prefer_country, 'Codes with two letters, the best first. XE is Europe, XW is worldwide. Imports without your choice do not use it.', ['prefer_country'], {fields: only('prefer_country', input('prefer_country', 'GB,XE'))})}
    ${choice('disc', 'The release of the year in which the album came out.', 'prefer_original', [['', 'No preference'], ['yes', 'Before later ones']])}`);
  const again = () => button('Check again', 'outline', {'data-refresh': 'programs'});
  const lacking = () => state.programs.length ? topic('Missing programs', `Install ${state.programs.length > 1 ? 'them' : 'it'} with the package manager of your computer, then press “Check again”`,
    html`<div class="tool lacking">${icon('alert')}<div>${state.programs.map(({name, without}) => html`<h3>${`${name} is not installed`}</h3><p class="muted">Without it: ${without.split('`').map((text, at) => at % 2 ? html`<code>${text}</code>` : text)}.</p>`)}</div></div>`, again()) : nothing;
  const programs = () => state.programs.length ? nothing : topic('Programs', 'groovedex uses them for some of its work', card('check', 'All of them are installed', 'Nothing is missing.', []), again());

  const slskd = () => card('download', 'slskd', html`<a href="https://github.com/sravioli/groovedex/blob/main/docs/soulseek.md#connect-slskd" target="_blank" rel="noreferrer">The guide</a> tells how to make a key.`, ['slskd_key', 'slskd_url'], {
      fields: html`${field('slskd_key', 'API key', secret('slskd_key'))}${field('slskd_url', NAMES.slskd_url, input('slskd_url', 'http://127.0.0.1:5030'), 'Leave it as it is if slskd runs on this computer.')}`,
      action: button('Check slskd', 'outline', {'data-check-slskd': true})});
  const downloads = () => topic('Downloads', 'From Soulseek, through slskd', html`${slskd()}
    ${saved.slskd_key ? choice('clean', html`Moves Soulseek downloads whose songs are all in the library to the trash, also those of earlier imports, and takes them off the list of slskd. By hand: ${maintenance('clear', '“Clear imported downloads” in Maintenance')}.`, 'clear_downloads', [['', 'Only by hand'], ['yes', 'After each import']]) : nothing}`);
  const genius = () => card('lyrics', 'Genius token', 'Adds Genius as the last source of lyrics.', ['genius_token'], {fields: only('genius_token', secret('genius_token'))});
  // Also a code from the settings file that is not in the list.
  const languages = () => [...new Set([...LANGUAGES, saved.translate_to, value('translate_to')])].filter(Boolean).map(code => [code, languageName(code)]).sort(([, a], [, b]) => a.localeCompare(b, 'en'));
  const lyrics = () => topic('Lyrics', 'One more source, and translations', html`${genius()}
    ${card('translate', 'Microsoft Translator', 'For “Translate” beside the lyrics of the song that plays. The service gets the lyrics when you press it.', ['translator_key', 'translate_to'], {
      fields: html`${field('translator_key', 'Key', secret('translator_key'))}${field('translate_to', NAMES.translate_to, select('translate_to', languages()))}`})}`);
  const playlists = () => topic('Playlists and plays', 'For the tools in Playlists', html`
    ${card('radio', NAMES.listenbrainz_user, 'Your user name there, not a token. For “Playlists from ListenBrainz” and “Update plays”.', ['listenbrainz_user'], {fields: only('listenbrainz_user', input('listenbrainz_user'))})}
    ${card('concert', 'setlist.fm key', html`From ${site('www.setlist.fm/settings/api')}. Only for “From a concert”.`, ['setlist_key'], {fields: only('setlist_key', secret('setlist_key'))})}`);
  const catalogs = () => topic('Matches and pictures', 'More to choose from, and faces for your artists', html`
    ${card('search', 'Discogs token', html`From ${site('www.discogs.com/settings/developers')}. Only for “Ask Discogs too” when you choose a match.`, ['discogs_token'], {fields: only('discogs_token', secret('discogs_token'))})}
    ${choice('person', 'groovedex asks MusicBrainz and Wikidata once for each of your artists. Your browser gets the pictures from Wikimedia.', 'artist_pictures', [['', 'None'], ['yes', 'In the library']])}`);
  const sharing = () => topic('Sharing', html`For ${maintenance('share-acoustid', '“Share” in Maintenance')}`, html`
    ${card('fingerprint', 'AcoustID key', html`Your own key, from ${site('acoustid.org/api-key')}.`, ['acoustid_key'], {fields: only('acoustid_key', secret('acoustid_key'))})}
    ${card('collection', 'MusicBrainz', html`The token is from ${site('musicbrainz.org/account/applications')}. It is not your password.`, ['musicbrainz_user', 'musicbrainz_token'], {
      fields: html`${field('musicbrainz_user', NAMES.musicbrainz_user, input('musicbrainz_user'))}${field('musicbrainz_token', 'Token', secret('musicbrainz_token'))}`})}`);

  const phone = () => topic('Phone', html`A smaller copy of the library. ${maintenance('phone', '“Copy for the phone” in Maintenance')} makes it`, html`
    ${card('phone', NAMES.phone, 'Where the copy is kept, on this computer or a disk. It must be there already, and must not be in the library or a source folder.', ['phone'], {fields: only('phone', input('phone'))})}
    ${choice('sound', 'Another quality makes the songs again. Lossy songs are always copied as they are.', 'phone_quality', [['', 'Opus 160 (about 70 MB an hour)'], ['opus-96', 'Opus 96 (smallest)'], ['opus-128', 'Opus 128'], ['opus-192', 'Opus 192'], ['opus-256', 'Opus 256'], ['mp3-320', 'MP3 320 (for old players)'], ['flac-16', 'FLAC, 16-bit (no loss for CD quality)'], ['original', 'The original files']])}
    ${card('smart', NAMES.phone_rule, 'A search, as in Library, such as rating:3.. for songs with three stars or more. The others leave the copy, not the library.', ['phone_rule'], {fields: only('phone_rule', input('phone_rule', 'All songs'))})}`);
  const server = () => { const kind = value('server'), fresh = kind !== (saved.server ?? ''); // Just chosen: its fields come in.
    return topic('Music server', 'After each change of the library, groovedex asks it to look for new files', card('server', 'Server', 'It reads the same folder as groovedex.', ['server', 'server_url', 'server_user', 'server_key'], {
      fields: html`${field('server', NAMES.server, select('server', [['', 'None'], ['subsonic', 'Subsonic, Navidrome, Airsonic'], ['emby', 'Jellyfin, Emby'], ['plex', 'Plex'], ['kodi', 'Kodi'], ['mpd', 'MPD']]))}
        ${kind ? field('server_url', NAMES.server_url, input('server_url', kind === 'mpd' ? 'localhost:6600' : 'http://127.0.0.1:4533'), kind === 'mpd' ? 'With its port, without http://.' : 'With its port.', fresh) : nothing}
        ${['subsonic', 'kodi'].includes(kind) ? field('server_user', NAMES.server_user, input('server_user'), 'Your name there.', fresh) : nothing}
        ${kind || saved.server_key ? field('server_key', {emby: 'API key', plex: 'Token'}[kind] || 'Password', secret('server_key'), '', fresh) : nothing}`,
      action: saved.server ? button('Ask it now', 'outline', {'data-askserver': true}, {off: busy}) : nothing})); };

  // Not in `form`: these belong to the browser, and need no "Save".
  const look = (sign, name, title, words, options) => html`<div class="tool">${icon(sign)}<div class="flow"><div><h3><label for="look-${name}">${title}</label></h3><p class="muted">${words}</p></div>
    <select class="select" id="look-${name}">${[['', 'As on the computer'], ...options].map(([id, text]) => html`<option value="${id}" .selected=${live(id === (globalThis.looks?.get(name) ?? ''))}>${text}</option>`)}</select></div></div>`;
  const looks = () => html`
    ${look('sun', 'theme', 'Theme', 'Light or dark.', [['light', 'Light'], ['dark', 'Dark']])}
    ${look('contrast', 'contrast', 'Contrast', '“More” has no grey text, and clear edges around everything.', [['more', 'More'], ['usual', 'Usual']])}
    ${look('movement', 'movement', 'Movement', '“None” stops all animations.', [['none', 'None'], ['full', 'Full']])}
    ${look('text', 'text', 'Text size', 'Makes all text larger, on top of the text size of the browser.', [['115', '115%'], ['130', '130%'], ['150', '150%'], ['200', '200%']])}`;
  const accessibility = () => topic('Accessibility', 'Works at once, and only in this browser', looks());

  // During the setup it is always in view, as all of it is unsaved.
  const save = (text, label = 'Save') => html`<div class="head save ${edited.size || state.setup ? 'unsaved' : ''}"><div><p class="muted">${edited.size ? html`${icon('edit')}<b>${busy ? 'Unsaved changes. You can save when the task is done' : 'Unsaved changes'}</b>` : text}</p></div>
    ${edited.size ? button('Discard', 'outline', {'data-discard': true}) : nothing}
    ${edited.size || state.setup ? html`<button class="btn" ?disabled=${busy}>${label}</button>` : nothing}</div>`;
  const pages = {
    '': () => html`${lacking()}${folders()}${versions()}${editions()}${programs()}`,
    services: () => html`<p class="muted">All of them are optional, and asked only for what is said here. Saved keys are never shown.</p>${downloads()}${lyrics()}${playlists()}${catalogs()}${sharing()}`,
    devices: () => html`${phone()}${server()}`,
    accessibility,
  };
  const marked = TABS.map(([id, href, name]) => [id, href, [...edited].some(one => tabOf(one.slice(4)) === id) ? html`${name}<span class="dot"></span><span class="sr-only">, unsaved changes</span>` : name]);
  // A part of the setup that is not needed: one line until it is opened.
  const part = (title, words, content) => html`<details class="part" data-fold="setup ${title}" ?open=${live(unfolded.has(`setup ${title}`))}><summary>${icon('open')}<div class="title"><h2>${title}</h2><span class="muted">${words}</span></div></summary>${content}</details>`;
  return {
    page(tab) {
      const now = Object.hasOwn(pages, tab ?? '') ? tab ?? '' : '';
      return html`${head('Settings')}${tabs('Settings', marked, now)}${busy ? html`<p class="muted">${WAIT}</p>` : nothing}
        <form id="settings-form" novalidate>${pages[now]()}${save(now === 'accessibility' ? `groovedex ${state.version}` : `Saved in ${state.settings.path} · groovedex ${state.version}`)}</form>`;
    },
    // While there is no library: in place of every page.
    setup: tab => tab === 'accessibility' ? html`${back('#setup', 'Set up groovedex')}${head('Accessibility', 'Works at once, and only in this browser')}<div class="section"><h2 class="sr-only">Choices</h2>${looks()}</div>`
      : html`${head('Set up groovedex', 'Only the library folder is needed. You can change everything later in Settings.', link('Accessibility', '#settings/accessibility'))}
      <form id="settings-form" novalidate>${lacking()}${folders()}${part('Downloads', 'Optional, from Soulseek', slskd())}${part('Lyrics', 'Optional, from Genius', genius())}
        ${save(`Will be saved in ${state.settings.path}`, value('source').trim() ? 'Save and open the Inbox' : 'Save and open the Library')}</form>`,
  };
}
