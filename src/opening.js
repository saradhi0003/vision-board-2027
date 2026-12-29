// The river. Three flat layers of real photographs: cliffs far away, water that slides under the lens,
// and a man two metres ahead. All positions are in the photograph's own pixels.
import { DoubleSide, GLSL3, Mesh, MeshBasicMaterial, PlaneGeometry, Scene, ShaderMaterial, Texture, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace, Vector2, Vector3, Vector4 } from "three";
import { clamp, lerp, smooth, smoother, span } from "./path.js";
import { air } from "./air.js";

const W = 1672, H = 941, LENS = 1290, SHORE = 522, HAND = [1306, 311], HERE = [1392, 338], THERE = [836, 500];
const ease = (t, a, b) => smooth(span(t, a, b)), glide = (t, a, b) => smoother(span(t, a, b));
const SHIFT = .695;

const fragment = `
uniform sampler2D plate, valley, man; uniform vec4 box; uniform vec3 rect, haze; uniform vec2 rest, view, gone, window, sway;
uniform float zoom, d, side, change, stir, time, cut, soft, fog, dpr;
${air}
const vec2 SIZE = vec2(${W}., ${H}.); const float SHORE = ${SHORE}., LENS = ${LENS}.; const vec2 HERE = vec2(${HERE[0]}., ${HERE[1]}.);
float away(float x) { return 2. + .22 * smoothstep(1010., 1290., x); }
vec3 scenery(vec2 p) {
  vec2 uv = p / SIZE; uv.y = 1. - uv.y; vec3 c = texture2D(valley, uv).rgb;
  return change < 1. ? mix(texture2D(plate, uv).rgb, c, change) : c;
}
// Water keeps flowing for as long as the camera moves: two copies of it take turns, half a step apart.
vec2 water(vec2 p, float below, float along, float close) {
  float z = LENS * 1.5 / below, k = z / (z + along); vec2 q = vec2(gone.x + (p.x - gone.x) * k, SHORE + LENS * 1.5 / (z + along));
  float a = close * 2.4 * stir; q.x += a * sin(q.y * .09 + time * 1.5 + q.x * .013); q.y += a * .8 * sin(q.x * .045 - time * 1.9 + q.y * .05); return q;
}
void main() {
  vec2 s = vec2(gl_FragCoord.x / dpr, window.y - gl_FragCoord.y / dpr), p = ((s - rect.xy) / rect.z - rest) / zoom + view;
  float far = 1. - d / 75.; vec2 q = vec2(gone.x + (p.x - gone.x) * far, SHORE + (p.y - SHORE) * far) + sway; vec3 c;
  if (q.y > SHORE + .5) {
    float below = q.y - SHORE, close = clamp(below / 420., 0., 1.), step_ = 3., f = fract(d / step_ + .5), g = fract(d / step_), w = 1. - abs(2. * f - 1.);
    vec2 a = water(q, below, (f - .5) * step_, close), b = water(q, below, (g - .5) * step_, close); c = scenery(a);
    if (w < .995) c = mix(scenery(b), c, smoothstep(0., 1., w));
    float l = dot(c, vec3(.33)); c *= 1. + .5 * smoothstep(.3, .62, l) * close * sin(a.x * .031 + time * 2.6) * sin(a.y * .083 - time * 3.4) * sin((a.x + a.y) * .019 + time * 1.7);
  } else c = scenery(q);
  if (d < 2.15) {
    vec2 m = p; float z = 1.;
    for (int i = 0; i < 6; i++) { float r = away(m.x); z = max(r - d, .02); float k = z / r; m = vec2(HERE.x + (p.x + side * LENS / z - HERE.x) * k, HERE.y + (p.y - HERE.y) * k); }
    vec2 u = (m - box.xy) / box.zw;
    if (u.x > 0. && u.x < 1. && u.y > 0. && u.y < 1.) { vec4 t = texture2D(man, vec2(u.x, 1. - u.y)); c = mix(c, t.rgb, t.a * smoothstep(.05, .3, z)); }
  }
  vec2 e = (s - (rect.xy + rect.z * ((gone - view) * zoom + rest))) / window; float reach = clamp(length(e * vec2(1.25, 1.05)) * .95, 0., 1.), n = mist(s / window.y * 3.2 + vec2(time * .03, 0.)), a = 1.;
  if (cut > -.5) { a = smoothstep(cut - soft, cut + soft, reach + (n - .5) * .6); c = mix(c, haze, 1.4 * a * (1. - a)); }
  c = mix(c, haze, clamp(fog * (.55 + .9 * n) * (1.15 - .5 * reach), 0., 1.));
  gl_FragColor = vec4(c, a);
  #include <colorspace_fragment>
}`;

function sign(text) {
  const c = document.createElement("canvas"), g = c.getContext("2d"), font = '400 200px "Fraunces Local", Georgia, serif'; g.font = font;
  const w = Math.ceil(g.measureText(text).width) + 120; c.width = w; c.height = 320; g.font = font; g.textBaseline = "alphabetic"; g.textAlign = "center";
  g.shadowColor = "rgba(9,52,50,.55)"; g.shadowBlur = 34; const ink = g.createLinearGradient(0, 70, 0, 250); ink.addColorStop(0, "#fffdf4"); ink.addColorStop(.62, "#fff3d2"); ink.addColorStop(1, "#f0cd86"); g.fillStyle = ink; g.fillText(text, w / 2, 240);
  const t = new Texture(c); t.colorSpace = SRGBColorSpace; t.generateMipmaps = true; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return { t, w: w / 200, h: 1.6, base: .4 };
}

