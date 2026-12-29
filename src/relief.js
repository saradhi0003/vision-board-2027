// A picture with depth. Every pixel is pushed back along the ray it was seen from, so from the
// resting camera it is exactly the original picture, and from anywhere else it is a real space.
import { Mesh, PlaneGeometry, Scene, ShaderMaterial, Vector2, Vector3, Vector4, Color } from "three";
import { lerp } from "./path.js";

const vertex = `
uniform sampler2D depthMap; uniform vec2 invZ, rays; uniform vec4 box; uniform float layer, cardDepth;
varying vec2 vUv; varying float vD; varying vec3 vPos, vN;
vec3 at(vec2 p, float d) { float z = 1. / mix(invZ.x, invZ.y, d); return vec3((p - .5) * 2. * rays * z, -z); }
float depth(vec2 p) { return texture2D(depthMap, p).r; }
void main() {
  vN = vec3(0., 0., 1.);
  if (layer < .5) {          // the picture itself
    vUv = uv; vD = depth(uv); vPos = at(uv, vD); vec2 e = vec2(.006, .008);
    vN = normalize(cross(at(uv + vec2(e.x, 0.), depth(uv + vec2(e.x, 0.))) - at(uv - vec2(e.x, 0.), depth(uv - vec2(e.x, 0.))), at(uv + vec2(0., e.y), depth(uv + vec2(0., e.y))) - at(uv - vec2(0., e.y), depth(uv - vec2(0., e.y)))));
  } else if (layer < 1.5) {  // its air: a soft far wall that carries on past the frame
    vUv = (uv - .5) * vec2(3.4, 3.) + .5; vD = 0.; vPos = at(vUv, 0.) * 1.04;
  } else {                   // a figure standing in front of it
    vUv = uv; vD = cardDepth; vPos = at(box.xy + uv * box.zw, cardDepth);
  }
  gl_Position = projectionMatrix * modelViewMatrix * vec4(vPos, 1.);
}`;
const fragment = `
uniform sampler2D art; uniform float form, layer, cut, soft, exposure, feather, lampPower, base, fade, air, drop, dpr; uniform vec2 key;
uniform vec3 lamp, lampTint, eye, iris; uniform vec4 hole;
varying vec2 vUv; varying float vD; varying vec3 vPos, vN;
void main() {
  vec4 t = texture2D(art, clamp(vUv, .002, .998)); vec3 c = t.rgb; float a = 1.;
  // Far things let go first, so the next world shows between the near ones.
  if (cut > -.5) {
    a = smoothstep(cut - soft, cut + soft, vD);
    // The dark air inside the picture goes before the gold does. Nothing is cut out, so nothing has a torn edge.
    float light = max(c.r, max(c.g, c.b)); a *= mix(1., smoothstep(key.x, key.y, light), fade);
  }
  float glow = 0.;
  if (layer < .5) { vec2 e = vec2(feather, feather * 1.25); vec2 rim = smoothstep(vec2(0.), e, vUv) * smoothstep(vec2(0.), e, 1. - vUv); a *= rim.x * rim.y; }
  else if (layer < 1.5) { vec2 o = max(abs(vUv - .5) - .5 + feather * .5, 0.) * vec2(1.35, drop); a *= mix(1., exp(-3.1 * length(o)), air); c *= mix(1., .78, air); }
  else a *= t.a;
  if (iris.x > 0. && layer < 1.5) {
    vec2 q = gl_FragCoord.xy / dpr - hole.xy; q.y = -q.y; float k = cos(iris.y), s = sin(iris.y);
    q = vec2(k * q.x + s * q.y, -s * q.x + k * q.y) / hole.zw; float r = length(q);
    a *= smoothstep(iris.x - .03, iris.x + .004, r); glow = exp(-abs(r - iris.x) * 30.) * iris.z;
  }
  a *= smoothstep(.12, .8, length(vPos - eye));
  if (a < .003) discard;
  vec3 l = lamp - vPos; float d2 = dot(l, l), lit = lampPower / (1. + d2 * .55), face = layer > .5 ? .2 : mix(.2, 1., form) * max(dot(normalize(vN), normalize(l)), 0.);
  c = c * (base + lit * (.45 + 1.5 * face)) + c * lampTint * lit * .35 + vec3(1., .74, .38) * glow;
  // Bright gold rolls off instead of clipping, and keeps its colour.
  c *= exposure; float top = max(c.r, max(c.g, c.b)); if (top > .7) c *= (.7 + .3 * (1. - exp(-(top - .7) / .3))) / top;
  gl_FragColor = vec4(c, a);
  #include <colorspace_fragment>
}`;

