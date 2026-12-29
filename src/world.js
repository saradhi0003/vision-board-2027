// One world, one camera. `story` is a single number that the page's scroll position drives:
//   0 touch · 1 inside the hall · 2 the gate · 3 to 7 the five pillars · 8 the room with all five
// Between two pillars the near parts of the first pass the camera while its far parts give way to the second.
import {
  ACESFilmicToneMapping, AdditiveBlending, BufferGeometry, Float32BufferAttribute, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, OrthographicCamera, PerspectiveCamera, Points, Scene, ShaderMaterial,
  Sprite, SpriteMaterial, SRGBColorSpace, Texture, Vector3, WebGLRenderer
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clamp, damp, lerp, path, smooth, smoother, span } from "./path.js";
import { Relief } from "./relief.js";
import { PORTAL, Stage } from "./hall.js";
import { createSound } from "./sound.js";

export const HOLD = .34;
// Where each picture's subject sits, where the camera dives, and where its light rests.
const LOOKS = [
  { focus: [.53, .5], size: .94, dive: [.40, .56], lampZ: 2.5, near: 2.5, far: 8, soft: .27 },
  { focus: [.57, .5], dive: [.55, .40], lampZ: 2.6, near: 2.3, far: 8 },
  { focus: [.5, .5], dive: [.70, .58], lampZ: 2.3, near: 2.4, far: 7.5 },
  { focus: [.46, .5], dive: [.44, .60], lampZ: 6, near: 2.2, far: 13, keep: true, soft: .42, dusk: .75, reach: 2.6, form: 0 },
  { focus: [.73, .5], dive: [.70, .40], lampZ: 2.9, near: 2.4, far: 8, reach: 2.5 }
];

const sound = createSound();
let renderer, canvas, options, reliefs = [], stage, dust, spark, sparkScene, running = false, frameId = 0, ready = null;
let story = 0, target = 0, speed = 0, clock = 0, before = 0, slow = 0, ratio = 1, stale = false;
const size = { w: 1, h: 1, tall: false }, look = { x: 0, y: 0, tx: 0, ty: 0 }, camera = new PerspectiveCamera(38, 1, .05, 90), flat = new OrthographicCamera(-1, 1, 1, -1, 0, 5);

function source(name) { const packed = window.WORLD_FILES; return packed && packed[name] ? packed[name] : "assets/" + name; }
function picture(name) { return new Promise((done, fail) => { const i = new Image(); i.decoding = "async"; i.onload = () => done(i); i.onerror = () => fail(new Error("Could not load " + name)); i.src = source(name); }); }
async function texture(name, { color = true, mips = true } = {}) {
  const image = await picture(name); if (image.decode) await image.decode().catch(() => {});
  const t = new Texture(image); t.colorSpace = color ? SRGBColorSpace : NoColorSpace; t.generateMipmaps = mips; t.minFilter = mips ? LinearMipmapLinearFilter : LinearFilter; t.magFilter = LinearFilter; t.anisotropy = mips ? 4 : 1; t.needsUpdate = true; return t;
}
async function binary(name) {
  const from = source(name);
  if (from.startsWith("data:")) { const raw = atob(from.slice(from.indexOf(",") + 1)), bytes = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i); return bytes.buffer; }
  const answer = await fetch(from); if (!answer.ok) throw new Error("Could not load " + name); return answer.arrayBuffer();
}
// Opened straight from a folder, browsers refuse to hand local pictures to WebGL, so a packed copy is used instead.
function unpack() {
  if (location.protocol !== "file:" || window.WORLD_FILES) return Promise.resolve();
  return new Promise((done, fail) => { const s = document.createElement("script"); s.src = "assets/offline.js"; s.onload = done; s.onerror = () => fail(new Error("offline.js is missing")); document.head.append(s); });
}

