// The 3D layer. The page's own elements decide where things go; this file only
// draws models there. World units are CSS pixels / 100, measured at z = 0.
import {
  AnimationMixer, BackSide, Box3, Color, DirectionalLight, Group, HemisphereLight, Mesh, MeshBasicMaterial,
  NeutralToneMapping, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Scene, SphereGeometry, Vector3, WebGLRenderer
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader, DRACO_GLTF_CONFIG } from 'three/addons/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { createGlow } from './glow.js';

const FOV = 26, TURN = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const easeInOut = t => t * t * (3 - 2 * t);
const easeOutBack = t => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
const radians = d => d * Math.PI / 180;

/** Centre a loaded model on the origin and report its size after rotation. */
function prepare(gltf, { rotation } = {}) {
  const model = gltf.scene, turned = new Group(), root = new Group();
  model.traverse(o => { if (o.isLight || o.isCamera) o.visible = false; });
  turned.add(model);
  root.add(turned);
  if (rotation) turned.rotation.set(...rotation.map(radians));
  else {
    // Flat models exported lying down or edge-on: stand them up to face us.
    const s = new Box3().setFromObject(root, true).getSize(new Vector3());
    if (s.y < Math.min(s.x, s.z) * .6) turned.rotation.x = Math.PI / 2;
    else if (s.x < Math.min(s.y, s.z) * .6) turned.rotation.y = -Math.PI / 2;
  }
  const box = new Box3().setFromObject(root, true);
  if (box.isEmpty()) throw new Error('model has no visible geometry');
  turned.position.sub(box.getCenter(new Vector3()));
  return { root, size: box.getSize(new Vector3()), clips: gltf.animations };
}

/** Reflections from palette-colored panels, so metal and glazes have something to catch. */
function environment(renderer) {
  const room = new Scene();
  const add = (geometry, color, strength, position) => {
    const mesh = new Mesh(geometry, new MeshBasicMaterial({ color: new Color(color).multiplyScalar(strength), side: BackSide }));
    if (position) { mesh.position.set(...position); mesh.lookAt(0, 0, 0); mesh.rotateY(Math.PI); }
    room.add(mesh);
  };
  add(new SphereGeometry(20, 24, 12), '#313b72', .9);
  add(new PlaneGeometry(9, 12), '#cae2d3', 7, [-9, 7, 8]);
  add(new PlaneGeometry(5, 14), '#8982b0', 6, [12, 1, 2]);
  add(new PlaneGeometry(12, 4), '#3acf3f', 1.4, [2, -11, 5]);
  const pmrem = new PMREMGenerator(renderer);
  const { texture } = pmrem.fromScene(room, .03);
  pmrem.dispose();
  room.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
  return texture;
}

