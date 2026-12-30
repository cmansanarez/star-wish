// Builds stand-in models (one palmistry hand, eight stars) as real .glb files,
// plus the matching line-art hand used while loading and when WebGL is missing.
//
//   npm run placeholders            only writes files that do not exist yet
//   npm run placeholders -- --force overwrites whatever is in public/assets
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// GLTFExporter expects the browser's FileReader.
globalThis.FileReader = class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then(buffer => { this.result = buffer; this.onloadend(); });
  }
};

const force = process.argv.includes('--force');
const out = new URL('../public/assets/', import.meta.url);
mkdirSync(out, { recursive: true });

const HONEYDEW = '#cae2d3', LAVENDER = '#8982b0', LIME = '#3acf3f', VIOLET = '#30173a', INDIGO = '#313b72';
const material = (name, color, roughness = .45, metalness = 0, extra = {}) =>
  Object.assign(new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra }), { name });

async function save(name, object) {
  const file = new URL(name, out);
  if (existsSync(file) && !force) return console.log(`kept   ${name} (already there)`);
  const data = await new GLTFExporter().parseAsync(object, { binary: true });
  writeFileSync(file, Buffer.from(data));
  console.log(`wrote  ${name}  ${(data.byteLength / 1024).toFixed(0)} KB`);
}

/* ---------- The hand: a signed distance field turned into a mesh ---------- */
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
function cone(p, a, b, ra, rb) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  const px = p[0] - a[0], py = p[1] - a[1], pz = p[2] - a[2];
  const t = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
  return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (ra + (rb - ra) * t);
}
const blob = (p, c, r) => {
  const k = Math.hypot((p[0] - c[0]) / r[0], (p[1] - c[1]) / r[1], (p[2] - c[2]) / r[2]);
  return (k - 1) * Math.min(...r);
};
const metacarpals = [
  [[.11, -.6, 0], [.30, .06, 0], .175, .125], [[.04, -.62, 0], [.105, .12, 0], .175, .125],
  [[-.04, -.62, 0], [-.10, .09, 0], .175, .122], [[-.12, -.6, 0], [-.295, -.02, 0], .17, .115]
];
const fingers = [
  [[.30, .08, 0, .115], [.395, .47, .03, .1], [.435, .70, .05, .092], [.46, .89, .09, .074]],
  [[.105, .14, 0, .118], [.125, .59, .03, .103], [.13, .85, .055, .094], [.13, 1.06, .1, .076]],
  [[-.10, .11, 0, .113], [-.15, .53, .03, .099], [-.18, .78, .05, .09], [-.2, .98, .09, .073]],
  [[-.295, .0, 0, .1], [-.405, .32, .025, .084], [-.455, .51, .04, .077], [-.49, .67, .07, .062]],
  [[.3, -.36, .05, .15], [.53, -.08, .09, .115], [.655, .1, .1, .102], [.73, .27, .09, .076]]
];
function hand(p) {
  let palm = 1e3;
  for (const [a, b, ra, rb] of metacarpals) palm = smin(palm, cone(p, a, b, ra, rb), .1);
  palm = smin(palm, cone(p, [.17, -.62, 0], [.33, -.32, .04], .16, .15), .12);
  palm = smin(palm, blob(p, [.19, -.33, .1], [.17, .25, .125]), .08);   // Mount of Venus
  palm = smin(palm, blob(p, [-.2, -.36, .07], [.13, .25, .125]), .08);  // Mount of the Moon
  palm = smin(palm, cone(p, [.07, -.6, 0], [.055, -1.2, 0], .175, .165), .1);
  palm = smin(palm, cone(p, [-.07, -.6, 0], [-.055, -1.2, 0], .175, .165), .1);
  let digits = 1e3;
  for (const f of fingers) {
    let d = 1e3;
    for (let i = 0; i < 3; i++) d = smin(d, cone(p, f[i], f[i + 1], f[i][3], f[i + 1][3]), .03);
    digits = Math.min(digits, d);
  }
  return Math.max(smin(palm, digits, .07), -1.12 - p[1]);
}

