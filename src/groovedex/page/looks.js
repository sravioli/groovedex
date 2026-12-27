// How the page looks for this person. Before the first thing is drawn, so this is no module. Without a choice, the page follows the computer.
// `looks` is read by Settings; `<html>` has the outcome for the CSS: the class `dark`, `data-contrast`, `data-still` and the size of the text.
{
  const OPTIONS = {theme: ['light', 'dark'], contrast: ['more', 'usual'], movement: ['none', 'full'], text: ['115', '130', '150', '200']};
  const root = document.documentElement, chosen = {}, asks = query => matchMedia(query);
  const dark = asks('(prefers-color-scheme: dark)'), more = asks('(prefers-contrast: more)'), still = asks('(prefers-reduced-motion: reduce)');
  const read = name => { try { return localStorage.getItem(name); } catch { return chosen[name]; } }; // A browser that keeps nothing: the choice lasts until a reload.
  const get = name => chosen[name] || '';
  const apply = () => {
    root.classList.toggle('dark', chosen.theme ? chosen.theme === 'dark' : dark.matches);
    root.toggleAttribute('data-still', chosen.movement ? chosen.movement === 'none' : still.matches);
    if (chosen.contrast ? chosen.contrast === 'more' : more.matches) root.setAttribute('data-contrast', 'more'); else root.removeAttribute('data-contrast');
    root.style.fontSize = chosen.text ? `${chosen.text}%` : '';
    document.dispatchEvent(new Event('looks'));
  };
  const load = () => { for (const name in OPTIONS) { const value = read(name); chosen[name] = OPTIONS[name].includes(value) ? value : ''; } apply(); };
  const set = (name, value) => {
    chosen[name] = OPTIONS[name].includes(value) ? value : '';
    try { if (chosen[name]) localStorage.setItem(name, chosen[name]); else localStorage.removeItem(name); } catch { /* As above. */ }
    apply();
  };
  window.looks = {get, set};
  for (const one of [dark, more, still]) one.addEventListener('change', apply);
  addEventListener('storage', ({key}) => { if (key === null || key in OPTIONS) load(); }); // Another tab. It also keeps how the albums are grouped.
  document.addEventListener('click', event => {
    if (!event.target.closest('#theme')) return;
    const next = root.classList.contains('dark') ? 'light' : 'dark';
    set('theme', next === (dark.matches ? 'dark' : 'light') ? '' : next); // The computer's own theme: follow it again.
  });
  load();
}
