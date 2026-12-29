// The hall he walks through, and the room at the end of the year. Real geometry, one man, recorded human movement.
import {
  AdditiveBlending, AnimationMixer, BackSide, BoxGeometry, CanvasTexture, Color, DoubleSide, FogExp2, Group, HemisphereLight, LatheGeometry, Matrix4, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, PMREMGenerator, PointLight, Scene, ShaderMaterial, SkinnedMesh, SRGBColorSpace, TorusGeometry, Vector2, Vector3
} from "three";
import { advanceStride } from "./stride.js";
import { damp, lerp, path, smooth, smoother, span } from "./path.js";

const RINGS = 6, GAP = 1.55, FIRST = -2.4, R = 2.35, MID = 1.32;
export const PORTAL = { z: FIRST - GAP * RINGS - .6, y: 1.5, r: 1.72 };

function textures() {
  const halo = document.createElement("canvas"); halo.width = halo.height = 512; const g = halo.getContext("2d");
  const ring = g.createRadialGradient(256, 256, 120, 256, 256, 256);
  [[0, 0], [.34, .05], [.52, .3], [.575, 1], [.63, .34], [.8, .07], [1, 0]].forEach(([o, a]) => ring.addColorStop(o, `rgba(255,196,104,${a})`));
  g.fillStyle = ring; g.fillRect(0, 0, 512, 512);
  const spot = document.createElement("canvas"); spot.width = spot.height = 256; const p = spot.getContext("2d");
  const dot = p.createRadialGradient(128, 128, 0, 128, 128, 128);
  [[0, 1], [.05, .8], [.14, .28], [.4, .07], [1, 0]].forEach(([o, a]) => dot.addColorStop(o, `rgba(255,${Math.round(lerp(150, 236, a))},${Math.round(lerp(70, 190, a))},${a})`));
  p.fillStyle = dot; p.fillRect(0, 0, 256, 256);
  const make = c => { const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t; };
  return { halo: make(halo), spot: make(spot) };
}
function word(text) {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 256; const g = c.getContext("2d");
  g.font = '400 176px "Fraunces Local", Georgia, serif'; g.textAlign = "center"; g.textBaseline = "middle"; g.shadowColor = "#fff"; g.shadowBlur = 10; g.fillStyle = "#15382f"; g.strokeStyle="#fff8e7"; g.lineWidth=7; g.strokeText(text,512,134); g.fillText(text, 512, 134);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; t.userData.half = g.measureText(text).width / 1024 / 2 * 2.4; return t;
}
// Soft boxes of warm light for the metal to reflect.
function studio(renderer) {
  const s = new Scene(), box = new BoxGeometry(1, 1, 1);
  const add = (x, y, z, w, h, d, color, power) => { const m = new Mesh(box, new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power) })); m.position.set(x, y, z); m.scale.set(w, h, d); s.add(m); };
  const room = new Mesh(box, new MeshBasicMaterial({ color: "#0a0704", side: BackSide })); room.scale.set(20, 12, 20); s.add(room);
  add(0, 5.6, 0, 5, .1, 12, "#ffd9a0", 5); add(-9, 1, -3, .1, 5, 5, "#ffb760", 4); add(9, 2, 2, .1, 4, 4, "#ffcb86", 3); add(0, 1, -9.5, 4, 4, .1, "#ffe6bd", 7); add(0, 1, 9.6, 6, 2, .1, "#8a5a28", 2);
  const p = new PMREMGenerator(renderer), env = p.fromScene(s, .03).texture; p.dispose(); return env;
}
function band(inner, outer, deep, cut = 0) {
  const b = .014, pts = [[inner + b, -deep], [outer - b, -deep], [outer, -deep + b], [outer, deep - b], [outer - b, deep], [inner + b, deep], [inner, deep - b], [inner, -deep + b], [inner + b, -deep]];
  const g = new LatheGeometry(pts.map(p => new Vector2(...p)), 160, cut, Math.PI * 2 - cut * 2); g.rotateX(Math.PI / 2); return g;
}

export class Stage {
  constructor(renderer, names, gltf, skins, arts, valley) {
    this.tex = textures(); this.env = studio(renderer); this.names = names;
    this.gold = new MeshStandardMaterial({ color: "#c08f3f", metalness: 1, roughness: .3, envMap: this.env, envMapIntensity: 1 });
    this.buildMan(gltf, skins); this.buildHall(valley); this.buildRoom(arts);
    this.gait = 0; this.phase = 0; this.last = null; this.beat = 0; this.onStep = null;
  }
  glow(map, size, color = "#ffffff") { const m = new Mesh(new PlaneGeometry(size, size), new MeshBasicMaterial({ map, color, transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false })); return m; }