// Surface nets: smooth, compact and only a few lines long.
function mesh(field, min, max, step) {
  const n = min.map((m, i) => Math.ceil((max[i] - m) / step) + 1);
  const at = (x, y, z) => x + n[0] * (y + n[1] * z);
  const values = new Float32Array(n[0] * n[1] * n[2]);
  for (let z = 0; z < n[2]; z++) for (let y = 0; y < n[1]; y++) for (let x = 0; x < n[0]; x++)
    values[at(x, y, z)] = field([min[0] + x * step, min[1] + y * step, min[2] + z * step]);
  const ids = new Int32Array(values.length).fill(-1), positions = [], index = [];
  const corners = [...Array(8)].map((_, i) => [i & 1, i >> 1 & 1, i >> 2 & 1]);
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let z = 0; z < n[2] - 1; z++) for (let y = 0; y < n[1] - 1; y++) for (let x = 0; x < n[0] - 1; x++) {
    const v = corners.map(([i, j, k]) => values[at(x + i, y + j, z + k)]);
    let sum = [0, 0, 0], count = 0;
    for (const [a, b] of edges) if ((v[a] < 0) !== (v[b] < 0)) {
      const t = v[a] / (v[a] - v[b]);
      for (let i = 0; i < 3; i++) sum[i] += corners[a][i] + (corners[b][i] - corners[a][i]) * t;
      count++;
    }
    if (!count) continue;
    ids[at(x, y, z)] = positions.length / 3;
    positions.push(...[x, y, z].map((c, i) => min[i] + (c + sum[i] / count) * step));
  }
  for (let z = 1; z < n[2] - 1; z++) for (let y = 1; y < n[1] - 1; y++) for (let x = 1; x < n[0] - 1; x++) {
    const inside = values[at(x, y, z)] < 0;
    for (let axis = 0; axis < 3; axis++) {
      const d = [0, 0, 0]; d[axis] = 1;
      if (inside === values[at(x + d[0], y + d[1], z + d[2])] < 0) continue;
      const u = [0, 0, 0], w = [0, 0, 0]; u[(axis + 1) % 3] = 1; w[(axis + 2) % 3] = 1;
      const q = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([i, j]) => ids[at(x - u[0] * i - w[0] * j, y - u[1] * i - w[1] * j, z - u[2] * i - w[2] * j)]);
      if (!inside) q.reverse();
      index.push(q[0], q[1], q[2], q[0], q[2], q[3]);
    }
  }
  const geometry = new THREE.BufferGeometry();
  const normals = [], e = .004;
  for (let i = 0; i < positions.length; i += 3) {
    const p = positions.slice(i, i + 3);
    const g = [0, 1, 2].map(k => { const a = [...p], b = [...p]; a[k] += e; b[k] -= e; return field(a) - field(b); });
    const l = Math.hypot(...g) || 1;
    normals.push(...g.map(c => c / l));
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(index);
  return geometry;
}

// Drop a flat drawing onto the front of the palm.
function project(x, y, lift = .001) {
  let z = .6;
  for (let i = 0; i < 80; i++) { const d = hand([x, y, z]); if (d < .0005 || z < -.3) break; z -= d * .7; }
  return new THREE.Vector3(x, y, z + lift);
}
const arcPoints = (x, y, r, from = 0, to = Math.PI * 2, n = 24) =>
  [...Array(n + 1)].map((_, i) => { const a = from + (to - from) * i / n; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });
const starPoints = (x, y, r, points, inner) =>
  [...Array(points * 2 + 1)].map((_, i) => { const a = Math.PI / 2 + i * Math.PI / points, d = i % 2 ? r * inner : r; return [x + Math.cos(a) * d, y + Math.sin(a) * d]; });