export function createScene({ canvas, models, reducedMotion, onHand, onStars, onLost, onRestored }) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.toneMapping = NeutralToneMapping;
  let ratio = Math.min(devicePixelRatio || 1, 2);
  const scene = new Scene(), camera = new PerspectiveCamera(FOV, 1, .1, 200);
  scene.environment = environment(renderer);
  scene.environmentIntensity = .55;
  // A raking key light picks out carved lines; the cool rim separates edges from the sky.
  const key = new DirectionalLight('#f4fff7', 2.5), rim = new DirectionalLight('#8982b0', 2.6);
  key.position.set(-5, 5, 5.5);
  rim.position.set(6, 2, -3);
  scene.add(key, rim, new HemisphereLight('#cae2d3', '#313b72', .7));

  const handSpot = new Group(), handFloat = new Group();
  handSpot.add(handFloat);
  scene.add(handSpot);
  const hand = { model: null, x: 0, y: 0, fit: 1, turn: 0, target: 0, glow: 0, lit: 0 };
  const aura = createGlow(renderer, '#3acf3f');
  const limelight = new DirectionalLight('#3acf3f', 0);
  limelight.position.set(2, -3, 5);
  scene.add(limelight);
  const stars = [...Array(8)].map((_, i) => ({ spot: new Group(), spin: new Group(), model: null, x: 0, y: 0, size: 1, turn: 0, target: 0, glow: 0, held: false, born: 0, glowing: [], phase: i * 1.7 }));
  for (const s of stars) { s.spot.add(s.spin); s.spot.visible = false; scene.add(s.spot); }

  const mixers = [];
  // Both decoders are bundled locally and only fetched if a model needs them.
  const draco = new DRACOLoader().setDecoderPath(DRACO_GLTF_CONFIG);
  const loader = new GLTFLoader().setDRACOLoader(draco).setMeshoptDecoder(MeshoptDecoder);
  let width = 1, height = 1, view = 'hand', left = 0, clock = 0, last = 0, frame = 0, still = reducedMotion, lost = false, slow = 0;

  function animate(root, clips) {
    if (!clips.length) return;
    const mixer = new AnimationMixer(root);
    mixer.clipAction(clips[0]).play();
    mixer.update(0);
    mixers.push(mixer);
  }

  async function loadHand(data) {
    const { file, rotation, scale = 1 } = models.hand;
    const loaded = prepare(await loader.parseAsync(await data, file.replace(/[^/]*$/, '')), { rotation });
    hand.model = { ...loaded, scale };
    handFloat.add(loaded.root);
    animate(loaded.root, loaded.clips);
    place();
    await renderer.compileAsync(scene, camera);
    wake();
    onHand();
  }

  async function loadStars() {
    const files = new Map();
    const fetchModel = entry => {
      const id = JSON.stringify([entry.file, entry.rotation]);
      if (!files.has(id)) files.set(id, loader.loadAsync(entry.file).then(g => prepare(g, entry)));
      return files.get(id);
    };
    const results = await Promise.allSettled(models.stars.slice(0, 8).map(fetchModel));
    const good = results.flatMap((r, i) => r.status === 'fulfilled' ? [{ ...r.value, entry: models.stars[i], i }] : []);
    results.forEach((r, i) => { if (r.status === 'rejected') console.warn(`Star model unavailable: ${models.stars[i].file}`, r.reason); });
    if (!good.length) throw new Error('no star models loaded');
    const seen = new Map();
    let spare = 0;
    stars.forEach((s, i) => {
      const source = good.find(g => g.i === i) ?? good[spare++ % good.length];
      const repeat = seen.get(source.root) ?? 0;
      seen.set(source.root, repeat + 1);
      const root = clone(source.root);
      root.traverse(o => {
        if (!o.isMesh) return;
        const copy = m => { const c = m.clone(); if (c.emissive) s.glowing.push({ m: c, color: c.emissive.clone(), strength: c.emissiveIntensity }); return c; };
        o.material = Array.isArray(o.material) ? o.material.map(copy) : copy(o.material);
      });
      // Repeats get their own tilt and size so no two look alike.
      const pose = new Group();
      pose.add(root);
      pose.rotation.set(repeat * .35 % .7, repeat * -.5 % .8, repeat * .62);
      pose.scale.setScalar((source.entry.scale ?? 1) * [1, .82, 1.1, .92][repeat % 4] / Math.max(source.size.x, source.size.y, source.size.z * .8));
      s.spin.add(pose);
      s.model = pose;
      s.born = clock;
      animate(root, source.clips);
    });
    place();
    stars.forEach(s => { s.spot.visible = true; });
    await renderer.compileAsync(scene, camera);
    stars.forEach(s => { s.spot.visible = false; });
    wake();
    onStars();
  }

  function place() {
    camera.aspect = width / height;
    camera.position.z = height / 200 / Math.tan(radians(FOV / 2));
    camera.updateProjectionMatrix();
    if (hand.model) {
      const { size, scale } = hand.model;
      // Leave room for the float, the slow turn, and perspective on the near side.
      hand.fit = scale * .93 * Math.min(hand.h / size.y, hand.w / Math.hypot(size.x, size.z * .35));
    }
    wake();
  }

  function layout(box, handBox, spots) {
    const toX = x => (x - box.width / 2) / 100, toY = y => (box.height / 2 - y) / 100;
    if (box.width !== width || box.height !== height) {
      width = box.width; height = box.height;
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
    }
    Object.assign(hand, { x: toX(handBox.x), y: toY(handBox.y), w: handBox.width / 100, h: handBox.height / 100 });
    spots.forEach((p, i) => Object.assign(stars[i], { x: toX(p.x), y: toY(p.y), size: p.size / 100 }));
    place();
  }

  function draw(now) {
    frame = 0;
    const raw = last ? (now - last) / 1000 : 0, dt = Math.min(raw, .05);
    last = now;
    clock += dt;
    const t = clock, move = still ? 0 : 1;
    let busy = !still;

    // Drop resolution once if this phone can't keep up.
    if (raw > 0 && raw < .2 && !still) slow = raw > .027 ? slow + 1 : Math.max(0, slow - .5);
    if (slow > 45 && ratio > 1.25) { ratio = 1.25; renderer.setPixelRatio(ratio); slow = 0; }

    const leaving = view === 'hand' ? 0 : still ? 1 : easeInOut(clamp((t - left) / .95));
    handSpot.visible = !!hand.model && leaving < 1;
    hand.turn += (hand.target - hand.turn) * (1 - Math.exp(-dt * 2.7));
    // Light up quickly, linger through the spin, then fade.
    hand.lit = Math.max(0, hand.lit - dt);
    hand.glow += ((hand.lit ? 1 : 0) - hand.glow) * (1 - Math.exp(-dt * (hand.lit ? 9 : 2.6)));
    if (!handSpot.visible || (!hand.lit && hand.glow < .01)) hand.glow = hand.lit = 0; else busy = true;
    limelight.intensity = hand.glow * 2.2;
    if (handSpot.visible) {
      handSpot.position.set(hand.x, hand.y + move * Math.sin(t * .9) * .07, 0);
      handSpot.scale.setScalar(hand.fit * (1 - leaving));
      handFloat.rotation.set(move * Math.sin(t * .63) * .05, move * Math.sin(t * .5) * .2 + hand.turn + leaving * 2.4, move * Math.sin(t * .37) * .025);
    }

    stars.forEach((s, i) => {
      s.spot.visible = !!s.model && view === 'stars';
      if (!s.spot.visible) return;
      const start = Math.max(left + .5 + i * .07, s.born);
      const p = still ? 1 : clamp((t - start) / 1.05), travel = still ? 1 : 1 - (1 - p) ** 3;
      s.turn += (s.target - s.turn) * (1 - Math.exp(-dt * 3.4));
      s.glow += ((s.held ? .75 : 0) - s.glow) * (1 - Math.exp(-dt * 3));
      if (s.glow > .004 || p < 1) busy = true;
      const drift = move * travel;
      s.spot.position.set(
        hand.x + (s.x - hand.x) * travel + drift * Math.sin(t * .7 + s.phase) * .035,
        hand.y + (s.y - hand.y) * travel + drift * Math.sin(t * .9 + s.phase * 2) * .045,
        Math.sin(travel * Math.PI) * 1.2);
      s.spot.scale.setScalar(Math.max(.0001, s.size * (still ? 1 : easeOutBack(p)) * (1 + s.glow * .16)));
      s.spin.rotation.set(drift * Math.sin(t * .53 + s.phase) * .16, s.turn + (1 - travel) * 4 + drift * Math.sin(t * .6 + s.phase) * .32, drift * Math.sin(t * .4 + s.phase) * .09);
      for (const g of s.glowing) {
        g.m.emissive.copy(g.color).lerp(glowColor, clamp(s.glow));
        g.m.emissiveIntensity = g.strength + (.62 - g.strength) * clamp(s.glow);
      }
    });
    if (!still) for (const m of mixers) m.update(dt);
    const glowing = hand.glow > 0;
    if (glowing) aura.draw(scene, camera, width, height, hand.glow);
    renderer.autoClear = !glowing;
    if (glowing) renderer.clearDepth();
    renderer.render(scene, camera);
    renderer.autoClear = true;
    if (busy) wake(); else last = 0;
  }
  const glowColor = new Color('#3acf3f').lerp(new Color('#cae2d3'), .35);
  function wake() { if (!frame && !lost && !document.hidden) frame = requestAnimationFrame(draw); }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { cancelAnimationFrame(frame); frame = 0; last = 0; } else wake();
  });
  canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); lost = true; cancelAnimationFrame(frame); frame = 0; onLost(); });
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false;
    scene.environment = environment(renderer);
    wake();
    onRestored({ hand: !!hand.model, stars: stars.every(s => s.model) });
  });

  return {
    loadHand, loadStars, layout,
    showStars() { view = 'stars'; left = clock; wake(); },
    hitHand() {
      hand.lit = 1.5;
      if (!still) hand.target = Math.min(hand.target + TURN, (Math.round(hand.turn / TURN) + 3) * TURN);
      wake();
    },
    hit(i) {
      const s = stars[i];
      s.glow = 1;
      // Each tap adds a turn; fast tapping spins faster without winding up forever.
      if (!still) s.target = Math.min(s.target + TURN, (Math.round(s.turn / TURN) + 3) * TURN);
      wake();
    },
    hold(i, held) { stars[i].held = held; wake(); },
    setStill(value) { still = value; wake(); }
  };
}
