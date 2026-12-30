// A photograph with depth. Every pixel is pushed back along the ray it was seen from, so from the
// resting camera it is exactly the original picture, and from anywhere else it is a real space.
import { Color, Mesh, PlaneGeometry, Scene, ShaderMaterial, Vector2, Vector3 } from "three";
import { lerp } from "./path.js";
import { air } from "./air.js";

// The depth picture carries how near things are in red and where there is water in green.
const vertex = `
uniform sampler2D depthMap; uniform vec2 invZ, rays; uniform float layer, past;
varying vec2 vUv; varying float vD, vTear; varying vec3 vPos;
vec3 at(vec2 p, float d) { float z = 1. / mix(invZ.x, invZ.y, d); return vec3((p - .5) * 2. * rays * z, -z); }
vec2 fold(vec2 p) { return abs(mod(p + 1., 2.) - 1.); }
float depth(vec2 p) { return texture2D(depthMap, fold(p)).r; }
void main() {
  vTear = 0.;
  if (layer < .5) {          // the photograph itself, folded over a little way past its own frame
    vUv = (uv - .5) * (1. + 2. * past) + .5; vD = depth(vUv); vPos = at(vUv, vD); vec2 e = vec2(.004, .0053);
    float a = depth(vUv + vec2(e.x, 0.)), b = depth(vUv - vec2(e.x, 0.)), c = depth(vUv + vec2(0., e.y)), d = depth(vUv - vec2(0., e.y));
    vTear = max(max(a, b), max(c, d)) - min(min(a, b), min(c, d));
  } else {                   // what lies behind it, carried on past the frame
    vUv = (uv - .5) * vec2(3., 3.) + .5; vD = 0.; vPos = at(vUv, 0.) * 1.03;
  }
  gl_Position = projectionMatrix * modelViewMatrix * vec4(vPos, 1.);
}`;
const fragment = `
uniform sampler2D art, depthMap; uniform float layer, past, cut, soft, feather, fog, tear, time, drift; uniform vec2 dive; uniform vec3 eye, haze;
varying vec2 vUv; varying float vD, vTear; varying vec3 vPos;
${air}
void main() {
  vec2 uv = vUv; float a = 1.;
  if (layer < .5) { float wet = texture2D(depthMap, abs(mod(vUv + 1., 2.) - 1.)).g; uv += wet * (.35 + vD) * .0016 * vec2(sin(vUv.y * 190. + time * 1.6 + vUv.x * 21.), .7 * sin(vUv.x * 95. - time * 1.9 + vUv.y * 60.)); }
  uv = abs(mod(uv + 1., 2.) - 1.);   // mirrored past the edge
  vec3 c = texture2D(art, uv).rgb; float n = mist(vUv * vec2(5., 3.8) + vec2(time * .025, 0.));
  // Far things let go first, so the next place shows between the near ones.
  if (cut > -.5) {
    vec2 q = (vUv - dive) * vec2(1.33, 1.); float key = clamp(vD * .62 + length(q) * .55, 0., 1.); a = smoothstep(cut - soft, cut + soft, key + (n - .5) * .55);
    c = mix(c, haze, 1.3 * a * (1. - a));
  }
  c = mix(c, haze, clamp(fog * (1.25 - .8 * vD) * (.55 + .9 * n), 0., 1.));
  c = mix(c, haze, drift * smoothstep(.5, .8, n) * (1. - vD) * (1. - vD));
  if (layer < .5) {
    vec2 e = vec2(feather, feather * 1.25), rim = smoothstep(vec2(0.), e, vUv + past) * smoothstep(vec2(0.), e, 1. + past - vUv); a *= rim.x * rim.y;
    a *= 1. - tear * smoothstep(.10, .26, vTear);
  }
  a *= smoothstep(.15, .9, length(vPos - eye));
  if (a < .003) discard;
  gl_FragColor = vec4(c, a);
  #include <colorspace_fragment>
}`;

export class Relief {
  constructor({ art, depth, back, ratio, haze, fov = 36, near = 2.4, far = 12, detail = 1, feather = .08, soft = .2, target = [.5, .5] }) {
    this.ratio = ratio; this.tan = Math.tan(fov * Math.PI / 360); this.near = near; this.far = far; this.target = target;
    this.scene = new Scene(); this.eye = new Vector3();
    const shared = this.shared = {
      depthMap: { value: depth }, invZ: { value: new Vector2(1 / far, 1 / near) }, rays: { value: new Vector2(this.tan * ratio, this.tan) }, dive: { value: new Vector2(target[0], 1 - target[1]) },
      cut: { value: -1 }, soft: { value: soft }, feather: { value: feather }, fog: { value: 0 }, drift: { value: .16 }, tear: { value: 0 }, past: { value: .2 }, time: { value: 0 }, eye: { value: this.eye }, haze: { value: haze || new Color("#e4eee9") }
    };
    const add = (map, layer, x, y) => {
      const m = new Mesh(new PlaneGeometry(1, 1, x, y), new ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, transparent: true, depthWrite: layer < .5, uniforms: { ...shared, art: { value: map }, layer: { value: layer } } }));
      m.renderOrder = layer ? 0 : 1; m.frustumCulled = false; this.scene.add(m);
    };
    add(back, 1, 1, 1); add(art, 0, Math.round(420 * detail), Math.round(420 * detail / ratio));
  }
  ray(u, v) { return [(u - .5) * 2 * this.tan * this.ratio, (.5 - v) * 2 * this.tan, -1]; }
  // rect: where the untouched picture sits on screen, in CSS pixels. travel: how far the camera has moved along the target ray.
  aim(camera, rect, size, travel, pan) {
    const f = rect.h / 2 / this.tan, n = .05, t = this.ray(...this.target);
    camera.projectionMatrix.makePerspective(-rect.cx / f * n, (size.w - rect.cx) / f * n, rect.cy / f * n, -(size.h - rect.cy) / f * n, n, 90);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    this.eye.set(t[0] * travel + pan.x, t[1] * travel + pan.y, t[2] * travel);
    camera.position.copy(this.eye); camera.rotation.set(0, 0, 0); camera.updateMatrixWorld();
  }
}
