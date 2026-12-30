import { cardArt, cardBack, dust, flatStar, halo } from './art.js';
import { loadTone, startAudio } from './audio.js';
import { handArt } from './hand-art.js';

const $ = selector => document.querySelector(selector);
const body = document.body;

/* ---------- Personalization (see card.config.js) ---------- */
const card = {
  name: '', greeting: 'Happy birthday!', greetingWithName: 'Happy birthday, {name}!',
  invitation: '', button: 'Read my stars', signature: '',
  models: { hand: { file: 'assets/hand.glb' }, stars: [{ file: 'assets/star-1.glb' }] },
  reading: [['A gift you carry', 'You make ordinary days worth retelling.'], ['An adventure ahead', 'A good surprise is on its way.'], ['A wish for you', 'May this year be a kind one.']]
    .map(([theme, fortune]) => ({ theme, fortunes: [fortune] })),
  ...window.CARD
};
// Names from the link are only ever written as text, never as HTML.
const fromLink = new URLSearchParams(location.search).get('name') ?? '';
const tidy = text => [...String(text).replace(/[\p{Cc}\p{Cf}\s]+/gu, ' ').trim()].slice(0, 60).join('');
const name = tidy(fromLink) || tidy(card.name);
if (name) {
  const [before, ...after] = card.greetingWithName.split('{name}'), who = document.createElement('span');
  who.textContent = name + after.join(name);
  $('#hello').replaceChildren(before, who);
} else $('#hello').textContent = card.greeting;
$('#hello').classList.toggle('long', $('#hello').textContent.length > 30);
$('#invitation').textContent = card.invitation;
$('#begin').textContent = card.button;
$('#signature').textContent = $('#card-signature').textContent = card.signature;

$('#hand-art').innerHTML = handArt;
$('#halo').innerHTML = halo;
$('#dust').innerHTML = dust();
$('.back').innerHTML = cardBack;

/* ---------- The eight stars ---------- */
const NOTES = ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5'];
const TALL = [[.16, .15], [.5, .1], [.84, .17], [.68, .43], [.31, .41], [.15, .71], [.5, .7], [.84, .84]];
const WIDE = [[.09, .34], [.3, .14], [.53, .27], [.75, .13], [.91, .42], [.69, .6], [.42, .66], [.14, .82]];
const sky = $('#stars'), status = $('#status'), flat = $('#flat');
const buttons = NOTES.map((note, i) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'star';
  button.innerHTML = `${flatStar(i)}<b aria-hidden="true">${i + 1}</b>`;
  sky.append(button);
  return button;
});
const flatOn = () => flat.getAttribute('aria-pressed') === 'true';
function label(i) {
  const pick = chosen.findIndex(c => c.star === i);
  buttons[i].setAttribute('aria-label', `Star ${i + 1}, ${(i === 6 && flatOn() ? 'B flat 4' : NOTES[i])}${pick < 0 ? '' : `, drew card ${pick + 1}`}`);
}