const curves = [ // smooth palm lines
  [[.35, -.05], [.21, -.09], [.09, -.2], [.055, -.38], [.11, -.6]],                // life
  [[.36, -.06], [.18, -.12], [-.02, -.18], [-.2, -.27], [-.31, -.36]],             // head
  [[-.385, -.08], [-.22, -.06], [-.04, -.03], [.1, .03], [.17, .12]],              // heart
  [[-.03, -.64], [-.04, -.48], [-.02, -.33], [.01, -.24]],                         // fate
  [[-.17, -.79], [0, -.825], [.17, -.79]], [[-.17, -.84], [0, -.875], [.17, -.84]] // rascettes
];
const figures = [ // small engraved signs, drawn as straight segments
  starPoints(.235, -.36, .075, 8, .42), arcPoints(.235, -.36, .1),
  [...arcPoints(-.2, -.5, .07, .8, 5.483), ...arcPoints(-.168, -.5, .0535, 5.0, 1.2)], // moon
  starPoints(.43, .66, .045, 4, .3), starPoints(.13, .8, .045, 5, .42), starPoints(-.18, .74, .042, 6, .55), starPoints(-.452, .48, .038, 4, .3),
  arcPoints(.345, .27, .035), arcPoints(.115, .36, .035), arcPoints(-.125, .32, .035), arcPoints(-.35, .16, .03),
  starPoints(.66, .11, .042, 5, .42)
];
for (let i = 0; i < 12; i++) { // rays around the sun on the Mount of Venus
  const a = i * Math.PI / 6, c = Math.cos(a), s = Math.sin(a);
  figures.push([[.235 + c * .115, -.36 + s * .115], [.235 + c * .138, -.36 + s * .138]]);
}
const smooth = points => new THREE.SplineCurve(points.map(p => new THREE.Vector2(...p))).getPoints(points.length * 8).map(p => [p.x, p.y]);
const drawings = [...curves.map(c => ({ points: smooth(c), r: .0072 })), ...figures.map(points => ({ points, r: .0055 }))];

function inkGeometry() {
  return mergeGeometries(drawings.map(({ points, r }) => {
    const path = new THREE.CurvePath();
    const v = points.map(([x, y]) => project(x, y));
    for (let i = 1; i < v.length; i++) path.add(new THREE.LineCurve3(v[i - 1], v[i]));
    return new THREE.TubeGeometry(path, Math.max(2, v.length), r, 5);
  }));
}
function buildHand() {
  const group = new THREE.Group(); group.name = 'PalmistryHand';
  group.add(Object.assign(new THREE.Mesh(mesh(hand, [-.72, -1.2, -.3], [.95, 1.25, .36], .03), material('Porcelain', HONEYDEW, .38)), { name: 'Hand' }));
  group.add(Object.assign(new THREE.Mesh(inkGeometry(), material('Ink', VIOLET, .7)), { name: 'PalmLines' }));
  const cuff = new THREE.LatheGeometry([[0, -1.22], [.3, -1.22], [.315, -1.19], [.3, -1.16], [.265, -1.15], [.265, -1.1], [.285, -1.085], [.265, -1.07], [0, -1.07]].map(p => new THREE.Vector2(...p)), 40);
  cuff.scale(1, 1, .82);
  group.add(Object.assign(new THREE.Mesh(cuff, material('Cuff', LAVENDER, .35, .35)), { name: 'Cuff' }));
  return group;
}

/* ---------- Matching line art, traced from the same field ---------- */
function outline() {
  // March around the silhouette by casting from a point on each bone.
  const step = .02, inside = (x, y) => { let d = 1e3; for (let z = -.1; z <= .2; z += .05) d = Math.min(d, hand([x, y, z])); return d; };
  const segments = new Map(), key = p => p.map(c => Math.round(c * 1e4)).join();
  for (let x = -.75; x < .95; x += step) for (let y = -1.2; y < 1.25; y += step) {
    const c = [[x, y], [x + step, y], [x + step, y + step], [x, y + step]], v = c.map(p => inside(...p));
    const cross = [];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; if ((v[i] < 0) !== (v[j] < 0)) { const t = v[i] / (v[i] - v[j]); cross.push({ p: [0, 1].map(k => c[i][k] + (c[j][k] - c[i][k]) * t), leaving: v[i] < 0 }); } }
    for (let i = 0; i + 1 < cross.length; i += 2) { const [a, b] = cross[i].leaving ? [cross[i], cross[i + 1]] : [cross[i + 1], cross[i]]; segments.set(key(a.p), [a.p, b.p]); }
  }
  let best = [];
  while (segments.size) {
    let [k, [first, next]] = segments.entries().next().value; const loop = [first];
    segments.delete(k);
    for (let s; (s = segments.get(key(next))); next = s[1]) { loop.push(next); segments.delete(key(next)); }
    if (loop.length > best.length) best = loop;
  }
  return best.filter((_, i) => i % 3 === 0);
}
const svg = ([x, y]) => `${((x + .8) * 100).toFixed(1)} ${((1.2 - y) * 100).toFixed(1)}`;
const line = (points, close = false) => 'M' + points.map(svg).join('L') + (close ? 'Z' : '');
writeFileSync(new URL('../src/hand-art.js', import.meta.url),
  `// Generated by scripts/make-placeholders.mjs. Shown while the 3D hand loads, and if it cannot.\n` +
  `export const handArt = \`<svg viewBox="0 0 180 244" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path stroke-width="1.3" d="${line(outline(), true)}"/><path stroke-width=".8" d="${drawings.map(d => line(d.points)).join('')}"/></svg>\`;\n`);

