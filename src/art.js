// Line art in the spirit of early printed tarot. All strokes use currentColor.
const f = n => n.toFixed(1);
const at = (x, y, r, a) => `${f(x + Math.cos(a) * r)} ${f(y + Math.sin(a) * r)}`;
export const starPath = (x, y, r, points = 4, inner = .28, turn = 0) =>
  'M' + [...Array(points * 2)].map((_, i) => at(x, y, i % 2 ? r * inner : r, turn - Math.PI / 2 + i * Math.PI / points)).join('L') + 'Z';
// Alternating long and short rays, optionally only through part of a circle.
const rays = (x, y, from, to, count, start = 0, end = Math.PI * 2, short = .55) =>
  [...Array(count)].map((_, i) => {
    const a = start + (end - start) * i / count, r = i % 2 ? from + (to - from) * short : to;
    return `M${at(x, y, from, a)}L${at(x, y, r, a)}`;
  }).join('');
const art = body => `<svg class="art" viewBox="0 0 200 250" aria-hidden="true">${body}</svg>`;
const sparks = (...list) => `<path class="ink" stroke="none" d="${list.map(([x, y, r]) => starPath(x, y, r, 4, .2)).join('')}"/>`;

export const cardArt = [
  // A gift you carry: a lantern with a star for a flame.
  art(`<path d="${rays(100, 138, 62, 94, 14, -.9, 1.03)}${rays(100, 138, 62, 94, 14, Math.PI - .9, Math.PI + 1.03)}"/>
    <circle cx="100" cy="30" r="12"/><path d="M100 42v12M72 78q4-24 28-24t28 24zM66 78h68v8H66zM72 86l-8 98h72l-8-98M60 184h80v9H60zM68 193l-6 13h76l-6-13M84 86l-5 98M116 86l5 98M80 70q6-11 20-11t20 11"/>
    <path d="${starPath(100, 136, 27, 8, .46)}"/><path class="ink" d="${starPath(100, 136, 13, 8, .46)}"/>
    ${sparks([26, 44, 9], [174, 44, 9], [24, 222, 7], [176, 222, 7])}<path d="M52 226q48 12 96 0M66 234q34 8 68 0"/>`),
  // An adventure ahead: a small ship under a large sun.
  art(`<circle cx="142" cy="62" r="19"/><circle cx="142" cy="62" r="14"/><path d="${rays(142, 62, 23, 38, 24)}"/>
    <path d="M96 58v112M96 66q-46 42-50 88 28-9 50 0zM100 78q42 32 44 76-24-8-44 0zM96 58l-19-6 19-7zM86 78q-22 34-24 70M74 92q-10 24-12 56M110 90q18 30 19 58"/>
    <path d="M34 170h132q-9 31-30 36H64q-23-6-30-36zM40 180h120M46 190h107"/>
    <path d="M14 208q12-11 24 0t24 0 24 0 24 0 24 0 24 0 24 0M24 219q12-11 24 0t24 0 24 0 24 0 24 0 24 0M38 230q12-11 24 0t24 0 24 0 24 0 24 0"/>
    <path d="M26 104q8-9 14 0 6-9 14 0M160 122q6-7 11 0 5-7 11 0"/>${sparks([34, 40, 10], [66, 22, 6], [22, 72, 5], [182, 148, 6])}`),
  // A wish for you: a birthday candle whose flame is a falling star.
  art(`<path d="${rays(100, 74, 36, 60, 27, Math.PI * .68, Math.PI * 2.45)}"/><path d="${starPath(100, 74, 27, 5, .44)}"/><path class="ink" d="${starPath(100, 74, 13, 5, .44)}"/>
    <path d="M100 98v12M91 112h18v52H91zM91 126l18-11M91 140l18-11M91 154l18-11"/>
    <path d="M58 164h84v26H58zM58 170q7 11 14 0t14 0 14 0 14 0 14 0 14 0M40 190h120v34H40zM40 197q7.5 13 15 0t15 0 15 0 15 0 15 0 15 0 15 0 15 0M28 224h144l-10 10H38z"/>
    <path d="M154 26q20 4 26 22-14-13-32-10M20 48q6-18 26-22-10 10-14 24"/>${sparks([30, 92, 8], [170, 92, 8], [24, 150, 6], [176, 150, 6])}`)
];

export const cardBack = `<svg class="art" viewBox="0 0 125 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <circle cx="62.5" cy="100" r="30"/><circle cx="62.5" cy="100" r="26"/><path d="${rays(62.5, 100, 33, 50, 32)}"/><path d="${starPath(62.5, 100, 23, 8, .5)}"/><path d="${starPath(62.5, 100, 11, 8, .4)}"/>
  <path d="M8 40Q8 8 40 8M117 40q0-32-32-32M8 160q0 32 32 32M117 160q0 32-32 32"/><path class="ink" d="${starPath(20, 20, 7)}${starPath(105, 20, 7)}${starPath(20, 180, 7)}${starPath(105, 180, 7)}${starPath(62.5, 26, 5)}${starPath(62.5, 174, 5)}"/></svg>`;

const shapes = [[5, .42], [4, .26], [6, .57], [8, .5], [12, .68], [4, .5], [5, .62], [7, .5]];
export const flatStar = i => `<svg viewBox="-50 -50 100 100" aria-hidden="true"><path d="${starPath(0, 0, 48, ...shapes[i])}"/></svg>`;

const ticks = (count, a, b) => rays(0, 0, a, b, count, 0, Math.PI * 2, 1);
export const halo = `<circle r="150"/><circle r="170"/><circle r="174" opacity=".5"/><path d="${ticks(72, 164, 170)}${ticks(12, 150, 170)}"/><path opacity=".55" d="${rays(0, 0, 178, 198, 72)}"/>` +
  `<path fill="#8982b0" stroke="none" d="${[...Array(12)].map((_, i) => { const a = (i + .5) * Math.PI / 6; return starPath(Math.cos(a) * 158, Math.sin(a) * 158, 4.5); }).join('')}"/>`;

export const dust = () => {
  let s = 7;
  const random = () => (s = s * 16807 % 2147483647) / 2147483647;
  return [...Array(90)].map(() => `<circle cx="${f(random() * 100)}%" cy="${f(random() * 100)}%" r="${f(.4 + random() * .9)}" opacity="${f(.2 + random() * .5)}"/>`).join('');
};