/* ---------- 3D, loaded after the greeting has painted ---------- */
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let scene, wantStars;
const spots = [];
function layout() {
  const app = $('#app').getBoundingClientRect(), hand = $('#hand-space').getBoundingClientRect(), field = sky.getBoundingClientRect();
  const points = field.width > field.height * 1.15 ? WIDE : TALL;
  // As large as the closest pair of stars allows.
  let nearest = Infinity;
  points.forEach((a, i) => points.slice(i + 1).forEach(b => { nearest = Math.min(nearest, Math.hypot((a[0] - b[0]) * field.width, (a[1] - b[1]) * field.height)); }));
  const size = Math.max(56, Math.min(nearest * .97, 170, field.width * .27));
  points.forEach(([x, y], i) => {
    // Never let a target spill out of the star field.
    const px = Math.min(field.width - size / 2, Math.max(size / 2, x * field.width)), py = Math.min(field.height - size / 2, Math.max(size / 2, y * field.height));
    Object.assign(buttons[i].style, { left: `${px}px`, top: `${py}px`, width: `${size}px`, height: `${size}px` });
    spots[i] = { x: field.x + px, y: field.y + py - size * .06, size: size * [.68, .74, .66, .72, .66, .7, .64, .72][i] };
  });
  $('#lines').innerHTML = spots.slice(1).map((b, i) => {
    const a = spots[i], d = Math.hypot(b.x - a.x, b.y - a.y), gap = size * .46 / d;
    if (gap > .46) return '';
    const mix = t => [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t];
    const [x1, y1] = mix(gap), [x2, y2] = mix(1 - gap);
    return `<path d="M${x1} ${y1}L${x2} ${y2}"/>`;
  }).join('');
  const root = $('#app').style, middle = { x: hand.x + hand.width / 2, y: hand.y + hand.height / 2, width: hand.width, height: hand.height };
  root.setProperty('--hx', `${middle.x}px`);
  root.setProperty('--hy', `${middle.y}px`);
  root.setProperty('--hs', `${Math.min(hand.height * 1.12, app.width * 1.12)}px`);
  scene?.layout(app, middle, spots);
}
const flatFallback = () => { body.classList.add('no-3d'); body.classList.remove('hand-ready', 'stars-ready'); };
async function load3D() {
  // Fetch the hand alongside the 3D code rather than after it.
  const handFile = fetch(card.models.hand.file).then(r => { if (!r.ok) throw new Error(`${r.status} ${r.url}`); return r.arrayBuffer(); });
  handFile.catch(() => {});
  try {
    const { createScene } = await import('./scene.js');
    scene = createScene({
      canvas: $('#scene'), models: card.models, reducedMotion: reduced.matches,
      onHand: () => body.classList.add('hand-ready'),
      onStars: () => body.classList.add('stars-ready'),
      onLost: flatFallback,
      onRestored: ready => { body.classList.remove('no-3d'); body.classList.toggle('hand-ready', ready.hand); body.classList.toggle('stars-ready', ready.stars); }
    });
  } catch (error) {
    console.warn('3D is unavailable; using line art.', error);
    loadTone().catch(() => {});
    return flatFallback();
  }
  reduced.addEventListener('change', () => scene.setStill(reduced.matches));
  layout();
  if (body.dataset.view === 'stars') scene.showStars();
  // The hand comes first on a slow connection, unless the stars are already wanted.
  const hand = scene.loadHand(handFile).catch(error => { console.warn('Hand model unavailable; using line art.', error); });
  await Promise.race([hand, new Promise(resolve => { wantStars = resolve; if (body.dataset.view === 'stars') resolve(); })]);
  loadTone().catch(() => {});
  scene.loadStars().catch(error => console.warn('Star models unavailable; using line art.', error));
}
new ResizeObserver(layout).observe($('#app'));
new ResizeObserver(layout).observe($('#hand-space'));
new ResizeObserver(layout).observe(sky);
requestAnimationFrame(() => setTimeout(load3D));

// Tap the hand: it spins, and lime light spills from its outline. The canvas is
// transparent, so a drop shadow follows the model's exact silhouette.
const lime = '#3acf3f', glow = `drop-shadow(0 0 5px ${lime}) drop-shadow(0 0 20px ${lime})`;
const dark = 'drop-shadow(0 0 0 #3acf3f00) drop-shadow(0 0 0 #3acf3f00)';
const glowing = new Map();
$('#hand').addEventListener('click', () => {
  scene?.hitHand();
  for (const layer of [$('#scene'), $('#hand-art')]) {
    const now = getComputedStyle(layer).filter; // carry on from the current glow on repeat taps
    glowing.get(layer)?.cancel();
    glowing.set(layer, layer.animate([{ filter: now === 'none' ? dark : now }, { filter: glow, offset: .14 }, { filter: glow, offset: .5 }, { filter: dark }], { duration: 2400, easing: 'ease-in-out' }));
  }
  if (!reduced.matches) $('#hand-art').firstElementChild.animate([{ transform: 'scaleX(-1) rotateY(0)' }, { transform: 'scaleX(-1) rotateY(360deg)' }], { duration: 1500, easing: 'cubic-bezier(.2,.7,.3,1)' });
});

$('#begin').addEventListener('click', () => {
  glowing.forEach(animation => animation.cancel());
  body.dataset.view = 'stars';
  $('#greeting').inert = true;
  $('#sky').inert = false;
  wantStars?.();
  scene?.showStars();
  buttons[0].focus({ preventScroll: true });
  // The tap unlocks sound; the first note waits for the stars to settle.
  playBirthday(1.9);
});

