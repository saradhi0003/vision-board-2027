// One place after another, one camera. `story` is a single number that the page's scroll position drives:
//   0 the river · 1 past his shoulder · 2 over the water · 3 to 7 the five pillars · 8 to 9 back at the river
// Between two places the near parts of the first pass the camera while its far parts clear, like mist, to the second.
import { AdditiveBlending, Color, LinearFilter, LinearMipmapLinearFilter, MirroredRepeatWrapping, NoColorSpace, NoToneMapping, OrthographicCamera, PerspectiveCamera, Scene, Sprite, SpriteMaterial, SRGBColorSpace, Texture, WebGLRenderer } from "three";
import { clamp, damp, lerp, smooth, smoother, span } from "./path.js";
import { Opening } from "./opening.js";
import { Relief } from "./relief.js";
import { LOOKS } from "./places.js";
import { createSound } from "./sound.js";

export const HOLD = .34;
const PART = .63, HAZE = "#dfece8", BOX = [744, 194, 568, 747];
const sound = createSound();
let renderer, canvas, options, reliefs = [], opening, spark, sparkScene, running = false, frameId = 0, ready = null;
let story = 0, target = 0, speed = 0, clock = 0, before = 0, slow = 0, ratio = 1, stale = false;
const size = { w: 1, h: 1, tall: false }, look = { x: 0, y: 0, tx: 0, ty: 0 }, camera = new PerspectiveCamera(38, 1, .05, 90), flat = new OrthographicCamera(-1, 1, 1, -1, 0, 5);

function source(name) { const packed = window.WORLD_FILES; return packed && packed[name] ? packed[name] : "assets/" + name; }
function picture(name) { return new Promise((done, fail) => { const i = new Image(); i.decoding = "async"; i.onload = () => done(i); i.onerror = () => fail(new Error("Could not load " + name)); i.src = source(name); }); }
async function texture(name, { color = true, mips = true, mirror = false } = {}) {
  const image = await picture(name); if (image.decode) await image.decode().catch(() => {});
  const t = new Texture(image); t.colorSpace = color ? SRGBColorSpace : NoColorSpace; t.generateMipmaps = mips; t.minFilter = mips ? LinearMipmapLinearFilter : LinearFilter; t.magFilter = LinearFilter; t.anisotropy = mips ? 4 : 1; if (mirror) t.wrapS = t.wrapT = MirroredRepeatWrapping; t.needsUpdate = true; return t;
}
// Opened straight from a folder, browsers refuse to hand local pictures to WebGL, so a packed copy is used instead.
function unpack() {
  if (location.protocol !== "file:" || window.WORLD_FILES) return Promise.resolve();
  return new Promise((done, fail) => { const s = document.createElement("script"); s.src = "assets/offline.js"; s.onload = done; s.onerror = () => fail(new Error("offline.js is missing")); document.head.append(s); });
}
function glow() {
  const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d"), r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [at, ink] of [[0, "rgba(255,250,232,1)"], [.05, "rgba(255,238,196,.95)"], [.12, "rgba(255,206,122,.5)"], [.3, "rgba(255,184,86,.17)"], [.6, "rgba(255,176,80,.045)"], [1, "rgba(255,170,70,0)"]]) r.addColorStop(at, ink);
  g.fillStyle = r; g.fillRect(0, 0, 256, 256); const t = new Texture(c); t.colorSpace = SRGBColorSpace; t.needsUpdate = true; return t;
}

function resize() {
  size.w = Math.max(1, canvas.clientWidth || innerWidth); size.h = Math.max(1, canvas.clientHeight || innerHeight); size.tall = size.w < 761 || size.w / size.h < .9;
  const most = Math.sqrt((size.tall ? 1.05e6 : 2.1e6) / (size.w * size.h)); renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2, most) * ratio); renderer.setSize(size.w, size.h, false);
}
// Where a photograph rests: filling the screen, with its subject clear of the words.
function restRect(i) {
  const l = LOOKS[i], f = l.focus;
  if (size.tall) { const h = Math.max(size.h * .64, size.w * .76) * (l.phone || 1), w = h * 4 / 3; return { h, w, cx: clamp(size.w * .5 - (f[0] - .5) * w, size.w - w / 2, w / 2), cy: h * .5 - 1 }; }
  const h = Math.max(size.h * 1.03, size.w * .75 * 1.02) * (l.size || 1), w = h * 4 / 3; return { h, w, cx: clamp(size.w * .36 - (f[0] - .5) * w, size.w - w / 2, w / 2), cy: clamp(size.h * (l.line || .46) - (f[1] - .5) * h, size.h - h / 2, h / 2) };
}
function coverRect(i) { const f = LOOKS[i].dive, h = Math.max(size.h, size.w * .75) * 1.22, w = h * 4 / 3; return { h, w, cx: clamp(size.w / 2 - (f[0] - .5) * w * .7, size.w - w / 2, w / 2), cy: clamp(size.h / 2 - (f[1] - .5) * h * .7, size.h - h / 2, h / 2) }; }
const mix = (a, b, t) => ({ cx: lerp(a.cx, b.cx, t), cy: lerp(a.cy, b.cy, t), h: lerp(a.h, b.h, t), w: lerp(a.w, b.w, t) });