export class Opening {
  constructor({ plate, valley, man, box, names, haze }) {
    this.scene = new Scene(); this.signs = new Scene();
    const v = value => ({ value }), u = this.u = { plate: v(plate), valley: v(valley), man: v(man), box: v(new Vector4(...box)), rect: v(new Vector3()), haze: v(haze), rest: v(new Vector2()), view: v(new Vector2()), gone: v(new Vector2()), window: v(new Vector2()), sway: v(new Vector2()), zoom: v(1), d: v(0), side: v(0), change: v(0), stir: v(1), time: v(0), cut: v(-1), soft: v(.24), fog: v(0), dpr: v(1) };
    const m = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ uniforms: u, vertexShader: "void main(){ gl_Position = vec4(position.xy, 0., 1.); }", fragmentShader: fragment, transparent: true, depthTest: false, depthWrite: false })); m.frustumCulled = false; this.scene.add(m);
    this.words = names.map((name, i) => {
      const s = sign(name), make = flip => { const g = new PlaneGeometry(1, 1); if (flip) { const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setY(k, 1 - uv.getY(k)); } const q = new Mesh(g, new MeshBasicMaterial({ map: s.t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: DoubleSide })); q.frustumCulled = false; this.signs.add(q); return q; };
      return { ...s, up: make(false), down: make(true), x: [-2.5, 2.7, -2.7, 3.5, -1.9][i], z: 12.5 + i * 4.9 };
    });
  }
  // The photograph on screen: the same crop the page uses for the still picture.
  place(size, part = 1) { const h = size.h * part, k = Math.max(size.w / W, h / H) * 1.04; this.k = k; this.left = (size.w - W * k) * SHIFT; this.top = (h - H * k) * .5; this.middle = h / 2; this.size = size; }
  // t runs in seconds of the first shot: 0 at rest, about 2 past his shoulder, then on over the water.
  aim(t, time, look, dpr) {
    const u = this.u, { w, h } = this.size, k = this.k, rest = [(w / 2 - this.left) / k, (this.middle - this.top) / k], turn = glide(t, 1.75, 4.9), lean = glide(t, .35, 2) * (1 - turn);
    const zoom = 1 + .10 * glide(t, .35, 3) + .16 * glide(t, 2, 5.5), hw = w / 2 / k / zoom, hh = this.middle / k / zoom;
    const cx = lerp(rest[0], THERE[0], turn) + (HERE[0] - rest[0]) * .3 * lean, cy = lerp(rest[1], THERE[1], turn) + (HERE[1] - rest[1]) * .1 * lean, go = glide(t, 1.7, 4.2);
    this.zoom = zoom; this.c = [clamp(cx, hw, W - hw), clamp(cy, hh, H - hh)]; this.rest = rest; this.gone = [lerp(HERE[0], THERE[0], go), lerp(HERE[1], THERE[1], go)];
    this.d = 2.35 * glide(t, .3, 2.5) + 3.6 * glide(t, 1.4, 5.5) + 27 * Math.pow(span(t, 1.8, 11), 1.35);
    u.rect.value.set(this.left, this.top, k); u.rest.value.set(...rest); u.view.value.set(...this.c); u.gone.value.set(...this.gone); u.window.value.set(w, h); u.zoom.value = zoom; u.d.value = this.d; u.side.value = .62 * glide(t, .55, 2.35);
    u.change.value = ease(t, .42, 1.4); u.stir.value = .55 + .45 * ease(t, 0, 1.2); u.time.value = time; u.dpr.value = dpr; u.sway.value.set(look.x * 7, look.y * 4);
    this.t = t;
  }
  toScreen(x, y) { return [((x - this.c[0]) * this.zoom + this.rest[0]) * this.k + this.left, ((y - this.c[1]) * this.zoom + this.rest[1]) * this.k + this.top]; }
  hand() { return this.toScreen(...HAND); }
  ahead() { return this.toScreen(this.gone[0], SHORE - 70); }
  // Five names stand on the water and pass one by one.
  drawWords(renderer, camera, fade) {
    const { w, h, tall } = this.size; let any = false;
    for (const n of this.words) {
      const z = n.z - this.d, on = z > .9 ? ease(this.t, 2.2, 3.4) * (1 - ease(z, 10.5, 15.5)) * ease(z, 1.1, 3.4) * fade : 0; n.up.visible = n.down.visible = on > .004; if (!n.up.visible) continue; any = true;
      const m = LENS / z, big = tall ? .5 : 1.05, [x, y] = this.toScreen(this.gone[0] + m * n.x * (tall ? .16 : 1), SHORE + m * 1.5), px = m * this.zoom * this.k, hw = n.w * big * px, hh = n.h * big * px, foot = y - .22 * px;
      n.up.scale.set(hw, hh, 1); n.up.position.set(x - w / 2, h / 2 - (foot - hh / 2 + n.base * big * px), -1); n.up.material.opacity = on;
      n.down.scale.set(hw, hh * .8, 1); n.down.position.set(x - w / 2, h / 2 - (foot + hh * .4 - n.base * big * px * .8 + .12 * px), -1); n.down.material.opacity = on * .2;
    }
    if (any) renderer.render(this.signs, camera);
  }
}
