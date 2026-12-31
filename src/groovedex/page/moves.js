// All motion that JavaScript makes. It shows what changed: DESIGN.md says what moves and why, contracts/moves.md in specs/009-polish the rules. It knows no section:
// what may glide has `data-moves` with a key, the same before and after a redraw. With less movement (`data-still`, from looks.js) nothing moves.
import {spring} from './motion.js';

export const still = () => document.documentElement.hasAttribute('data-still');
export const move = (el, frames, duration, more) => el && !still() ? el.animate(frames, {duration, easing: 'cubic-bezier(.2,0,0,1)', ...more}).finished.catch(() => {}) : undefined;
export const spot = el => el?.getBoundingClientRect();
// The mark of the chosen tab or section slides from where it was, also on its way. `markOf()` before the draw. Its places are those in the row, so scrolling does not count.
const shiftOf = (el, part) => new DOMMatrix(getComputedStyle(el, part).transform);
export function markOf(tab) {
  if (!tab || still()) return;
  const row = tab.parentElement, on = shiftOf(tab, '::before');
  return {tab, x: tab.offsetLeft - row.offsetLeft + on.e, y: tab.offsetTop - row.offsetTop + on.f, width: tab.offsetWidth * on.a, scrolled: row.scrollLeft - shiftOf(tab).e};
}
export function glide(tab, was) {
  if (!tab || !was || tab === was.tab || document.documentElement.dataset.contrast === 'more') return; // With more contrast the words have the color of the page, and need the mark below them.
  const row = tab.parentElement, x = was.x - tab.offsetLeft + row.offsetLeft, y = was.y - tab.offsetTop + row.offsetTop, by = row.scrollLeft - was.scrolled;
  if (x || y) move(tab, [{transformOrigin: '0 0', transform: `translate(${x}px, ${y}px) scaleX(${was.width / tab.offsetWidth})`}, {transformOrigin: '0 0', transform: 'none'}], 200, {pseudoElement: '::before'});
  if (by) for (const one of row.children) move(one, [{transform: `translateX(${by}px)`}, {transform: 'none'}], 200); // The row was scrolled to it: the words go along.
}

// ---- What glides to its new place after a redraw.
let gliding = null; // Ends the glide that runs, and says how fast each part went.
const springs = {}; // By their speed at the start, in ways a second. They end softly, without going too far.
const springOf = speed => springs[speed] ??= (() => { const path = spring({keyframes: [0, 1], visualDuration: .25, bounce: 0, velocity: speed}), [, duration, easing] = /^(\d+)ms (.+)$/.exec(path); return {path, timing: {duration: Number(duration), easing}}; })();
// From `x`, `y` away to its place. `was`: its speed until now, in pixels a second: a new letter in the search does not stop it first.
function fly(el, x, y, was = [0, 0]) {
  const speed = Math.round(Math.min(12, Math.max(-3, -(was[0] * x + was[1] * y) / (x * x + y * y)))) || 0, {path, timing} = springOf(speed);
  const run = el.animate({transform: [`translate(${x}px, ${y}px)`, 'none']}, timing);
  if (speed) requestAnimationFrame(() => { if (run.playState === 'running' && run.currentTime < 16) run.currentTime = 16; }); // Else it stands still for a frame. Not from the time of the last frame: after a slow draw the glide would be over before it is seen.
  return {el, run, now: () => { const at = run.currentTime, part = at === null ? 0 : (path.next(at + 5).value - path.next(at).value) * 200; return [-x * part, -y * part]; }};
}
// `list` goes down the page. Each place that is asked for costs time, so of 3000 albums only those on the screen are, and `beyond` pixels further.
function onScreen(list, beyond = 0) {
  let from = 0, end = list.length;
  while (from < end) { const middle = (from + end) >> 1; if (spot(list[middle]).bottom <= -beyond) from = middle + 1; else end = middle; }
  while (end < list.length && spot(list[end]).top < innerHeight + beyond) end++;
  return [...list].slice(from, end);
}
const keyOf = el => el.dataset.moves ?? el; // A part without a key is the same as long as its element is.
// Before the draw. `boxes()`: what holds the parts that glide, down the page. `order`: the keys of all of them, also those that are not on the screen.
// Without `order` it is all that lies there: what is new then is really new, and comes from no side.
export function measure(boxes, order, beyond = 0, parts = '[data-moves]') {
  const whole = !order;
  order ??= [...boxes()].flatMap(box => [...box.querySelectorAll(parts)].map(keyOf));
  const look = () => {
    const all = new Map();
    for (const box of onScreen(boxes(), beyond)) for (const el of onScreen(box.querySelectorAll(parts), beyond)) if (!all.has(keyOf(el))) all.set(keyOf(el), {el, box, at: spot(el)});
    return all;
  };
  // What was not drawn yet has a height that the browser guesses, and it would cut off what comes from outside. So first all that is on the screen is laid out.
  const open = () => {
    const all = new Set(), layOut = list => { for (let some; (some = onScreen(list, beyond).filter(el => !all.has(el))).length;) for (const el of some) { all.add(el); el.style.contentVisibility = 'visible'; } };
    layOut(boxes());
    for (const box of [...all]) layOut(box.querySelectorAll(parts));
    return all;
  };
  return {all: look(), look, open, order, whole};
}
// After the draw.
export function settle({all: before, look, open, order, whole}) {
  if (!before.size || still()) return;
  const changed = () => {
    const all = look(), news = [...all].map(([key, one]) => ({...one, key, from: before.get(key)?.at})).filter(({at, from}) => !from || Math.hypot(from.left - at.left, from.top - at.top) > 1);
    return news.length || all.size !== before.size ? news : null;
  };
  if (!changed()) return; // A redraw without news leaves a glide alone.
  const speeds = gliding?.(), opened = open(), news = changed() || []; // It ends first, else the new places are measured on the way.
  // One that was in the list, but not on the screen, comes in from that side. A new title goes with the first below it that does.
  const places = new Map(order.map((key, at) => [key, at])), seen = [...before.keys()].map(key => places.get(key)).filter(at => at !== undefined), first = Math.min(...seen), last = Math.max(...seen);
  const sideOf = key => { const was = places.get(key); return was > last ? 1 : was < first ? -1 : 0; };
  const side = ({key, box}) => { if (whole || places.has(key)) return sideOf(key); for (const el of box.querySelectorAll('[data-moves]')) { const its = sideOf(el.dataset.moves); if (its) return its; } return 0; };
  const all = news.flatMap(one => {
    if (one.from) { one.el.toggleAttribute('data-gliding', true); return fly(one.el, one.from.left - one.at.left, one.from.top - one.at.top, speeds?.get(one.key)); }
    one.el.animate({opacity: [.4, 1]}, {duration: 140, easing: 'ease-out'}); // Not from nothing: the page would blink.
    return side(one) ? fly(one.el, 0, side(one) * 40) : [];
  });
  const stop = gliding = () => {
    const now = new Map(all.map(({el, now}) => [keyOf(el), now()]));
    gliding = null;
    for (const {el, run} of all) { run.cancel(); el.removeAttribute('data-gliding'); }
    for (const el of opened) el.removeAttribute('style');
    return now;
  };
  Promise.allSettled(all.map(({run}) => run.finished)).then(() => { if (gliding === stop) stop(); });
}