  buildMan(gltf, skins) {
    const root = this.man = new Group(), model = gltf.scene; model.scale.setScalar(.01); model.rotation.y = Math.PI; root.add(model);
    const wool = map => new MeshStandardMaterial({ map, roughness: .78, metalness: 0, envMap: this.env, envMapIntensity: .34 });
    const looks = { body: wool(skins.body), head: wool(skins.head), hair: Object.assign(wool(skins.hair), { alphaTest: .42, side: DoubleSide }) };
    looks.body.color.set("#c9c2ba"); looks.head.color.set("#b39f90"); looks.head.roughness = looks.hair.roughness = 1; looks.head.envMapIntensity = looks.hair.envMapIntensity = .12;
    // A soft gold rim where light from ahead wraps round him.
    this.rim = { value: 1 };
    Object.entries(looks).forEach(([part, material]) => {
      material.customProgramCacheKey = () => part;
      material.onBeforeCompile = shader => {
        shader.uniforms.rimPower = this.rim;
        // Lift only the dark textile regions of the original atlas. Preserve the
        // hands, shoes and hair, and retain the fold contrast in the jacket.
        if (part === "body") {
          shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>", `
            #include <map_fragment>
            float cloth = smoothstep(.14, .19, vMapUv.y) * (1. - smoothstep(.04,.14,diffuseColor.r));
            vec3 flax = mix(vec3(.67,.52,.32),vec3(1.,.94,.78),smoothstep(.42,.6,vMapUv.y));
            diffuseColor.rgb = mix(diffuseColor.rgb, flax * (.14 + 4.5 * sqrt(diffuseColor.g)), cloth);
          `);
        }
        shader.fragmentShader = shader.fragmentShader
          .replace("#include <common>", `#include <common>
            uniform float rimPower;
            #define RIM ${part === "body" ? "1.0" : ".45"}`)
          .replace("#include <opaque_fragment>", `
            vec3 nn = normalize(normal);
            float edge = (.3 + .7 * smoothstep(-.1, .7, nn.y)) * pow(1. - clamp(dot(normalize(normal), normalize(vViewPosition)), 0., 1.), 5.);
            outgoingLight += vec3(1., .62, .25) * edge * rimPower * RIM;
            #include <opaque_fragment>`);
      };
    });
    this.mirror = new Group(); this.mirror.scale.y = -1;
    const parts = []; model.traverse(o => { if (o.isSkinnedMesh) parts.push(o); });
    parts.forEach(o => {
      o.material = looks[o.name] || looks.body; o.frustumCulled = false;
      const twin = new SkinnedMesh(o.geometry, o.material); twin.frustumCulled = false; twin.bindMode = "detached"; twin.bind(o.skeleton, new Matrix4()); twin.bindMatrix.copy(o.bindMatrix); twin.bindMatrixInverse.identity(); this.mirror.add(twin);
    });
    this.mixer = new AnimationMixer(model);
    const clip = n => this.mixer.clipAction(gltf.animations.find(a => a.name === n));
    this.walk = clip("walk"); this.idle = clip("idle"); this.walk.play(); this.idle.play(); this.walk.timeScale = 0;
    const shade = document.createElement("canvas"); shade.width = shade.height = 128; const g = shade.getContext("2d"), r = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    r.addColorStop(0, "rgba(0,0,0,.9)"); r.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    const shadow = new Mesh(new PlaneGeometry(.95, .8), new MeshBasicMaterial({ map: new CanvasTexture(shade), transparent: true, depthWrite: false })); shadow.rotation.x = -Math.PI / 2; shadow.position.y = .006; shadow.renderOrder = 3; root.add(shadow);
  }
  floor(scene, depth, z) {
    const m = new Mesh(new PlaneGeometry(60, depth), new MeshBasicMaterial({ color: "#050404", transparent: true, opacity: .8 })); m.rotation.x = -Math.PI / 2; m.position.z = z; m.renderOrder = 1; scene.add(m); return m;
  }
  buildHall(valley) {
    const s = this.hall = new Scene(); s.fog = new FogExp2("#d4eee7", .042);
    // Each arch stops at the floor; its reflection starts there.
    const cut = Math.acos(MID / R), shape = band(R, R + .2, .11, cut), line = new TorusGeometry(R - .012, .011, 6, 160, Math.PI * 2 - cut * 2); line.rotateZ(cut - Math.PI / 2);
    this.rings = [];
    for (let i = -1; i < RINGS; i++) {
      const z = FIRST - GAP * i, set = new Group(), gold = this.gold.clone(), lamp = new MeshBasicMaterial({ color: "#000", toneMapped: false });
      const arch = new Mesh(shape, gold), strip = new Mesh(line, lamp), halo = this.glow(this.tex.halo, R * 3.48); halo.position.z = .02; halo.renderOrder = 4;
      set.add(arch, strip, halo); set.position.set(0, MID, z); s.add(set);
      const twin = new Group(), arch2 = new Mesh(shape, gold), strip2 = new Mesh(line, lamp), halo2 = new Mesh(halo.geometry, halo.material); arch2.position.y = strip2.position.y = halo2.position.y = MID; twin.add(arch2, strip2, halo2); twin.scale.y = -1; twin.position.z = z; halo2.renderOrder = 0; s.add(twin);
      this.rings.push({ z, gold, lamp, halo: halo.material, on: 0 });
    }
    this.words = this.names.map((n, i) => {
      const m = new Mesh(new PlaneGeometry(2.4, .6), new MeshBasicMaterial({ map: word(n), transparent: true, depthWrite: false, fog: false, toneMapped: false })); m.renderOrder = 5; m.position.z = FIRST - GAP * i - .9; s.add(m); return m;
    });
    // One environment sampler for the distant cliffs and the translucent water.
    // Project through clip space so the waterline stays level while the camera moves.
    const env = this.river = {
      landscape: { value: valley }, aspect: { value: 1 }, time: { value: 0 },
      drift: { value: 0 }, root: { value: 0 }, travel: { value: 0 }
    };
    const riverGLSL = `
      uniform sampler2D landscape;
      uniform float aspect, time, drift, root, travel;
      varying vec4 clip;
      vec3 valleyColor() {
        vec2 uv = clip.xy / clip.w * .5;
        uv *= min(vec2(aspect / 1.777, 1.777 / aspect), vec2(1.));
        uv *= .95 - .045 * travel;
        uv += vec2(.5 + drift, .47);
        float water = 1. - smoothstep(.39, .47, uv.y);
        uv.y += water * .0016 * sin(uv.y * 380. + uv.x * 52. + time * 1.7);
        return texture2D(landscape, uv).rgb;
      }`;
    const water = new Mesh(new PlaneGeometry(60, 60), new ShaderMaterial({
      uniforms: env, transparent: true, depthWrite: true,
      vertexShader: `varying vec4 clip; varying vec3 pos;
        void main(){ pos=(modelMatrix*vec4(position,1.)).xyz;
          clip=projectionMatrix*viewMatrix*vec4(pos,1.); gl_Position=clip; }`,
      fragmentShader: riverGLSL + `
        varying vec3 pos;
        void main(){
          float d = length(pos.xz - vec2(0.,root));
          float wave = sin(28.*d - time*4. + travel*32.);
          vec3 col = valleyColor() + vec3(.12,.16,.14)*pow(max(0.,wave),6.)*exp(-2.*d);
          gl_FragColor = vec4(col,.77 + .14*smoothstep(1.,7.,d));
          #include <colorspace_fragment>
        }`
    }));
    water.rotation.x=-Math.PI/2; water.position.z=PORTAL.z+30;
    water.renderOrder=1; s.add(water);
    // The far wall, with a round opening that the next world shows through.
    this.wall = new Mesh(new PlaneGeometry(80, 80), new ShaderMaterial({
      transparent: true, uniforms: { ...env, open: { value: 0 }, power: { value: 1 }, r: { value: PORTAL.r } },
      vertexShader: "varying vec2 p; varying vec4 clip; void main(){ p = position.xy; clip = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position=clip; }",
      fragmentShader: riverGLSL + `uniform float open, power, r; varying vec2 p;
        void main(){ float d = length(p), hole = r * open;
          float a = open <= 0. ? 1. : smoothstep(hole - .03 - .25 * (1. - open), hole + .004, d);
          float rim = exp(-abs(d - r) * 15.) * .9 + exp(-max(d - r, 0.) * 1.9) * step(r, d) * .05 + exp(-abs(d - hole) * 9.) * step(.001, open) * (1. - open) * 1.2;
          // Recessed gold bands rotate apart as the iris opens. No extra render pass.
          if (d > .02 && d < r && a > .01) {
            float band = d / r;
            float turn = atan(p.y, p.x) + open * 1.7;
            float grooves = smoothstep(.84, 1., cos(band * 44. - open * 8.));
            float edge = pow(max(0., cos(3. * turn - band * 5.)), 8.);
            rim += (.035 + .25 * edge) * grooves * band + edge * .07 * band;
          }
          vec3 c = valleyColor();
          c = mix(c, c * vec3(.21,.38,.34), (1. - smoothstep(r-.09,r,d)) * power * .82);
          c += vec3(1., .65, .18) * rim * power;
          gl_FragColor = vec4(c, clamp(a, 0., 1.));
          #include <colorspace_fragment>
        }`
    })); this.wall.position.set(0, PORTAL.y, PORTAL.z); this.wall.renderOrder = 2; s.add(this.wall);
    this.gate = new Mesh(band(PORTAL.r, PORTAL.r + .1, .07), this.gold.clone()); this.gate.position.copy(this.wall.position); s.add(this.gate);
    this.gateLight = new Mesh(new TorusGeometry(PORTAL.r - .005, .016, 8, 160), new MeshBasicMaterial({ color: "#ffdf9f" })); this.gateLight.position.copy(this.wall.position); s.add(this.gateLight);
    this.ahead = new PointLight("#ffcf8a", 20, 16, 1.6); s.add(this.ahead); this.near = new PointLight("#ffb866", 6, 7, 1.7); s.add(this.near); this.key = new PointLight("#ffd2a0", 9, 6, 1.5); s.add(this.key); s.add(new HemisphereLight("#fff8ec", "#8bcabe", 2.1));
    this.manZ = path([[-.2, .1], [.7, -.9], [1, -1.75], [2, PORTAL.z + 3.1], [2.45, PORTAL.z + .4], [3, PORTAL.z - 1.1]]);
    this.camZ = path([[0, 6.4], [.7, 3.3], [1, 2.2], [2, PORTAL.z + 6.6], [2.45, PORTAL.z + 3.1], [2.8, PORTAL.z - .9], [3, PORTAL.z - 4.4]]);
    this.camX = path([[.7, 0], [1.23, .32], [1.76, -.24], [2.05, 0], [2.6, -.62], [2.85, -.95], [3, -1]]);
    this.camY = path([[0, 1.42], [1, 1.36], [1.33, 1.02], [1.83, 1.36], [2, 1.42], [3, 1.6]]);
  }
  buildRoom(arts) {
    const s = this.room = new Scene(); s.fog = new FogExp2("#050403", .03); this.floor(s, 60, 10).material.color.set("#6eaaa6");
    this.frames = arts.map((map, i) => {
      const g = new Group(), pic = new MeshBasicMaterial({ map, color: "#000", fog: false, toneMapped: false }), gold = this.gold.clone();
      const p = new Mesh(new PlaneGeometry(1, .75), pic), f = new Mesh(new BoxGeometry(1.03, .78, .05), gold); f.position.z = -.031;
      const halo = this.glow(this.tex.spot, 1); halo.scale.set(2.5, 1.9, 1); halo.position.z = -.12; halo.renderOrder = -1; g.add(halo, f, p); s.add(g);
      const twin = new Group(), inner = new Group(); inner.add(new Mesh(p.geometry, pic), new Mesh(f.geometry, gold)); inner.children[1].position.z = -.031; twin.add(inner); twin.scale.y = -1; s.add(twin);
      return { g, inner, pic, gold, halo: halo.material };
    });
    const wall = new Mesh(new PlaneGeometry(60, 40), new MeshBasicMaterial({ color: "#b6d5cc", fog: false })); wall.position.set(0, 0, -.6); wall.renderOrder = -2; s.add(wall);
    const l = new PointLight("#ffcf8f", 26, 12, 1.5); l.position.set(0, 2.6, 1); s.add(l); const k = new PointLight("#ffd2a0", 12, 7, 1.5); k.position.set(1.8, 2.8, 4.9); s.add(k); s.add(new HemisphereLight("#fff8ec", "#8bcabe", 2.1));
  }
  // The man keeps a natural human cadence however fast the page is scrolled, and stands when it stops.
  move(z, dt, scene, x = 0, power = 1) {
    const distance = this.last === null || this.man.parent !== scene ? 0 : this.last - z;
    this.last = z;
    const duration = this.walk.getClip().duration;
    const step = advanceStride(this.phase, distance, dt, duration);
    this.phase = step.phase;
    const speed = dt ? Math.abs(distance) / dt : 0;
    this.gait = damp(this.gait, smooth(span(speed, .06, .7)), speed > .06 ? 11 : 7, dt);
    if (step.contact && this.gait > .5 && this.onStep) this.onStep();
    this.walk.setEffectiveWeight(this.gait); this.idle.setEffectiveWeight(1 - this.gait);
    this.walk.time = this.phase * duration;
    this.mixer.update(dt);
    this.rim.value = power;
    if (this.man.parent !== scene) { scene.add(this.man, this.mirror); }
    this.man.position.set(x, 0, z); this.man.updateMatrixWorld(true);
  }
  drawHall(s, dt, tall, camera, wide, time) {
    this.river.aspect.value = wide;
    this.river.time.value = time;
    this.river.drift.value = camera.position.x * .018;
    this.river.travel.value = smooth(span(s, 0, 2.7));
    this.river.root.value = this.manZ(s);
    const manZ = this.manZ(s); this.move(manZ, dt, this.hall, 0, .2 + .4 * smooth(span(s, 1.9, 2.4)) );
    const out = smooth(span(s, 1.98, 2.12)), open = smoother(span(s, 2.02, 2.42)), wake = smooth(span(s, .25, 1));
    this.rings.forEach((r, i) => {
      const lit = i === 0 ? 0 : smooth(span(r.z + 1.55 - manZ, 0, .8)); r.on = lit;
      const p = lit * (1 - .82 * out) + .035 * wake; r.gold.envMapIntensity = .07 * wake + p * 1.15; r.lamp.color.setRGB(1, .8, .47).multiplyScalar(p * 1.1 + .05);
      // A reflected crest travels along the brass just before the walker passes.
      const crest = Math.max(0, 1 - Math.abs(r.z - manZ + .65) / 1.1) * (1 - out);
      r.gold.envMapIntensity += crest * .65;
      r.halo.opacity = p * (.38 + .24 * crest);
    });
    this.words.forEach((w, i) => {
      const at = this.rings[i + 1], left = i % 2 ? -1 : 1, near = span(at.z + (tall ? .55 : 1.6) - manZ, 0, tall ? .4 : .6), gone = smooth(span(s, 2, 2.14));
      const size = tall ? .5 : .64; w.scale.setScalar(size); w.position.x = tall ? 0 : left * (.5 + w.material.map.userData.half * size); w.position.y = tall ? [2.4, 2.4, 2.5, 2.66, 2.12][i] : 1.7;
      const d = camera.position.z - w.position.z; w.material.opacity = smooth(near) * (1 - gone) * smooth(span(d, 3.1, 4.1));
    });
    this.wall.material.uniforms.open.value = open * 1.0; this.wall.material.uniforms.power.value = .16 * wake + .84 * smooth(span(s, 1.55, 2.25));
    const g = smooth(span(s, 1.6, 2.2)); this.gate.material.envMapIntensity = .25 * wake + .9 * g; this.gateLight.material.color.setRGB(1, .8, .5).multiplyScalar(.25 * wake + g);
    this.key.position.set(1.5, 2.7, manZ + 1.7); this.key.intensity = 5 + 5 * wake; this.ahead.position.set(0, 1.8, Math.max(manZ - 3.4, PORTAL.z - 1.5)); this.ahead.intensity = 5 + 26 * g; this.near.position.set(0, 2.5, manZ - .7); this.near.intensity = 1 + 5 * this.rings.reduce((a, r) => a + r.on * Math.max(0, 1 - Math.abs(r.z - manZ) / 2.2), 0) * (1 - .8 * out);
  }
  drawRoom(p, dt, tall, size) {
    const list = tall ? [[0, 3.36, 1.6], [-.78, 2.12, 1.46], [.78, 2.12, 1.46], [-.78, .94, 1.46], [.78, .94, 1.46]] : [[0, 2.6, 3.1], [-2.86, 3.02, 2.2], [2.86, 3.02, 2.2], [-2.86, 1.2, 2.2], [2.86, 1.2, 2.2]];
    this.frames.forEach((f, i) => {
      const [x, y, w] = list[i], on = smooth(span(p, .22 + i * .07, .6 + i * .07)); f.g.position.set(x, y, 0); f.g.scale.setScalar(w); f.inner.position.set(x, y, 0); f.inner.scale.setScalar(w);
      f.pic.color.setScalar(.1 + .9 * on); f.gold.envMapIntensity = .1 + .8 * on; f.halo.opacity = .2 * on;
    });
    this.move(lerp(4.7, 3.1, smooth(span(p, 0, .95))), dt, this.room, 0, .3);
  }
}