function makeDust() {
  const n = size.w < 760 ? 260 : 520, spots = [], seeds = []; let k = 2027; const rand = () => { k = (k * 1664525 + 1013904223) >>> 0; return k / 4294967296; };
  for (let i = 0; i < n; i++) { spots.push(rand(), rand(), rand()); seeds.push(rand()); }
  const g = new BufferGeometry(); g.setAttribute("position", new Float32BufferAttribute(spots, 3)); g.setAttribute("seed", new Float32BufferAttribute(seeds, 1));
  const m = new ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, blending: AdditiveBlending, uniforms: { travel: { value: 0 }, time: { value: 0 }, scale: { value: 1 }, power: { value: 1 }, pan: { value: new Vector3() } },
    vertexShader: `attribute float seed; uniform float travel, time, scale, power; uniform vec3 pan; varying float a;
      void main(){ vec3 p = position; p.z = fract(p.z + travel); p.x += sin(time * .13 + seed * 40.) * .02; p.y = fract(p.y + time * .006 * (.4 + seed));
        vec3 q = vec3((p.x - .5) * 9., (p.y - .5) * 6., -9. + p.z * 9.) - pan * 1.4; vec4 v = projectionMatrix * vec4(q, 1.); float d = -q.z;
        a = smoothstep(.25, 1.4, d) * smoothstep(9., 5., d) * (.25 + .75 * seed) * power * (.7 + .3 * sin(time * (.6 + seed) + seed * 30.));
        gl_PointSize = min(scale * (.012 + .02 * seed) / d, 26.); gl_Position = v; }`,
    fragmentShader: "varying float a; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(1., .78, .45) * a * pow(max(1. - d, 0.), 1.8), 1.); }"
  });
  const s = new Scene(), p = new Points(g, m); p.frustumCulled = false; s.add(p); return { scene: s, material: m };
}

function resize() {
  size.w = Math.max(1, canvas.clientWidth || innerWidth); size.h = Math.max(1, canvas.clientHeight || innerHeight); size.tall = size.w < 761 || size.w / size.h < .9;
  const most = Math.sqrt((size.tall ? 1.05e6 : 2.1e6) / (size.w * size.h)); renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2, most) * ratio); renderer.setSize(size.w, size.h, false);
}
function restRect(i) {
  const f = LOOKS[i].focus, k = LOOKS[i].size || 1;
  if (size.tall) { const h = Math.max(size.h * .62, size.w * 1.12 * .75), w = h * 4 / 3; return { h, w, cx: size.w * .5 - (f[0] - .5) * w * .8, cy: 40 + h * .5 }; }
  const h = Math.max(size.h * 1.06, size.w * .66 * .75) * k, w = h * 4 / 3; return { h, w, cx: size.w * .36 - (f[0] - .5) * w, cy: size.h * .5 };
}
function coverRect(look) { const h = Math.max(size.h, size.w * .75) * 1.34, w = h * 4 / 3; return { h, w, cx: size.w / 2 - (look[0] - .5) * w * .6, cy: size.h / 2 - (look[1] - .5) * h * .6 }; }
const mix = (a, b, t) => ({ cx: lerp(a.cx, b.cx, t), cy: lerp(a.cy, b.cy, t), h: lerp(a.h, b.h, t), w: lerp(a.w, b.w, t) });

