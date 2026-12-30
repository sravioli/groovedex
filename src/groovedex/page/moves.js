// All motion that JavaScript makes. It shows what changed: DESIGN.md says what moves and why, contracts/moves.md in specs/009-polish the rules. It knows no section:
// what may glide has `data-moves` with a key, the same before and after a redraw. With less movement (`data-still`, from looks.js) nothing moves.
import {spring} from './motion.js';

export const still = () => document.documentElement.hasAttribute('data-still');
export const move = (el, frames, duration, more) => el && !still() ? el.animate(frames, {duration, easing: 'cubic-bezier(.2,0,0,1)', ...more}).finished.catch(() => {}) : undefined;
export const spot = el => el?.getBoundingClientRect();
// The mark of the chosen tab or section slides from where it was.
export function glide(now, was, down = false) {
  const is = spot(now);
  if (is && was) move(now, [{transformOrigin: '0 0', transform: down ? `translateY(${was.top - is.top}px)` : `translateX(${was.left - is.left}px) scaleX(${was.width / is.width})`}, {transformOrigin: '0 0', transform: 'none'}], 200, {pseudoElement: '::before'});
}

// ---- What glides to its new place after a redraw.
let gliding = null; // Ends the glide that runs, and says how fast each part went.
const springs = {}; // By their speed at the start, in ways a second. They end softly, without going too far.
const springOf = speed => springs[speed] ??= (() => { const path = spring({keyframes: [0, 1], visualDuration: .25, bounce: 0, velocity: speed}), [, duration, easing] = /^(\d+)ms (.+)$/.exec(path); return {path, timing: {duration: Number(duration), easing}}; })();
// From `x`, `y` away to its place. `was`: its speed until now, in pixels a second: a new letter in the search does not stop it first.
function fly(el, x, y, was = [0, 0]) {
  const speed = Math.round(Math.min(12, Math.max(-3, -(was[0] * x + was[1] * y) / (x * x + y * y)))) || 0, {path, timing} = springOf(speed);
  const run = el.animate({transform: [`translate(${x}px, ${y}px)`, 'none']}, timing);
  if (speed) run.startTime = document.timeline.currentTime; // Else it stands still until the next frame.
  return {el, run, now: () => { const at = run.currentTime, part = at === null ? 0 : (path.next(at + 5).value - path.next(at).value) * 200; return [-x * part, -y * part]; }};
}
// `list` goes down the page. Each place that is asked for costs time, so of 3000 albums only those on the screen are, and `beyond` pixels further.
function onScreen(list, beyond = 0) {
  let from = 0, end = list.length;
  while (from < end) { const middle = (from + end) >> 1; if (spot(list[middle]).bottom <= -beyond) from = middle + 1; else end = middle; }
  while (end < list.length && spot(list[end]).top < innerHeight + beyond) end++;
  return [...list].slice(from, end);
}
// Before the draw. `boxes()`: what holds the parts that glide, down the page. `order`: the keys of all of them, also those that are not on the screen.
export function measure(boxes, order, beyond = 0) {
  const look = () => {
    const all = new Map();
    for (const box of onScreen(boxes(), beyond)) for (const el of onScreen(box.querySelectorAll('[data-moves]'), beyond)) if (!all.has(el.dataset.moves)) all.set(el.dataset.moves, {el, box, at: spot(el)});
    return all;
  };
  // What was not drawn yet has a height that the browser guesses, and it would cut off what comes from outside. So first all that is on the screen is laid out.
  const open = () => {
    const all = new Set(), layOut = list => { for (let some; (some = onScreen(list, beyond).filter(el => !all.has(el))).length;) for (const el of some) { all.add(el); el.style.contentVisibility = 'visible'; } };
    layOut(boxes());
    for (const box of [...all]) layOut(box.querySelectorAll('[data-moves]'));
    return all;
  };
  return {all: look(), look, open, order};
}
// After the draw.
export function settle({all: before, look, open, order}) {
  if (!before.size || morphing || still()) return;
  const changed = () => {
    const all = look(), news = [...all].map(([key, one]) => ({...one, key, from: before.get(key)?.at})).filter(({at, from}) => !from || Math.hypot(from.left - at.left, from.top - at.top) > 1);
    return news.length || all.size !== before.size ? news : null;
  };
  if (!changed()) return; // A redraw without news leaves a glide alone.
  const speeds = gliding?.(), opened = open(), news = changed() || []; // It ends first, else the new places are measured on the way.
  // One that was in the list, but not on the screen, comes in from that side. A new title goes with the first below it that does.
  const places = new Map(order.map((key, at) => [key, at])), seen = [...before.keys()].map(key => places.get(key)).filter(at => at !== undefined), first = Math.min(...seen), last = Math.max(...seen);
  const sideOf = key => { const was = places.get(key); return was > last ? 1 : was < first ? -1 : 0; };
  const side = ({key, box}) => { if (places.has(key)) return sideOf(key); for (const el of box.querySelectorAll('[data-moves]')) { const its = sideOf(el.dataset.moves); if (its) return its; } return 0; };
  const all = news.flatMap(one => {
    if (one.from) { one.el.toggleAttribute('data-gliding', true); return fly(one.el, one.from.left - one.at.left, one.from.top - one.at.top, speeds?.get(one.key)); }
    one.el.animate({opacity: [.4, 1]}, {duration: 140, easing: 'ease-out'}); // Not from nothing: the page would blink.
    return side(one) ? fly(one.el, 0, side(one) * 40) : [];
  });
  const stop = gliding = () => {
    const now = new Map(all.map(({el, now}) => [el.dataset.moves, now()]));
    gliding = null;
    for (const {el, run} of all) { run.cancel(); el.removeAttribute('data-gliding'); }
    for (const el of opened) el.removeAttribute('style');
    return now;
  };
  Promise.allSettled(all.map(({run}) => run.finished)).then(() => { if (gliding === stop) stop(); });
}

// ---- One picture that moves between two pages, and nothing else.
let morphing = null;
export const moving = () => !!morphing; // Redraws wait: they would end it.
// `find` gives the picture, before and after `draw`. It ends once the picture is there.
export async function go(find, draw) {
  const old = document.startViewTransition && !still() && find();
  if (!old) return draw();
  let now, around;
  old.style.viewTransitionName = 'cover';
  const mine = morphing = document.startViewTransition(() => {
    old.removeAttribute('style');
    draw();
    now = find();
    if (!now) return;
    now.style.viewTransitionName = 'cover';
    around = [];
    for (let el = now; el; el = el.parentElement) if (getComputedStyle(el).contentVisibility === 'auto') around.push(el);
    for (const el of around) el.style.contentVisibility = 'visible'; // What is new is skipped until its first frame, and has no picture then.
  });
  mine.ready.catch(() => {}); // The next one may cut it short.
  try { await mine.finished; } finally { for (const el of [now, ...around || []]) el?.removeAttribute('style'); if (morphing === mine) morphing = null; }
}