// phase: -1 just appearing through the mist, 0 at rest, 1 flown through. `held` drifts forward while the words are read.
function drawRelief(i, phase, held = 0) {
  const r = reliefs[i], l = LOOKS[i], u = r.shared, a = Math.abs(phase), leaving = phase > 0, rect = mix(restRect(i), coverRect(i), leaving ? smoother(span(phase, 0, size.tall ? .4 : .7)) : size.tall ? smooth(span(a, 0, .4)) : .5 * smooth(a));
  const travel = leaving ? .22 + (l.reach || 1.9) * Math.pow(phase, 1.55) : lerp(held * .22, -.75, Math.pow(a, 1.5)), arc = Math.sin(Math.PI * a) * (size.tall ? .5 : 1), [mx, my] = leaving ? l.leave : l.arrive;
  const calm = 1 - .5 * a; r.aim(camera, rect, size, travel, { x: mx * arc + (look.x * .09 + Math.sin(clock * .23) * .03) * calm, y: my * arc + (-look.y * .05 + Math.sin(clock * .31) * .016) * calm });
  u.cut.value = leaving ? lerp(-u.soft.value - .3, 1.3 + u.soft.value, Math.pow(span(phase, .02, .9), .9)) : -1; u.tear.value = leaving ? smooth(span(phase, .02, .22)) : smooth(span(a, .05, .4)) * .9; u.time.value = clock; u.past.value = size.tall ? .5 : .2;
  u.fog.value = leaving ? 0 : 1.05 * Math.pow(smooth(span(a, .16, .98)), 1.2); u.haze.value.set(l.haze || HAZE);
  renderer.render(r.scene, camera);
}
function drawOpening(t, { cut = -1, fog = 0, words = 1 } = {}) {
  // On a phone the picture starts above the words and opens up as they leave.
  opening.place(size, !size.tall ? 1 : story < 5 ? lerp(PART, 1, smoother(span(story, .02, .46))) : lerp(1, PART, smoother(span(story, 8, 8.45)))); opening.aim(t, clock, look, renderer.getPixelRatio()); opening.u.cut.value = cut; opening.u.fog.value = fog; renderer.render(opening.scene, camera); if (words) { level(); opening.drawWords(renderer, flat, words); }
}
function level() { flat.left = -size.w / 2; flat.right = size.w / 2; flat.top = size.h / 2; flat.bottom = -size.h / 2; flat.updateProjectionMatrix(); }
// One small light leads the whole way: from his fingertip, over the water, to each place in turn, and back to his hand.
function rests(i) { const [x, y] = LOOKS[i].light, q = restRect(i); return [q.cx + (x + Math.sin(clock * .35) * .012 - .5) * q.w, q.cy + (y + Math.cos(clock * .28) * .012 - .5) * q.h]; }
function drawSpark(s, t) {
  let from, to, p, power = 1, wide = size.tall ? 120 : 170;
  if (s < 1.5) { from = opening.hand(); to = opening.ahead(); p = smoother(span(t, .5, 2.1)); wide *= 1 + .5 * Math.sin(Math.PI * span(t, .1, 1.5)); }
  else if (s < 3) { from = opening.ahead(); to = rests(0); p = smoother(span(s, 2.3, 2.95)); }
  else if (s < 8) { const i = Math.min(4, Math.floor(s - 3)); p = smoother(span(s - 3 - i, HOLD, .94)); from = rests(i); to = i < 4 ? rests(i + 1) : opening.hand(); }
  else { from = to = opening.hand(); p = 1; }
  const arc = Math.sin(p * Math.PI); wide *= 1 + arc * .35;
  spark.position.set(lerp(from[0], to[0], p) - size.w / 2, size.h / 2 - lerp(from[1], to[1], p) + arc * size.h * .05, -1); spark.scale.set(wide, wide, 1); spark.material.opacity = power * (.86 + .1 * Math.sin(clock * 1.7));
  level(); renderer.render(sparkScene, flat);
}