// phase: -1 just appearing far ahead, 0 at rest, 1 flown through. `held` drifts forward while the words are read.
// Screen-space landmarks on the original 4:3 art. Each arrival follows
// a different shape. Scrubbing backwards retraces the same path.
const accents = [
  [[.25,.61], [.32,.39], [.51,.25]], // lattice
  [[.26,.55], [.43,.40], [.58,.27]], // three glass bevels
  [[.29,.50], [.45,.39], [.63,.45], [.81,.25]], // bridge
  [[.67,.41], [.74,.37], [.80,.36]], // sunrise
  [[.56,.57], [.68,.43], [.79,.24], [.77,.18]] // stairs to fern
];
function accent(i, phase) {
  const points = accents[i];
  const t = smooth(span(phase, -.52, 0)) * (points.length - 1);
  const j = Math.min(points.length - 2, Math.floor(t)), mix = smooth(t - j);
  return [lerp(points[j][0], points[j + 1][0], mix), lerp(points[j][1], points[j + 1][1], mix)];
}
function drawRelief(i, phase, held = 0) {
  const r = reliefs[i], l = LOOKS[i], u = r.shared, rest = restRect(i), cover = coverRect(l.dive), a = Math.abs(phase), go = Math.max(phase, 0);
  const rect = mix(rest, cover, phase > 0 ? smoother(span(phase, 0, .6)) : .55 * smooth(a));
  const travel = phase > 0 ? .3 + (l.reach || 3.3) * Math.pow(phase, 1.6) : lerp(held * .3, -1.5, Math.pow(a, 1.4));
  // A lateral dolly across the bench, a vertical climb up the stairs.
  // Return to the original framing at both endpoints and keep the sea level.
  const arc = Math.sin(Math.PI * a) * (size.tall ? .55 : 1);
  const dx = [.09, -.17, .08, -.025, .02][i] * arc;
  const dy = [.03, 0, -.04, 0, -.14][i] * arc;
  const sway = 1 - .4 * a; r.aim(camera, rect, size, travel, { x: dx + (look.x * .13 + Math.sin(clock * .23) * .04) * sway, y: dy + (-look.y * .08 + Math.sin(clock * .31) * .025) * sway });
  u.cut.value = phase > 0 ? lerp(-u.soft.value, 1 + u.soft.value, Math.pow(span(phase, .04, .92), .8)) : -1; u.fade.value = smooth(span(phase, .02, .3)) * (l.keep ? 0 : 1);
  u.exposure.value = phase < 0 ? smooth(span(phase, -.97, -.4)) : 1 - (l.dusk || 0) * smooth(span(go, .1, .6)); u.drop.value = size.tall ? 3 : 1;
  const [lu, lv] = accent(i, phase), lz = l.lampZ, far = smooth(a), sink = phase > 0 ? far : 0, rise = phase < 0 ? far : 0;
  r.light(lerp(lerp(lu + Math.sin(clock * .35) * .05 + look.x * .09, l.dive[0], sink), .5, rise), lerp(lerp(lv + Math.cos(clock * .28) * .04 + look.y * .07, l.dive[1], sink), .5, rise), lerp(lz, r.far * .9, far), 1.1 * (1 - .5 * rise));
  renderer.render(r.scene, camera);
}
// One small light leads the whole way: from his fingertip, through the hall, to each picture in turn.
function sparkAt(i) {
  const [x, y] = accent(i, 0), q = restRect(i);
  return [q.cx + (x + Math.sin(clock * .35) * .018 - .5) * q.w,
    q.cy + (y + Math.cos(clock * .28) * .015 - .5) * q.h];
}
function drawSpark(s) {
  let from, to, p, power = 1, scale = size.tall ? 74 : 104;
  if (s < 2.05) return;
  if (s < 3) { p = smoother(span(s, 2.25, 2.95)); from = [size.w * .5, size.h * .44]; to = sparkAt(0); power = smooth(span(s, 2.05, 2.3)); }
  else if (s < 8) { const i = Math.min(4, Math.floor(s - 3)); p = smoother(span(s - 3 - i, HOLD, .94)); from = sparkAt(i); to = i < 4 ? sparkAt(i + 1) : [size.w * .5, size.h * (size.tall ? .2 : .24)]; if (i === 4) power = 1 - .9 * smooth(span(p, .6, 1)); }
  else return;
  const arc = Math.sin(p * Math.PI); scale *= 1 + arc * .7;
  spark.position.set(lerp(from[0], to[0], p) - size.w / 2, size.h / 2 - lerp(from[1], to[1], p) + arc * size.h * .07, -1); spark.scale.set(scale, scale, 1); spark.material.opacity = power * (.8 + .1 * Math.sin(clock * 2.1));
  flat.left = -size.w / 2; flat.right = size.w / 2; flat.top = size.h / 2; flat.bottom = -size.h / 2; flat.updateProjectionMatrix(); renderer.render(sparkScene, flat);
}
function hallCamera(s) {
  const f = size.h * (size.tall ? 1.02 : 1.42);
  const cx = size.w / 2, cy = size.h / 2, n = .05;
  camera.projectionMatrix.makePerspective(-cx / f * n, (size.w - cx) / f * n, cy / f * n, -(size.h - cy) / f * n, n, 90); camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  const free = smooth(span(s, .7, 1.2)) * (1 - .5 * span(s, 2.3, 3));
  camera.position.set(stage.camX(s) + look.x * .16 * free + Math.sin(clock * .5) * .012, stage.camY(s) - look.y * .07 * free + Math.sin(clock * .8) * .006, stage.camZ(s));
  camera.rotation.set(0, -look.x * .012 * free, 0); camera.updateMatrixWorld();
}
function roomCamera(p) {
  const f = size.h * (size.tall ? 1.12 : 1.32), n = .05, stand = size.tall ? 7.6 : Math.max(6.9, 7.92 * f / (size.w * .87)); camera.projectionMatrix.makePerspective(-size.w / 2 / f * n, size.w / 2 / f * n, size.h * .5 / f * n, -size.h * .5 / f * n, n, 90); camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  camera.position.set(look.x * .15, 1.72 - look.y * .1, lerp(15, stand, 1 - Math.pow(1 - clamp(p), 2.1)) - .3 * smooth(span(p, .9, 1.7))); camera.rotation.set(0, -look.x * .02, 0); camera.updateMatrixWorld();
}