// How far below its place something is on its way.
export const farFrom = el => { const on = el.closest('[data-gliding]'); return on ? new DOMMatrix(getComputedStyle(on).transform).m42 : 0; };

// What closes a gap below it, such as messages, goes down to its new place after `draw`. Also from halfway, with the speed that it has. True if something does.
const falling = new WeakMap();
export function closeGap(rows, draw) {
  const before = new Map([...rows].map(el => [el, {top: spot(el).top, speed: falling.get(el)?.run.playState === 'running' ? falling.get(el).now() : undefined}]));
  draw();
  let fell = false;
  if (!still()) for (const [el, {top, speed}] of before) {
    if (!el.isConnected) continue;
    const old = falling.get(el)?.run, at = spot(el).top - (old?.playState === 'running' ? shiftOf(el).f : 0);
    if (Math.abs(top - at) <= 1) continue;
    old?.cancel();
    falling.set(el, fly(el, 0, top - at, speed));
    fell = true;
  }
  return fell;
}

// ---- One cover that moves between two pages, and nothing else.
let landing = null; // Ends the move that runs.
// `find` gives it, before and after `draw`. The cover itself moves, no picture of it: the new page is there at once, the bars stay above it, and a redraw does not stop it.
export function go(find, draw) {
  const old = !still() && find(), from = old && spot(old), corner = old && parseFloat(getComputedStyle(old).borderRadius), picture = old && old.querySelector('img')?.cloneNode(); // On its way too: it goes on from there.
  landing?.();
  draw();
  const now = from && find();
  if (!now) return;
  const next = now.querySelector('img');
  if (picture && next && !next.complete) { // From Discover it is another one, that comes later: until then the old one is behind it.
    picture.loading = 'eager'; next.before(picture);
    next.addEventListener('load', () => setTimeout(() => picture.remove(), 200)); next.addEventListener('error', () => picture.remove());
  }
  const around = [now];
  for (let el = now.parentElement; el; el = el.parentElement) { const {contentVisibility, overflowY} = getComputedStyle(el); if (contentVisibility === 'auto' || overflowY === 'clip') around.push(el); }
  for (const el of around.slice(1)) Object.assign(el.style, {contentVisibility: 'visible', overflow: 'visible'}); // Else they cut it off.
  const to = spot(now), free = (now.closest('[data-moves]') || now).contains(document.elementFromPoint(to.left + to.width / 2, to.top + 1)); // Not below a bar at the top. Then it goes above one that is on its way.
  Object.assign(now.style, {zIndex: free ? 3 : 1, pointerEvents: 'none'}); // A click is for what lies below it.
  const stop = landing = () => { landing = null; for (const one of now.getAnimations()) one.cancel(); for (const el of around) el.removeAttribute('style'); };
  const part = from.width / to.width;
  move(now, [{borderRadius: `${corner / part}px`}, {}], 260); // By itself: with it the other one could not run beside the work of the page.
  move(now, [{transformOrigin: '0 0', transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${part})`}, {transformOrigin: '0 0', transform: 'none'}], 260).then(() => { if (landing === stop) stop(); });
}