// The first shot in seconds, and the same shot run backwards for the last one.
const shot = s => s < 1 ? s * 2.4 : 2.4 + (s - 1) * 4.6, homeward = p => 2.5 * (1 - smoother(clamp(p)));
function draw() {
  const s = story, over = () => renderer.clearDepth(); let t = 0; renderer.setClearColor(HAZE, 1); renderer.clear();
  if (s < 3) {
    t = shot(s); const p = span(s, 2, 3);
    if (p > 0) { drawRelief(0, p - 1); over(); }
    drawOpening(t, { cut: p > 0 ? lerp(-.6, 1.6, Math.pow(span(p, .02, .86), .9)) : -1, words: 1 - smooth(span(p, .2, .6)) });
  } else if (s < 8) {
    const i = Math.min(4, Math.floor(s - 3)), f = s - 3 - i, p = span(f, HOLD, 1);
    if (p > 0) { if (i < 4) drawRelief(i + 1, p - 1); else { t = homeward(span(p, .1, 1)); drawOpening(t, { fog: 1.05 * smooth(span(p, .8, .05)), words: 0 }); } over(); }
    if (p < 1) drawRelief(i, p, span(f, 0, HOLD));
  } else drawOpening(0, { words: 0 });
  over(); drawSpark(s, t);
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
  options.onFrame(story, speed); if (options.visible()) draw(); sound.follow(story, speed);
  frameId = requestAnimationFrame(tick);
}

function prepare(given) {
  if (ready) return ready; options = given; canvas = given.canvas;
  return ready = (async () => {
    if (!document.createElement("canvas").getContext("webgl2")) throw new Error("This browser has no WebGL 2");
    renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance", preserveDrawingBuffer: Boolean(given.keep) }); renderer.autoClear = false; renderer.toneMapping = NoToneMapping; resize();
    canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); stop(); given.onLost(); });
    await unpack();
    const large = size.w > 760 && !size.tall && !given.small ? "-large" : "", detail = large ? 1 : .72, ids = [1, 2, 3, 4, 5];
    const [art, depth, back, plate, valley, man] = await Promise.all([
      Promise.all(ids.map(i => texture(`art-${i}${large}.webp`))),
      Promise.all(ids.map(i => texture(`art-${i}-depth.webp`, { color: false, mips: false }))),
      Promise.all(ids.map(i => texture(`art-${i}-back.webp`, { mips: false }))),
      texture("river-empty.webp", { mirror: true }), texture(`valley${large}.webp`, { mirror: true }), texture("man.webp"),
      document.fonts && document.fonts.load ? document.fonts.load('400 176px "Fraunces Local"').catch(() => null) : null
    ]);
    reliefs = LOOKS.map((l, i) => new Relief({ art: art[i], depth: depth[i], back: back[i], ratio: 4 / 3, haze: new Color(HAZE), near: l.near, far: l.far, detail, target: l.dive, soft: l.soft }));
    opening = new Opening({ plate, valley, man, box: BOX, names: given.names, haze: new Color(HAZE) });
    sparkScene = new Scene(); spark = new Sprite(new SpriteMaterial({ map: glow(), blending: AdditiveBlending, transparent: true, depthTest: false, depthWrite: false })); sparkScene.add(spark);
    // Compile and upload everything once, small, so the first visible move never waits.
    const full = ratio; ratio = .32; resize();
    for (const s of [.4, 1.4, 2.6]) { story = s; draw(); await new Promise(r => setTimeout(r)); }
    for (let i = 1; i <= 4; i++) { for (const t of [art[i], depth[i], back[i]]) renderer.initTexture(t); await new Promise(r => setTimeout(r)); }
    ratio = full; // start() restores full size before the first visible frame.
    story = target = given.story(); return true;
  })().catch(error => { given.onLost(error); return false; });
}
function start() { if (running) return; running = true; before = 0; resize(); story = target = options.story(); if (!frameId) frameId = requestAnimationFrame(tick); }
function stop() { running = false; if (frameId) cancelAnimationFrame(frameId); frameId = 0; }

window.VisionWorld = {
  HOLD, prepare, start, stop, resize: () => { if (running) stale = true; else if (renderer) resize(); }, look(x, y) { look.tx = x; look.ty = y; }, setSound: v => sound.set(Boolean(v)), isRunning: () => running,
  // Still frames for checks: draws one moment without the clock.
  still(s, seconds = 0) { stop(); clock = seconds; story = target = s; draw(); }
};