/* ---------- Playing ---------- */
const MIN_NOTE = .2;
const held = new Map(); // notes held down, keyed by pointer id or key code
let take = [], recordedAt = null, session = null;
const soundFailed = () => { status.textContent = 'Sound could not start. Tap a star to try again.'; };

function shine(i) {
  scene?.hit(i);
  buttons[i].classList.add('lit');
  clearTimeout(buttons[i].timer);
  buttons[i].timer = setTimeout(() => buttons[i].classList.remove('lit'), 260);
  const ring = document.createElement('span'), box = $('#ripples');
  ring.className = 'ripple';
  ring.style.cssText = `left:${spots[i].x}px;top:${spots[i].y}px;--size:${spots[i].size * 1.6}px`;
  ring.addEventListener('animationend', () => ring.remove(), { once: true });
  if (box.childElementCount > 23) box.firstChild.remove();
  box.append(ring);
}
async function press(key, star, isFlat) {
  if (held.has(key)) return;
  const note = isFlat ? 'Bb4' : NOTES[star];
  const entry = { star, note, started: performance.now(), released: false };
  held.set(key, entry);
  shine(star);
  scene?.hold(star, true);
  if (recordedAt !== null) {
    entry.event = { star, note, duration: MIN_NOTE, offset: (entry.started - recordedAt) / 1000 };
    take.push(entry.event);
    if (take.length === 256) stopRecording();
  }
  choose(star, note);
  try {
    const engine = await startAudio();
    // Let go before sound was ready (a first tap on a phone): play a short note.
    if (entry.released) engine.play(note, MIN_NOTE, engine.now());
    else { engine.attack(note); entry.engine = engine; }
  } catch { soundFailed(); }
}
function release(key) {
  const entry = held.get(key);
  if (!entry) return;
  held.delete(key);
  entry.released = true;
  if (![...held.values()].some(other => other.star === entry.star)) scene?.hold(entry.star, false);
  const time = (performance.now() - entry.started) / 1000;
  if (entry.event) entry.event.duration = Math.max(MIN_NOTE, time);
  entry.engine?.release(entry.note, Math.max(0, MIN_NOTE - time));
  scheduleReveal();
}
const releaseAll = () => [...held.keys()].forEach(release);