export class Relief {
  constructor({ art, depth, back, ratio, fov = 36, near = 2.4, far = 8, detail = 1, feather = .15, air = 1, soft = .13, key = [.012, .1], target = [.5, .5], card = null, form = 1 }) {
    this.ratio = ratio; this.tan = Math.tan(fov * Math.PI / 360); this.near = near; this.far = far; this.target = target;
    this.scene = new Scene(); this.eye = new Vector3();
    const shared = this.shared = {
      depthMap: { value: depth }, invZ: { value: new Vector2(1 / far, 1 / near) }, rays: { value: new Vector2(this.tan * ratio, this.tan) }, box: { value: new Vector4(0, 0, 1, 1) }, cardDepth: { value: 0 },
      cut: { value: -1 }, soft: { value: soft }, key: { value: new Vector2(...key) }, fade: { value: 0 }, exposure: { value: 1 }, feather: { value: feather }, air: { value: air }, drop: { value: 1 }, form: { value: form }, lampPower: { value: .9 }, base: { value: .82 },
      lamp: { value: new Vector3() }, lampTint: { value: new Color(1, .74, .38) }, eye: { value: this.eye }, hole: { value: new Vector4(0, 0, 1, 1) }, iris: { value: new Vector3() }, dpr: { value: 1 }
    };
    const add = (map, layer, x, y, own = {}) => {
      const m = new Mesh(new PlaneGeometry(1, 1, x, y), new ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, transparent: true, depthWrite: layer < .5, depthTest: layer < 1.5, uniforms: { ...shared, art: { value: map }, layer: { value: layer }, ...own } }));
      m.renderOrder = layer === 1 ? 0 : layer + 1; m.frustumCulled = false; this.scene.add(m);
    };
    if (back) add(back, 1, 1, 1);
    add(art, 0, Math.round(320 * detail), Math.round(320 * detail / ratio));
    // The photograph's man is a separate layer, so walking past him never tears the room behind.
    if (card) add(card.map, 2, 1, 1, { box: { value: new Vector4(...card.box) }, cardDepth: { value: card.depth } });
  }
  depthToZ(d) { return 1 / lerp(1 / this.far, 1 / this.near, d); }
  ray(u, v) { return [(u - .5) * 2 * this.tan * this.ratio, (.5 - v) * 2 * this.tan, -1]; }
  // rect: where the untouched picture sits on screen, in CSS pixels. travel: how far the camera has moved along the target ray.
  aim(camera, rect, size, travel, pan) {
    const f = rect.h / 2 / this.tan, n = .05, t = this.ray(...this.target);
    camera.projectionMatrix.makePerspective(-rect.cx / f * n, (size.w - rect.cx) / f * n, rect.cy / f * n, -(size.h - rect.cy) / f * n, n, 60);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    this.eye.set(t[0] * travel + pan.x, t[1] * travel + pan.y, t[2] * travel);
    camera.position.copy(this.eye); camera.rotation.set(0, 0, 0); camera.updateMatrixWorld();
  }
  light(u, v, z, power) { const r = this.ray(u, v); this.shared.lamp.value.set(r[0] * z, r[1] * z, -z); this.shared.lampPower.value = power; return this.shared.lamp.value; }
  // Screen position of a picture point, for things that must line up with it.
  project(camera, u, v, d, size, out) {
    const r = this.ray(u, v), z = this.depthToZ(d); out.set(r[0] * z, r[1] * z, -z);
    const dist = -(out.z - camera.position.z); out.project(camera);
    return { x: (out.x + 1) / 2 * size.w, y: (1 - out.y) / 2 * size.h, dist };
  }
}
