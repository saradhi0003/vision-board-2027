// A small score made in the browser. It follows the camera: movement brings air, arrivals bring a chord. Off until asked for.
import { clamp } from "./path.js";
export function createSound() {
  let ac = null, on = false, out, wet, wind, windGain, bedGain, last = null, lastChord = 0;
  const now = () => ac.currentTime;
  function setup() {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return false;
    ac = new A(); out = ac.createGain(); out.gain.value = 0;
    const limit = ac.createDynamicsCompressor(); limit.threshold.value = -14; limit.ratio.value = 6; out.connect(limit); limit.connect(ac.destination);
    const n = ac.sampleRate * 2.6, room = ac.createBuffer(2, n, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = room.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3); }
    const verb = ac.createConvolver(); verb.buffer = room; wet = ac.createGain(); wet.gain.value = .5; wet.connect(verb); verb.connect(out);
    const noise = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate), d = noise.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = b * .97 + (Math.random() * 2 - 1) * .03; d[i] = b * 6; }
    const src = ac.createBufferSource(); src.buffer = noise; src.loop = true; wind = ac.createBiquadFilter(); wind.type = "bandpass"; wind.frequency.value = 300; wind.Q.value = .6; windGain = ac.createGain(); windGain.gain.value = 0;
    src.connect(wind); wind.connect(windGain); windGain.connect(out); windGain.connect(wet); src.start();
    bedGain = ac.createGain(); bedGain.gain.value = 0; bedGain.connect(out); bedGain.connect(wet);
    [73.4, 110, 146.8].forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(), lp = ac.createBiquadFilter(); o.type = "sawtooth"; o.frequency.value = f; o.detune.value = i * 5 - 5; lp.type = "lowpass"; lp.frequency.value = 260; g.gain.value = .16; o.connect(lp); lp.connect(g); g.connect(bedGain); o.start(); });
    return true;
  }
  function tone(f, gain, attack, length, type = "sine", pan = 0, delay = 0) {
    const t = now() + delay, o = ac.createOscillator(), g = ac.createGain(), p = ac.createStereoPanner ? ac.createStereoPanner() : null; o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + length); o.connect(g); if (p) { p.pan.value = pan; g.connect(p); p.connect(out); p.connect(wet); } else { g.connect(out); g.connect(wet); } o.start(t); o.stop(t + length + .05);
  }
  function thud(gain) { const t = now(), o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(92, t); o.frequency.exponentialRampToValueAtTime(38, t + .22); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.0001, t + .5); o.connect(g); g.connect(out); g.connect(wet); o.start(t); o.stop(t + .55); }
  const chords = [[146.8, 220, 293.7, 370], [164.8, 246.9, 329.6, 493.9], [174.6, 261.6, 349.2, 523.3], [220, 277.2, 329.6, 440], [146.8, 220, 293.7, 440], [146.8, 220, 293.7, 370, 587.3]];
  return {
    set(value) {
      on = value;
      try { if (on && !ac && !setup()) return; if (!ac) return; if (on) ac.resume(); out.gain.setTargetAtTime(on ? .75 : 0, now(), .12); last = null; } catch (_) { on = false; }
    },
    step() { if (on && ac) thud(.16); },
    follow(s, speed) {
      if (!on || !ac) return;
      const v = clamp(Math.abs(speed) * 1.5), t = now();
      windGain.gain.setTargetAtTime(v * .3, t, .12); wind.frequency.setTargetAtTime(240 + v * 900, t, .15); bedGain.gain.setTargetAtTime(s > .15 && s < 9 ? .22 : .05, t, .8);
      if (last !== null) {
        // Five lights in the hall, then the gate, then one chord per pillar.
        for (let i = 0; i < 5; i++) { const at = 1.02 + i * .2; if (last < at && s >= at) { thud(.3 + i * .05); tone(293.7 * Math.pow(2, [0, 2, 4, 7, 9][i] / 12), .09, .02, 1.2, "triangle", i % 2 ? -.5 : .5); } }
        for (let i = 0; i < 6; i++) { const at = 2.78 + i; if (((last < at && s >= at) || (last > at + .5 && s <= at + .5)) && t - lastChord > .7) { lastChord = t; thud(.42); chords[i].forEach((f, k) => tone(f, .075, .25, 3.4, "triangle", k / 2 - .75, k * .05)); } }
      }
      last = s;
    }
  };
}