buttons.forEach((button, star) => {
  let byPointer = false;
  button.addEventListener('pointerdown', event => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    byPointer = true;
    press('pointer' + event.pointerId, star, star === 6 && flatOn());
  });
  // Enter, Space and assistive tech arrive as a click with no pointer behind it.
  button.addEventListener('click', event => {
    const handled = byPointer && event.detail !== 0;
    byPointer = false;
    if (handled) return;
    press('click', star, star === 6 && flatOn());
    release('click');
  });
  button.addEventListener('contextmenu', event => event.preventDefault());
});
document.addEventListener('keydown', event => {
  const digit = /^(?:Digit|Numpad)([1-8])$/.exec(event.code);
  if (!digit || body.dataset.view !== 'stars' || dialog.open || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
  const star = digit[1] - 1;
  press(event.code, star, star === 6 && (event.shiftKey || flatOn()));
});
document.addEventListener('keyup', event => release(event.code));
['pointerup', 'pointercancel'].forEach(type => document.addEventListener(type, event => release('pointer' + event.pointerId)));
// Never leave a note stuck, or a song running, once the page is out of sight.
addEventListener('blur', releaseAll);
document.addEventListener('visibilitychange', () => { if (document.hidden) { releaseAll(); stopPlayback(); } });

/* ---------- Recording and playback ---------- */
const birthday = $('#birthday'), record = $('#record'), replay = $('#replay'), learn = $('#learn');
function refreshTools() {
  const recording = recordedAt !== null;
  for (const [button, idle, on, off] of [
    [birthday, 'Birthday song', session?.button === birthday, recording || session?.button === replay],
    [record, 'Record', recording, !!session],
    [replay, 'Replay', session?.button === replay, recording || session?.button === birthday || !take.length]
  ]) {
    button.lastElementChild.textContent = on ? 'Stop' : idle;
    button.setAttribute('aria-label', on ? `Stop ${{ 'Birthday song': 'the birthday song', Record: 'recording', Replay: 'replay' }[idle]}` : idle);
    button.classList.toggle('on', on);
    button.disabled = !on && off;
  }
}
function stopRecording() {
  recordedAt = null;
  refreshTools();
  prompt(take.length === 256 ? 'Saved at 256 notes. Tap Replay to hear it.' : take.length ? 'Saved. Tap Replay to hear it.' : 'Nothing recorded yet. Tap Record, then play.');
  scheduleReveal();
}
record.addEventListener('click', () => {
  if (recordedAt !== null) return stopRecording();
  take = [];
  recordedAt = performance.now();
  refreshTools();
  prompt();
});
function stopPlayback(message) {
  if (!session) return;
  clearInterval(session.ticker);
  session.timers.forEach(clearTimeout);
  if (!session.finished) session.engine?.silence();
  session = null;
  refreshTools();
  prompt(message);
  scheduleReveal();
}
async function perform(button, notes, text, lead = .12) {
  if (session?.button === button) return stopPlayback();
  if (session || recordedAt !== null || !notes.length) return;
  const mine = session = { button, text, timers: new Set() };
  refreshTools();
  prompt();
  let engine;
  try { engine = await startAudio(); } catch { if (session === mine) { stopPlayback(); soundFailed(); } return; }
  if (session !== mine) return;
  mine.engine = engine;
  const start = engine.now() + lead - notes[0].offset;
  const end = start + Math.max(...notes.map(n => n.offset + n.duration)) + .45;
  let next = 0;
  // Schedule just ahead of the clock so Stop takes effect at once.
  mine.ticker = setInterval(() => {
    const now = engine.now();
    for (; next < notes.length && start + notes[next].offset < now + .08; next++) {
      const { star, note, duration, offset } = notes[next], when = Math.max(now, start + offset);
      engine.play(note, duration, when);
      const timer = setTimeout(() => { mine.timers.delete(timer); shine(star); }, (when - now + engine.delay()) * 1000);
      mine.timers.add(timer);
    }
    if (next === notes.length && now > end) { mine.finished = true; stopPlayback(); }
  }, 25);
}
const MELODY = [[1,.5],[1,.5],[2,1],[1,1],[4,1],[3,2],[1,.5],[1,.5],[2,1],[1,1],[5,1],[4,2],[1,.5],[1,.5],[8,1],[6,1],[4,1],[3,1],[2,2],[7,.5,true],[7,.5,true],[6,1],[4,1],[5,1],[4,2]];
let beat = 0;
const happyBirthday = MELODY.map(([key, beats, isFlat]) => {
  const event = { star: key - 1, note: isFlat ? 'Bb4' : NOTES[key - 1], duration: beats * .39, offset: beat };
  beat += beats * .46;
  return event;
});
const playBirthday = lead => perform(birthday, happyBirthday, 'Happy birthday! Sing along.', lead);
birthday.addEventListener('click', () => playBirthday());
replay.addEventListener('click', () => perform(replay, take, 'Playing your recording…'));
learn.addEventListener('click', () => {
  const open = $('#tune').hidden;
  $('#tune').hidden = !open;
  $('#slots').inert = open;
  body.classList.toggle('tune-open', open);
  learn.classList.toggle('on', open);
  learn.setAttribute('aria-expanded', open);
  prompt();
});
flat.addEventListener('click', () => {
  flat.setAttribute('aria-pressed', !flatOn());
  buttons[6].querySelector('b').textContent = flatOn() ? '♭7' : '7';
  label(6);
});

/* ---------- The three-card reading ---------- */
const dialog = $('#card'), flip = $('.flip'), numerals = ['I', 'II', 'III'];
const themes = card.reading.slice(0, 3);
let chosen = [], shown = 0, revealTimer, chordPlayed = false;
const decks = themes.map(() => []), lastFortune = [];
function deal(i) {
  if (!decks[i].length) {
    decks[i] = themes[i].fortunes.map(text => ({ text, order: Math.random() })).sort((a, b) => a.order - b.order).map(f => f.text);
    // pop() takes from the end; don't open a fresh deck with the card just seen.
    if (decks[i].length > 1 && decks[i].at(-1) === lastFortune[i]) decks[i].unshift(decks[i].pop());
  }
  return lastFortune[i] = decks[i].pop();
}
const slots = themes.map(({ theme }, i) => {
  const slot = document.createElement('button');
  slot.type = 'button';
  slot.className = 'slot';
  slot.innerHTML = '<span class="mini"></span><span></span>';
  slot.lastElementChild.textContent = theme;
  slot.addEventListener('click', () => openCard(i));
  $('#slots').append(slot);
  return slot;
});
function prompt(message) {
  const left = 3 - chosen.length;
  status.textContent = message
    ?? (recordedAt !== null ? 'Recording… play the stars.'
      : session ? session.text
      : !$('#tune').hidden ? 'Play it yourself'
      : left === 3 ? 'Choose three stars for your birthday reading.'
      : left ? `Choose ${left === 2 ? 'two more stars' : 'one last star'}.`
      : 'Tap a card to read it again.');
  $('#again').hidden = left > 0 || recordedAt !== null || !!session || !$('#tune').hidden;
}
function refreshCards() {
  slots.forEach((slot, i) => {
    const pick = chosen[i], drawn = !!pick;
    if (slot.classList.contains('drawn') !== drawn || !slot.firstElementChild.childElementCount) slot.firstElementChild.innerHTML = drawn ? cardArt[i] : cardBack;
    slot.classList.toggle('drawn', drawn);
    slot.classList.toggle('unread', drawn && !pick.seen);
    slot.disabled = !drawn;
    slot.setAttribute('aria-label', `Card ${i + 1}, ${themes[i].theme}, ${drawn ? 'read it' : 'not drawn yet'}`);
  });
  buttons.forEach((button, i) => { button.classList.toggle('chosen', chosen.some(c => c.star === i)); label(i); });
}
function choose(star, note) {
  if (chosen.length === 3 || chosen.some(c => c.star === star)) return;
  chosen.push({ star, note, text: deal(chosen.length), seen: false });
  refreshCards();
  prompt();
  scheduleReveal();
}
// Give the star its moment first, and never interrupt a held note, a take or a song.
function scheduleReveal() {
  clearTimeout(revealTimer);
  if (!chosen.some(c => !c.seen)) return;
  revealTimer = setTimeout(() => {
    if (!dialog.open && !held.size && !session && recordedAt === null) openCard(chosen.findIndex(c => !c.seen));
  }, 850);
}
function openCard(i) {
  const pick = chosen[i];
  if (!pick) return;
  const fresh = !pick.seen;
  shown = i;
  pick.seen = true;
  $('#card-numeral').textContent = numerals[i];
  $('#card-art').innerHTML = cardArt[i];
  $('#card-title').textContent = themes[i].theme;
  $('#card-text').textContent = pick.text;
  $('#card-signature').hidden = i !== 2 || !card.signature;
  $('#card-prev').disabled = i === 0;
  $('#card-forward').disabled = !chosen[i + 1];
  $('#card-next').textContent = chosen.some(c => !c.seen) ? 'Turn the next card' : chosen.length < 3 ? 'Choose another star' : 'Keep playing';
  flip.classList.toggle('again-a'); // same animation, new name: replays the turn
  refreshCards();
  if (!dialog.open) dialog.showModal();
  $('#card-next').focus({ preventScroll: true });
  if (i === 2 && fresh && !chordPlayed) closingChord();
}
async function closingChord() {
  chordPlayed = true;
  try {
    const engine = await startAudio();
    engine.play(chosen.map(c => c.note), 1.6, engine.now() + .45, .4);
    const reading = chosen;
    setTimeout(() => reading.forEach(c => shine(c.star)), 450);
  } catch { /* the card still reads fine in silence */ }
}
$('#card-next').addEventListener('click', () => {
  const next = chosen.findIndex(c => !c.seen);
  if (next < 0) dialog.close(); else openCard(next);
});
$('#card-prev').addEventListener('click', () => openCard(shown - 1));
$('#card-forward').addEventListener('click', () => openCard(shown + 1));
dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
dialog.addEventListener('close', () => { prompt(); });
$('#again').addEventListener('click', () => {
  clearTimeout(revealTimer);
  chosen = [];
  chordPlayed = false;
  refreshCards();
  prompt();
  buttons[0].focus({ preventScroll: true });
});

refreshCards();
refreshTools();
prompt();
layout();