function draw(dt) {
  const s = story; renderer.setClearColor("#050403", 1); renderer.clear();
  const over = () => renderer.clearDepth();
  if (s < 3) {
    // At rest the opaque opening photograph covers the canvas.
    if (s <= .015) return;
    if (s > 2) { drawRelief(0, s - 3); over(); }
    hallCamera(s); stage.drawHall(s, dt, size.tall, camera, size.w / size.h, clock); renderer.render(stage.hall, camera);
  } else if (s < 8) {
    const i = Math.min(4, Math.floor(s - 3)), f = s - 3 - i, p = span(f, HOLD, 1);
    if (p > 0) { if (i < 4) drawRelief(i + 1, p - 1); else { roomCamera(p); stage.drawRoom(p, dt, size.tall, size); renderer.render(stage.room, camera); } over(); }
    drawRelief(i, p, span(f, 0, HOLD));
  } else { roomCamera(1 + s - 8); stage.drawRoom(1 + s - 8, dt, size.tall, size); renderer.render(stage.room, camera); }
  over(); drawSpark(s); const m = dust.material.uniforms; m.travel.value = s * .62 + clock * .004; m.time.value = clock; m.scale.value = size.h * 1.4 * renderer.getPixelRatio(); m.power.value = .5 + .5 * Math.min(1, Math.abs(speed) * 2); m.pan.value.set(look.x * .14, -look.y * .08, 0);
  camera.projectionMatrix.makePerspective(-.05 * size.w / size.h * .36, .05 * size.w / size.h * .36, .018, -.018, .05, 60); camera.position.set(0, 0, 0); camera.rotation.set(0, 0, 0); camera.updateMatrixWorld(); renderer.render(dust.scene, camera);
}