/* ---------- Eight stars ---------- */
// A faceted star: a rim of alternating points with a raised centre on both faces.
function faceted(radii, depth, rimTwist = 0) {
  const n = radii.length, rim = radii.map((r, i) => { const a = Math.PI / 2 + i * 2 * Math.PI / n + rimTwist; return [Math.cos(a) * r, Math.sin(a) * r, 0]; });
  const p = [];
  for (let i = 0; i < n; i++) { const a = rim[i], b = rim[(i + 1) % n]; p.push(0, 0, depth, ...a, ...b, 0, 0, -depth, ...b, ...a); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
}
const alternate = (n, ...r) => [...Array(n * r.length)].map((_, i) => r[i % r.length]);
function puffy(points, inner, thickness) {
  const shape = new THREE.Shape(starPoints(0, 0, .72, points, inner).slice(0, -1).map(p => new THREE.Vector2(...p)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: true, bevelThickness: .16, bevelSize: .16, bevelSegments: 6, steps: 1 });
  g.translate(0, 0, -thickness / 2); g.deleteAttribute('uv'); g.deleteAttribute('normal');
  const smoothed = mergeVertices(g, 1e-3); smoothed.computeVertexNormals();
  return smoothed;
}
const honey = () => material('Honeydew', HONEYDEW, .32, .15), lav = () => material('Lavender', LAVENDER, .3, .25), lime = () => material('Lime', LIME, .35, .1);
const ring = (r, t) => new THREE.TorusGeometry(r, t, 10, 56);
const stars = [
  ['Classic five-point', [[faceted(alternate(5, 1, .42), .34), honey()]]],
  ['North star', [[faceted(alternate(4, 1, .22), .3), lime()], [faceted(alternate(4, .55, .2), .22, Math.PI / 4), honey()]]],
  ['Six-point', [[faceted(alternate(6, 1, .577), .3), lav()], [faceted(alternate(6, .48, .277), .42, Math.PI / 6), honey()]]],
  ['Compass rose', [[faceted(alternate(8, 1, .3, .66, .3), .32).rotateZ(0), honey()], [ring(.5, .025), lav()]]],
  ['Sunburst', [[faceted(alternate(12, 1, .6), .16), lav()], [new THREE.SphereGeometry(.4, 24, 16).scale(1, 1, .75), honey()]]],
  ['Crystal', [[mergeGeometries([new THREE.TetrahedronGeometry(1), new THREE.TetrahedronGeometry(1).rotateZ(Math.PI / 2)]).rotateY(.5).rotateX(.3), honey()]]],
  ['Puffy', [[puffy(5, .55, .12), lime()]]],
  ['Ringed star', [[faceted(alternate(5, .74, .32), .3), lav()], [ring(.9, .035).rotateX(1.15).rotateY(.3), honey()]]]
];

await save('hand.glb', buildHand());
for (const [i, [name, parts]] of stars.entries()) {
  const group = new THREE.Group(); group.name = name;
  for (const [geometry, mat] of parts) { geometry.deleteAttribute('uv'); group.add(new THREE.Mesh(geometry, mat)); }
  await save(`star-${i + 1}.glb`, group);
}
