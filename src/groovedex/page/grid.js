// The lists of albums on the page. Thousands of albums are slow to make, and to hide and show, above all in Firefox. So the list of the whole library stays, folded to
// nothing while something else is shown, and a search or a filter gets a list of its own. What the person does not wait for is done in small steps, one for each frame.
import {render} from './lit.js';
import {cards, sorted} from './library.js';

const gone = []; // What nobody needs any more: elements, and their parts.
const boxes = new Set(), STEP = 40; // Albums in a step.
let shownBox = null, hiddenNow = true, working = false;
const onOneScreen = () => Math.ceil(innerWidth / 200) * (Math.ceil((scrollY + innerHeight) / 250) + 1); // And one more row.
// After the next frame, so that what the person waits for comes first.
export const afterFrame = work => requestAnimationFrame(() => setTimeout(work));

function fold(box, yes) {
  box.el.toggleAttribute('data-away', yes);
  Object.assign(box, {inert: yes, at: 0});
}
// `most`: how many albums it may make that are not there yet.
function fill(box, most) {
  const some = new Map();
  box.whole = true;
  for (const [name, all] of box.groups) {
    const before = box.there.get(name), ids = new Set(before !== all && before?.map(a => a.id) || []), now = before === all ? all : all.filter(a => ids.has(a.id) || most-- > 0);
    if (now.length) some.set(name, now.length === all.length ? all : now);
    if (now.length < all.length) box.whole = false;
  }
  box.there = some;
  render(cards(box, some), box.el.firstChild);
}
// `laid` is what `takeAlbums` gives. Without albums the last list stays, folded.
export function showGrid(place, laid) {
  const none = !laid?.shown?.length;
  if (none) { if (!hiddenNow) fold(shownBox, hiddenNow = true); place.toggleAttribute('data-empty', true); soon(); return; }
  let box = [...boxes].find(box => box.key === laid.key);
  const same = box && laid.news.every((one, at) => one === box.news[at]) && laid.shown.length === box.shown.length && laid.shown.every((a, at) => a === box.shown[at]);
  if (!box) {
    box = {there: new Map(), el: document.createElement('div')};
    box.el.className = 'fold'; box.el.append(Object.assign(document.createElement('div'), {className: 'albums'}));
    boxes.add(box);
  }
  if (!same) { Object.assign(box, laid, {groups: sorted(laid)}); fill(box, onOneScreen()); }
  if (!box.el.isConnected) place.append(box.el);
  if (shownBox && shownBox !== box && !hiddenNow) fold(shownBox, true);
  if (hiddenNow || shownBox !== box) fold(box, hiddenNow = false);
  place.toggleAttribute('data-empty', false);
  shownBox = box;
  for (const one of boxes) if (one !== box && !(one.main && one.group === box.group)) { boxes.delete(one); discard(one.el, one.el.querySelectorAll('.tile')); }
  soon();
}
// Takes an element out bit by bit: thousands of elements at once take long. Until then nobody finds it.
export function discard(el, parts) {
  el.toggleAttribute('data-away', true);
  for (const one of el.querySelectorAll('[id]')) one.removeAttribute('id');
  gone.push([el, [...parts]]);
  soon();
}
export const groupsShown = () => hiddenNow ? [] : shownBox.el.firstChild.children;
export const orderShown = () => hiddenNow ? [] : shownBox.groups.flatMap(([, all]) => all.map(a => `#album/${a.id}`));

// Small parts of the work: each does what fits in a frame, and says whether it found something. The browser works out style and places later, so the time cannot be measured here.
function seal(box) { // Hidden albums are not for the keyboard, a screen reader or the search of the browser.
  const all = box.el.firstChild.children;
  let some = 12;
  for (; some && box.at < all.length; box.at++) if (all[box.at].inert !== box.inert) { all[box.at].inert = box.inert; some--; }
  return some < 12;
}
function takeOut() {
  if (!gone.length) return false;
  const [el, parts] = gone[0];
  for (const part of parts.splice(-STEP)) part.remove();
  if (!parts.length) { el.remove(); gone.shift(); }
  return true;
}
const drawMore = () => !hiddenNow && !shownBox.whole && (fill(shownBox, STEP), true);
let drawsNext = false; // Old lists must not pile up while new ones are drawn.
const workOn = () => !hiddenNow && seal(shownBox) || ((drawsNext = !drawsNext) ? drawMore() || takeOut() : takeOut() || drawMore()) || [...boxes].some(box => (box !== shownBox || hiddenNow) && seal(box));
function soon() { if (!working) { working = true; afterFrame(() => { working = false; if (workOn()) soon(); }); } }