function tick(now) {
  frameId = 0; if (!running) return;
  const dt = before ? Math.min((now - before) / 1000, .1) : .016, raw = before ? now - before : 16; before = now; clock += dt;
  // Give up a little sharpness before giving up smoothness. Resizing empties the canvas, so it only ever
  // happens here, just before the same frame is drawn again.
  slow = raw > 32 && !document.hidden ? slow + (raw > 55 ? 4 : 1) : Math.max(0, slow - .5); if (slow >= 16 && ratio > .5) { ratio = Math.max(.5, ratio * .8); slow = 0; stale = true; }
  if (stale) { stale = false; resize(); }
  target = options.story(); const last = story; story = Math.abs(target - story) > 3.2 ? target : damp(story, target, 6.5, dt); if (Math.abs(target - story) < .00004) story = target;
  speed = damp(speed, dt ? (story - last) / dt : 0, 8, dt); look.x = damp(look.x, look.tx, 3, dt); look.y = damp(look.y, look.ty, 3, dt);
  options.onFrame(story, speed); if (options.visible()) draw(dt); sound.follow(story, speed);
  frameId = requestAnimationFrame(tick);
}

function prepare(given) {
  if (ready) return ready; options = given; canvas = given.canvas;
  return ready = (async () => {
    if (!document.createElement("canvas").getContext("webgl2")) throw new Error("This browser has no WebGL 2");
    renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance", preserveDrawingBuffer: Boolean(given.keep) }); renderer.autoClear = false; renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.25; resize();
    canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); stop(); given.onLost(); });
    await unpack();
    const large = size.w > 760 && !size.tall && !given.small ? "-large" : "", detail = large ? 1 : .72;
    const ids = [1, 2, 3, 4, 5];
    const [art, depth, back, valley, glb, body, head, hair] = await Promise.all([
      Promise.all(ids.map(i => texture(`art-${i}${large}.webp`))),
      Promise.all(ids.map(i => texture(`art-${i}-depth.webp`, { color: false, mips: false }))),
      Promise.all(ids.map(i => texture(`art-${i}-back.webp`, { mips: false }))),
      texture("valley.webp"),
      binary("man.glb").then(b => new GLTFLoader().parseAsync(b, "")), texture("man-body.webp"), texture("man-head.webp"), texture("man-hair.webp"),
      document.fonts && document.fonts.load ? document.fonts.load('400 176px "Fraunces Local"').catch(() => null) : null
    ]);
    reliefs = LOOKS.map((l, i) => new Relief({ art: art[i], depth: depth[i], back: back[i], ratio: 4 / 3, near: l.near, far: l.far, detail, target: l.dive, soft: l.soft, key: l.key, form: l.form }));
    stage = new Stage(renderer, given.names, glb, { body, head, hair }, art, valley); stage.onStep = () => { if (story > .9 && story < 2.9) sound.step(); };
    dust = makeDust(); sparkScene = new Scene(); spark = new Sprite(new SpriteMaterial({ map: stage.tex.spot, blending: AdditiveBlending, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, color: "#ffd9a0" })); sparkScene.add(spark);
    // Compile each scene type once. Pillars share the same relief shader.
    // Upload their remaining textures without redrawing four full transitions.
    const fullRatio = ratio;
    ratio = .32; resize();
    for (const s of [.4, 2.6, 7.8]) { story = s; draw(0); await new Promise(r => setTimeout(r)); }
    for (let i = 2; i <= 4; i++) {
      renderer.initTexture(depth[i - 1]);
      renderer.initTexture(back[i - 1]);
    }
    ratio = fullRatio; // start() restores full size before the first visible frame.
    story = target = given.story(); return true;
  })().catch(error => { given.onLost(error); return false; });
}
function start() { if (running) return; running = true; before = 0; resize(); story = target = options.story(); if (!frameId) frameId = requestAnimationFrame(tick); }
function stop() { running = false; if (frameId) cancelAnimationFrame(frameId); frameId = 0; }

window.VisionWorld = {
  HOLD, prepare, start, stop, resize: () => { if (running) stale = true; else if (renderer) resize(); }, look(x, y) { look.tx = x; look.ty = y; }, setSound: v => sound.set(Boolean(v)), isRunning: () => running,
  // Still frames for checks: draws one moment without the clock.
  still(s, seconds = 0) { stop(); clock = seconds; story = target = s; for (let i = 0; i < 1; i++) draw(.016); }
};
