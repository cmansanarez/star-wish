// A soft light around a model's silhouette, drawn in WebGL. (A CSS drop-shadow
// on the canvas looks the same but is not dependable on phones.)
import { Color, Mesh, MeshBasicMaterial, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2, WebGLRenderTarget } from 'three';

const vertexShader = 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const pass = (fragmentShader, uniforms) => new ShaderMaterial({ vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false, transparent: true, premultipliedAlpha: true });

export function createGlow(renderer, hex) {
  // One texel is two CSS pixels: soft by nature, and cheap.
  const target = () => new WebGLRenderTarget(1, 1, { depthBuffer: false });
  const shape = target(), across = target(), near = target(), far = target();
  const white = new MeshBasicMaterial({ color: '#fff' }), clear = new Color();
  const blur = pass(`varying vec2 at; uniform sampler2D map; uniform vec2 stride;
    void main() { float sum = 0., total = 0.;
      for (int i = -6; i <= 6; i++) { float w = exp(-float(i * i) / 14.); sum += texture2D(map, at + stride * float(i)).a * w; total += w; }
      gl_FragColor = vec4(sum / total); }`, { map: { value: null }, stride: { value: new Vector2() } });
  blur.transparent = false;
  // Written straight to the screen in sRGB so the light is the palette color itself.
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  const light = pass(`varying vec2 at; uniform sampler2D near, far; uniform float strength;
    void main() { float a = strength * clamp(texture2D(near, at).a * 1.1 + texture2D(far, at).a * .95, 0., 1.);
      gl_FragColor = vec4(vec3(${[r, g, b].map(v => v.toFixed(4)).join()}) * a, a); }`,
  { near: { value: near.texture }, far: { value: far.texture }, strength: { value: 0 } });
  const quad = new Mesh(new PlaneGeometry(2, 2), blur), stage = new Scene(), flat = new OrthographicCamera();
  quad.frustumCulled = false;
  stage.add(quad);

  function soften(from, to, reach) {
    quad.material = blur;
    for (const [source, result, x, y] of [[from, across, reach / shape.width, 0], [across, to, 0, reach / shape.height]]) {
      blur.uniforms.map.value = source.texture;
      blur.uniforms.stride.value.set(x, y);
      renderer.setRenderTarget(result);
      renderer.render(stage, flat);
    }
  }
  return {
    /** Paint the light behind whatever `scene` shows. Leaves the canvas ready for the scene itself. */
    draw(scene, camera, width, height, strength) {
      const w = Math.max(1, Math.round(width / 2)), h = Math.max(1, Math.round(height / 2));
      if (shape.width !== w || shape.height !== h) for (const t of [shape, across, near, far]) t.setSize(w, h);
      renderer.getClearColor(clear);
      const alpha = renderer.getClearAlpha();
      renderer.setClearColor(0, 0);
      scene.overrideMaterial = white;
      renderer.setRenderTarget(shape);
      renderer.render(scene, camera);
      scene.overrideMaterial = null;
      soften(shape, near, .8);
      soften(near, far, 2.6);
      renderer.setRenderTarget(null);
      renderer.setClearColor(clear, alpha);
      quad.material = light;
      light.uniforms.strength.value = strength;
      renderer.render(stage, flat);
    }
  };
}
