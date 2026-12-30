// Reports what matters about every .glb in public/assets: weight, triangles,
// bounds, textures, compression and animation clips.   npm run models
import { readdirSync, readFileSync } from 'node:fs';

const dir = new URL('../public/assets/', import.meta.url);
const files = readdirSync(dir).filter(f => /\.glb$/i.test(f)).sort();
const kb = n => n > 1e6 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`;
let total = 0;

const multiply = (a, b) => { // column-major 4x4
  const o = Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
};
function local({ matrix, translation: t = [0, 0, 0], rotation: [x, y, z, w] = [0, 0, 0, 1], scale: s = [1, 1, 1] }) {
  if (matrix) return matrix;
  return [
    (1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0,
    2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0,
    2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, ...t, 1];
}

for (const file of files) {
  const data = readFileSync(new URL(file, dir));
  total += data.length;
  if (data.toString('latin1', 0, 4) !== 'glTF') { console.log(`\n${file}  NOT A VALID .glb`); continue; }
  const g = JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12)));
  const min = [1 / 0, 1 / 0, 1 / 0], max = min.map(v => -v);
  let triangles = 0;
  (function walk(ids, parent) {
    for (const id of ids ?? []) {
      const node = g.nodes[id], m = multiply(parent, local(node));
      for (const p of g.meshes?.[node.mesh]?.primitives ?? []) {
        const a = g.accessors[p.attributes.POSITION];
        triangles += (p.indices === undefined ? a.count : g.accessors[p.indices].count) / 3;
        const div = a.normalized ? { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }[a.componentType] ?? 1 : 1;
        for (let i = 0; i < 8; i++) {
          const v = [0, 1, 2].map(k => (i >> k & 1 ? a.max : a.min)[k] / div);
          for (let r = 0; r < 3; r++) { const c = m[r] * v[0] + m[4 + r] * v[1] + m[8 + r] * v[2] + m[12 + r]; min[r] = Math.min(min[r], c); max[r] = Math.max(max[r], c); }
        }
      }
      walk(node.children, m);
    }
  })(g.scenes?.[g.scene ?? 0]?.nodes, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const size = max.map((v, i) => v - min[i]);
  const thin = size.indexOf(Math.min(...size)), flat = size[thin] < .6 * Math.min(...size.filter((_, i) => i !== thin));
  const budget = /hand/i.test(file) ? 1.5e6 : 4e5;
  console.log(`\n${file}  ${kb(data.length)}${data.length > budget ? `  <- heavy for a phone; aim for under ${kb(budget)}` : ''}`);
  console.log(`  size       ${size.map(v => v.toFixed(2)).join(' x ')}${flat && thin < 2 ? `  (flat along ${'xy'[thin]}: the card will turn it to face front)` : ''}`);
  console.log(`  triangles  ${Math.round(triangles).toLocaleString('en')}   textures ${g.images?.length ?? 0}   compression ${(g.extensionsUsed ?? []).filter(e => /draco|meshopt/i.test(e)).join(', ') || 'none'}`);
  const unsupported = (g.extensionsUsed ?? []).filter(e => /basisu/i.test(e));
  if (unsupported.length) console.log(`  WARNING    ${unsupported.join(', ')} textures are not supported; use WebP or JPEG`);
  console.log(`  animation  ${g.animations?.map(a => a.name || 'unnamed').join(', ') || 'none'}`);
}
console.log(`\n${files.length} models, ${kb(total)} in total${total > 4e6 ? '  <- see "Slim down heavy models" in README.md' : ''}`);
